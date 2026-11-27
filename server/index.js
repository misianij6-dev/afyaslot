'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieSession = require('cookie-session');
const helmet = require('helmet');
const compression = require('compression');

// Local settings (MySQL login, secrets) live in .env, which git ignores. Render sets real environment variables.
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch (e) { /* no .env file */ }

const db = require('./db');
const { AS } = db;
const auth = require('./auth');
const { runAction, ActionError } = require('./actions');
const { snapshot, publicStats } = require('./snapshot');
const { ROLES } = require('./roles');
const views = require('./views');

const PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
const SECRET = process.env.SESSION_SECRET || (PROD ? '' : 'local-development-only-secret');
if (!SECRET) { console.error('Set SESSION_SECRET before starting in production.'); process.exit(1); }

const PUBLIC = path.join(__dirname, '..', 'public');
const DATA = path.join(__dirname, '..', 'data');
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch (e) { return fallback; } };

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render terminates HTTPS in front of the app

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'], connectSrc: ["'self'"], fontSrc: ["'self'"], objectSrc: ["'none'"],
      baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], manifestSrc: ["'self'"], workerSrc: ["'self'"],
      ...(PROD ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression({ filter: (req, res) => req.path !== '/api/events' && compression.filter(req, res) }));
app.use(express.json({ limit: '50kb' }));
app.use(cookieSession({
  name: 'afyaslot', keys: [SECRET], httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 8 * 60 * 60 * 1000,
}));
app.use((req, res, next) => { AS.seedToday(); next(); }); // refill the demo queue once a day

// Cross-site request guard: browsers can't add this header to cross-origin requests without CORS, which we never allow.
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.get('X-Requested-With') !== 'afyaslot') return res.status(403).json({ error: { code: 'csrf', message: 'Request blocked.' } });
  next();
});

/* ---------- pages ---------- */
app.get('/', (req, res) => {
  const ctx = auth.contextOf(req);
  res.set('Cache-Control', 'no-cache');
  res.send(views.home({
    stats: publicStats(), me: ctx ? auth.me(ctx) : null,
    project: readJson('project.json', { intro: '', milestones: [] }),
    team: readJson('team.json', { members: [] }),
  }));
});

app.get('/signin', (req, res) => {
  if (auth.contextOf(req)) return res.redirect('/app/');
  res.set('Cache-Control', 'no-store');
  res.send(views.signin({
    demoMode: auth.DEMO_MODE, password: db.DEMO_PASSWORD, patients: AS.DEMO_PATIENTS, minPassword: auth.MIN_PASSWORD,
    accounts: db.DEMO_ACCOUNTS.map((a) => ({ email: a.email, label: a.clinicianId ? `${ROLES[a.role].label} (${a.name})` : ROLES[a.role].label })),
  }));
});

const appShell = (req, res) => {
  if (!auth.contextOf(req)) return res.redirect('/signin');
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC, 'app', 'index.html'));
};
// Express treats /app and /app/ as the same route, so only redirect the version without the slash.
app.get('/app', (req, res, next) => (req.originalUrl.split('?')[0] === '/app' ? res.redirect('/app/') : next()));
app.get('/app/', appShell);
app.get('/app/index.html', appShell);

/* ---------- static files ---------- */
const cache = PROD ? '1h' : 0;
app.get('/app/sw.js', (req, res) => { res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(PUBLIC, 'app', 'sw.js')); });
app.use('/app', express.static(path.join(PUBLIC, 'app'), { index: false, maxAge: cache }));
app.use('/shared', express.static(path.join(PUBLIC, 'shared'), { maxAge: cache }));
app.use('/assets', express.static(path.join(PUBLIC, 'assets'), { maxAge: PROD ? '7d' : 0 }));
app.get('/favicon.ico', (req, res) => res.redirect(301, '/assets/img/logo.svg'));
app.get('/healthz', async (req, res) => {
  try { await db.ping(); res.json({ ok: true, database: 'up' }); } catch (e) { res.status(503).json({ ok: false, database: 'down' }); }
});

/* ---------- API ---------- */
auth.routes(app, db.flush);

app.get('/api/stats', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(publicStats()); });

app.get('/api/state', auth.requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(snapshot(req.ctx));
});

app.post('/api/action', auth.requireAuth, async (req, res) => {
  const { name, args } = req.body || {};
  try {
    const result = runAction(req.ctx, String(name || ''), args);
    await db.flush(); // saved in MySQL before we say it worked
    if (result && result.signedOut) req.session = null;
    const ctx = auth.contextOf(req);
    res.json({ result, state: ctx ? snapshot(ctx) : null });
  } catch (e) {
    if (e instanceof ActionError) return res.status(e.status).json({ error: { code: e.code, message: e.message } });
    console.error(e);
    res.status(500).json({ error: { code: 'server', message: 'Something went wrong. Please try again.' } });
  }
});

// Live updates: tell signed-in clients to refresh when clinic data changes.
app.get('/api/events', auth.requireAuth, (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(`retry: 3000\nevent: hello\ndata: ${db.version()}\n\n`);
  const off = db.onChange((v) => res.write(`event: change\ndata: ${v}\n\n`));
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { off(); clearInterval(ping); });
});

app.post('/api/contact', async (req, res) => {
  if (auth.limited('contact:' + req.ip, 5, 10 * 60000)) return res.status(429).json({ error: { code: 'too_many', message: 'Too many messages. Please try again later.' } });
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  const email = String(b.email || '').trim().slice(0, 120);
  const message = String(b.message || '').trim().slice(0, 2000);
  const errors = {};
  if (name.length < 2) errors.name = 'Enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter an email address like name@example.com.';
  if (message.length < 10) errors.message = 'Write a message of at least 10 characters.';
  if (Object.keys(errors).length) return res.status(400).json({ error: { code: 'invalid', message: Object.values(errors)[0], fields: errors } });
  AS.state.messages.push({ id: AS.uid(), name, email, message, at: Date.now() });
  AS.state.messages = AS.state.messages.slice(-200);
  AS.save();
  try { await db.flush(); } catch (e) { return res.status(503).json({ error: { code: 'db', message: 'Your message could not be saved. Please try again.' } }); }
  res.json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Not found.' } }));
app.use((req, res) => res.status(404).send(views.notFound()));

db.load()
  .then(() => app.listen(PORT, () => console.log(`AfyaSlot running on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error(`Could not connect to MySQL: ${e.code || ''} ${e.message}`);
    console.error('Check that MySQL is running and that DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME in .env are right (see .env.example).');
    process.exit(1);
  });
