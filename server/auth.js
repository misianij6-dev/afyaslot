'use strict';
/* Sign-in for everyone on one form: patients use their phone number and password, clinic staff use
   their work email and password. The account's role decides which services it can use.

   Sessions are per browser tab: sign-in returns a signed token that the tab keeps in sessionStorage and
   sends as "Authorization: Bearer ...". So a patient, a receptionist and a clinician can each be signed
   in in their own tab of the same browser. Tokens are HMAC-signed with SESSION_SECRET and expire. */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { AS } = require('./db');
const { ROLES, servicesFor } = require('./roles');

const DEMO_MODE = process.env.DEMO_MODE !== 'false'; // shows the demo accounts on the sign-in page
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const MIN_PASSWORD = 6;

/* ---------- tiny in-memory rate limiter ---------- */
const hits = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 15 * 60000)) hits.delete(k); }, 60000).unref();

/* ---------- signed tokens ---------- */
const TOKEN_TTL = 8 * 60 * 60 * 1000;
let SECRET = null;
function init(secret) { SECRET = secret; }
const hmac = (body) => crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
function issue(session) {
  const body = Buffer.from(JSON.stringify(Object.assign({}, session, { iat: Date.now(), exp: Date.now() + TOKEN_TTL }))).toString('base64url');
  return `${body}.${hmac(body)}`;
}
function readToken(token) {
  if (!token || typeof token !== 'string' || token.length > 2000) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(hmac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return s.exp > Date.now() ? s : null;
  } catch (e) { return null; }
}
function tokenOf(req) {
  const h = req.get('Authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

const fail = (res, status, code, message, field) => res.status(status).json({ error: { code, message, field } });
const langOf = (req) => (req.body && req.body.lang === 'sw' ? 'sw' : 'en');

/** The signed-in user, rebuilt from the cookie on every request (a deleted account is signed out). */
function contextOf(req) {
  const s = readToken(tokenOf(req));
  if (!s || !s.role || !ROLES[s.role]) return null;
  if (s.role === 'patient') {
    const u = AS.user(s.phone);
    if (!u) return null;
    return { role: 'patient', phone: s.phone, name: u.name, lang: langOf(req) };
  }
  const acc = AS.state.accounts.find((a) => a.id === s.accountId);
  if (!acc || acc.role !== s.role) return null;
  return { role: acc.role, accountId: acc.id, name: acc.name, email: acc.email, clinicianId: acc.clinicianId || null, lang: langOf(req) };
}

function requireAuth(req, res, next) {
  const ctx = contextOf(req);
  if (!ctx) return fail(res, 401, 'signed_out', 'Please sign in again.');
  req.ctx = ctx;
  next();
}

function me(ctx) {
  const homes = { patient: 'home', receptionist: 'desk', clinician: 'clinician', chp: 'chp', admin: 'reports' };
  return {
    role: ctx.role, roleLabel: ROLES[ctx.role].label, name: ctx.name, phone: ctx.phone || null, email: ctx.email || null,
    accountId: ctx.accountId || null, clinicianId: ctx.clinicianId || null, home: homes[ctx.role], services: servicesFor(ctx.role),
  };
}

function routes(app, flush) {
  // One sign-in for everyone: a phone number means a patient, an email means clinic staff.
  app.post('/api/auth/login', async (req, res) => {
    const id = String((req.body && req.body.identifier) || '').trim();
    const password = String((req.body && req.body.password) || '');
    if (!id || !password) return fail(res, 400, 'missing', 'Enter your phone number or email, and your password.');
    if (limited('login-ip:' + req.ip, 20, 5 * 60000) || limited('login:' + id.toLowerCase(), 6, 5 * 60000)) {
      return fail(res, 429, 'too_many', 'Too many attempts. Wait a minute, then try again.');
    }
    let account = null;
    let session = null;
    if (id.includes('@')) {
      account = AS.state.accounts.find((a) => a.email === id.toLowerCase());
      if (account) session = { role: account.role, accountId: account.id };
    } else {
      const r = AS.checkPhone(id);
      if (!r.ok) return fail(res, 400, 'identifier', r.err, 'identifier');
      const u = AS.user(r.phone);
      if (u && u.passwordHash) { account = u; session = { role: 'patient', phone: u.phone }; }
    }
    // Always run bcrypt, so the response time does not reveal which accounts exist.
    const ok = await bcrypt.compare(password, account ? account.passwordHash : DUMMY_HASH);
    if (!account || !ok) return fail(res, 401, 'bad_login', 'That phone number or email and password do not match. Check them and try again.');
    res.json({ ok: true, role: session.role, token: issue(session) });
  });

  // New patients create their own account (DR-01: name, phone, year of birth only).
  app.post('/api/auth/register', async (req, res) => {
    if (limited('register-ip:' + req.ip, 10, 10 * 60000)) return fail(res, 429, 'too_many', 'Too many attempts. Wait a few minutes, then try again.');
    const b = req.body || {};
    const name = String(b.name || '').trim().slice(0, 80);
    const yob = Number(b.yob);
    const year = new Date().getFullYear();
    const password = String(b.password || '');
    const r = AS.checkPhone(b.phone);
    if (name.length < 2) return fail(res, 400, 'name', 'Enter the name the clinic should call you.', 'name');
    if (!r.ok) return fail(res, 400, 'phone', r.err, 'phone');
    if (!(yob >= 1900 && yob <= year)) return fail(res, 400, 'yob', `Enter a 4-digit year between 1900 and ${year}, e.g. 1990.`, 'yob');
    if (password.length < MIN_PASSWORD) return fail(res, 400, 'password', `Choose a password of at least ${MIN_PASSWORD} characters.`, 'password');
    if (b.consent !== true) return fail(res, 400, 'consent', 'Tick the box to agree, so we can create your account.', 'consent');
    const existing = AS.user(r.phone);
    if (existing && existing.passwordHash) return fail(res, 409, 'exists', 'This phone number already has an account. Sign in instead.', 'phone');
    const passwordHash = await bcrypt.hash(password, 10);
    const sex = ['f', 'm', 'x'].includes(b.sex) ? b.sex : '';
    if (existing) Object.assign(existing, { name, yob, sex, passwordHash }); // known to the clinic, no password yet
    else AS.createUser({ phone: r.phone, name, yob, sex, passwordHash });
    AS.save();
    await flush();
    res.json({ ok: true, role: 'patient', token: issue({ role: 'patient', phone: r.phone }) });
  });

  // Signing out forgets the token in that tab; other tabs keep their own sign-in.
  app.post('/api/auth/signout', (req, res) => res.json({ ok: true }));

  app.get('/api/me', requireAuth, (req, res) => res.json(me(req.ctx)));
}

module.exports = { init, routes, requireAuth, contextOf, me, limited, DEMO_MODE, MIN_PASSWORD };
