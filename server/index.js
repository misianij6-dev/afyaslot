'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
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
const linkPreview = require('./linkpreview');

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
      imgSrc: ["'self'", 'data:', 'blob:'], connectSrc: ["'self'"], fontSrc: ["'self'", 'data:', 'blob:'], objectSrc: ["'none'"],
      // The preview panel shows our own PDFs, and team links live when their site allows being framed.
      frameSrc: ["'self'", 'https:'],
      baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], manifestSrc: ["'self'"], workerSrc: ["'self'"],
      ...(PROD ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression({ filter: (req, res) => req.path !== '/api/events' && compression.filter(req, res) }));
app.use(express.json({ limit: '50kb' }));
auth.init(SECRET);
app.use((req, res, next) => { AS.seedToday(); next(); }); // refill today's demo appointments once a day

// Cross-site request guard: browsers can't add this header to cross-origin requests without CORS, which we never allow.
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.get('X-Requested-With') !== 'afyaslot') return res.status(403).json({ error: { code: 'csrf', message: 'Request blocked.' } });
  next();
});

/* ---------- pages ---------- */
// Pages are the same for everyone; each tab's sign-in lives in that tab (see auth.js).
app.get('/', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.send(views.home({
    stats: publicStats(), me: null,
    project: readJson('project.json', { intro: '', milestones: [] }),
    team: readJson('team.json', { members: [] }),
    projects: readJson('projects.json', { members: [] }),
  }));
});

app.get('/projects', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.send(views.projects({ project: readJson('project.json', { intro: '', milestones: [] }) }));
});

app.get('/contact', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.send(views.contact({
    projects: readJson('projects.json', { members: [] }),
    team: readJson('team.json', { members: [] }),
  }));
});

app.get('/signin', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.send(views.signin({
    demoMode: auth.DEMO_MODE, password: db.DEMO_PASSWORD, patients: AS.DEMO_PATIENTS, minPassword: auth.MIN_PASSWORD,
    accounts: db.DEMO_ACCOUNTS.map((a) => ({ email: a.email, name: a.name, role: ROLES[a.role].label })),
  }));
});

// The app shell, with every script and stylesheet URL tagged with this build's version, so a new deploy
// can never mix with code a browser cached from an older one (that caused a sign-in loop once).
const APP_SHELL = fs.readFileSync(path.join(PUBLIC, 'app', 'index.html'), 'utf8')
  .replace(/(src|href)="(\/[^"?]+\.(?:js|css|webmanifest|svg|png))"/g, `$1="$2?v=${views.BUILD}"`);
const appShell = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.type('html').send(APP_SHELL);
};
// Express treats /app and /app/ as the same route, so only redirect the version without the slash.
app.get('/app', (req, res, next) => (req.originalUrl.split('?')[0] === '/app' ? res.redirect('/app/') : next()));
app.get('/app/', appShell);
app.get('/app/index.html', appShell);

/* ---------- static files ----------
   Code (JS, CSS) is always revalidated: the browser asks "has this changed?" and gets a quick 304 if not.
   Photos and fonts never change under the same name, so they can be cached for a week. */
const staticOpts = (extra) => Object.assign({
  setHeaders(res, file) {
    // documents are replaced in place at the same URL, so browsers re-check them (a cheap 304 when unchanged)
    if (/\.(js|css|html|webmanifest|json|docx|pptx|pdf)$/.test(file)) res.set('Cache-Control', 'no-cache');
    else res.set('Cache-Control', PROD ? 'public, max-age=604800' : 'no-cache');
  },
}, extra);
app.get('/app/sw.js', (req, res) => { res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(PUBLIC, 'app', 'sw.js')); });
app.use('/app', express.static(path.join(PUBLIC, 'app'), staticOpts({ index: false })));
app.use('/shared', express.static(path.join(PUBLIC, 'shared'), staticOpts()));
app.use('/assets', express.static(path.join(PUBLIC, 'assets'), staticOpts()));
// Project reports and slides (.docx, .pptx, .pdf). Our own pages may frame them (PDFs show in the preview panel).
app.use('/docs', (req, res, next) => { res.set('Content-Security-Policy', "frame-ancestors 'self'"); next(); },
  express.static(path.join(PUBLIC, 'docs'), staticOpts({ index: false })));
app.get('/favicon.ico', (req, res) => res.redirect(301, '/assets/brand/favicon-32.png'));
app.get('/healthz', async (req, res) => {
  try { await db.ping(); res.json({ ok: true, database: 'up' }); } catch (e) { res.status(503).json({ ok: false, database: 'down' }); }
});

/* ---------- API ---------- */
auth.routes(app, db.flush);

app.get('/api/stats', (req, res) => { res.set('Cache-Control', 'no-store'); res.json(publicStats()); });

// Preview of a link shown on our pages (see linkpreview.js: only our own links are ever fetched).
app.get('/api/link-preview', async (req, res) => {
  if (auth.limited('preview:' + req.ip, 60, 5 * 60000)) return res.status(429).json({ error: { code: 'too_many', message: 'Too many previews. Wait a minute, then try again.' } });
  const data = await linkPreview.preview(String(req.query.url || ''), {
    team: readJson('team.json', { members: [] }), project: readJson('project.json', { milestones: [] }),
  }).catch(() => undefined);
  if (data === null) return res.status(404).json({ error: { code: 'not_listed', message: 'Only links shown on AfyaSlot can be previewed.' } });
  if (!data) return res.status(502).json({ error: { code: 'unreachable', message: 'This page could not be reached right now.' } });
  res.set('Cache-Control', 'public, max-age=600');
  res.json(data);
});

app.get('/api/state', auth.requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(snapshot(req.ctx));
});

app.post('/api/action', auth.requireAuth, async (req, res) => {
  const { name, args } = req.body || {};
  try {
    const result = runAction(req.ctx, String(name || ''), args);
    await db.flush(); // saved in MySQL before we say it worked
    const ctx = result && result.signedOut ? null : auth.contextOf(req);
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

/* ---------- design alternative B: USSD and SMS (Africa's Talking) ---------- */
const channels = require('./channels')(app, { AS, db, limited: auth.limited });
app.get('/api/channels', auth.requireAuth, (req, res) => {
  if (req.ctx.role !== 'admin') return res.status(403).json({ error: { code: 'forbidden', message: 'Administrators only.' } });
  res.set('Cache-Control', 'no-store');
  res.json(channels.status());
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
