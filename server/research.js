'use strict';
/* Research and evaluation toolkit for milestones 2, 3 and 5. Everything here is entered by real people:
   - participants (anonymous codes P01…) with consent, interview notes, task results and a SUS questionnaire
     they fill in themselves on a phone;
   - evaluators from other groups (E01…) who record heuristic-evaluation findings through a private link.
   Results are computed from those records only. Admins manage it; participants and evaluators use links. */

const crypto = require('crypto');

const TASKS = [
  ['Book', 'Your child needs a check-up. Book the earliest morning slot at the Child Clinic next week.', 'Unaided, under 3 min, at most 1 error', 180],
  ['Recover', 'The slot you want gets taken. Pick another time.', 'Picks an alternative within 30 s', 30],
  ['Reschedule', 'Something came up. Move your appointment to the next day.', 'Unaided, under 90 s', 90],
  ['Find information', 'Does SHA cover the dental clinic, and what should you bring?', 'Correct answer within 60 s', 60],
  ['Get help', 'You are confused and want to talk to someone at the clinic.', 'Finds help within 20 s', 20],
  ['Receptionist', 'A walk-in patient arrives. Add them to the queue and check in Mr Otieno.', 'Both done in under 45 s', 45],
];
const SUS = ['I think that I would like to use this system frequently.', 'I found the system unnecessarily complex.',
  'I thought the system was easy to use.', 'I think that I would need the support of a technical person to be able to use this system.',
  'I found the various functions in this system were well integrated.', 'I thought there was too much inconsistency in this system.',
  'I would imagine that most people would learn to use this system very quickly.', 'I found the system very cumbersome to use.',
  'I felt very confident using the system.', 'I needed to learn a lot of things before I could get going with this system.'];
const HEURISTICS = ['Visibility of system status', 'Match between system and the real world', 'User control and freedom', 'Consistency and standards',
  'Error prevention', 'Recognition rather than recall', 'Flexibility and efficiency of use', 'Aesthetic and minimalist design',
  'Help users recognize, diagnose and recover from errors', 'Help and documentation'];
const GROUPS = ['Student', 'Parent or caregiver', 'Adult over 60', 'Receptionist or clinic staff', 'Person with a visual impairment', 'Other'];
const ALTERNATIVES = { A: 'A. Guided web app', B: 'B. USSD and SMS menu' };

const susScore = (a) => (a && a.length === 10 ? a.reduce((s, v, i) => s + (i % 2 === 0 ? v - 1 : 5 - v), 0) * 2.5 : null);
const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

function summary(r) {
  const ps = r.participants;
  const scores = ps.map((p) => p.sus && p.sus.score).filter((v) => v != null);
  const tasks = TASKS.map(([name, , criterion], i) => {
    const res = ps.map((p) => (p.tasks || {})[i + 1]).filter(Boolean);
    return {
      task: i + 1, name, criterion, tested: res.length,
      unaided: res.filter((x) => x.outcome === 'unaided').length,
      withHelp: res.filter((x) => x.outcome === 'help').length,
      failed: res.filter((x) => x.outcome === 'failed').length,
      meanSeconds: mean(res.map((x) => x.seconds).filter((v) => v != null)),
      meanErrors: mean(res.map((x) => x.errors).filter((v) => v != null)),
    };
  });
  const findings = r.evaluators.flatMap((e) => (e.findings || []).map((f) => Object.assign({ evaluator: e.code }, f)))
    .sort((x, y) => y.severity - x.severity || x.heuristic - y.heuristic);
  return {
    participants: ps.length, consented: ps.filter((p) => p.consentAt).length, interviews: ps.filter((p) => p.interview && p.interview.notes).length,
    sus: { n: scores.length, mean: mean(scores), min: scores.length ? Math.min(...scores) : null, max: scores.length ? Math.max(...scores) : null, target: 70 },
    tasks, evaluators: r.evaluators.length, findings: findings.length, severe: findings.filter((f) => f.severity >= 3).length,
  };
}

module.exports = function research(app, { AS, db, auth, views }) {
  const R = () => {
    if (!AS.state.research) AS.state.research = { participants: [], evaluators: [] };
    return AS.state.research;
  };
  const token = () => crypto.randomBytes(9).toString('base64url');
  const nextCode = (list, prefix) => prefix + String(list.reduce((m, x) => Math.max(m, Number(x.code.slice(1)) || 0), 0) + 1).padStart(2, '0');
  const fail = (res, status, message) => res.status(status).json({ error: { code: 'invalid', message } });
  const text = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const save = async () => { AS.save(); await db.flush(); };

  const admin = (req, res, next) => auth.requireAuth(req, res, () => (req.ctx.role === 'admin' ? next() : fail(res, 403, 'Administrators only.')));
  const participant = (req, res) => { const p = R().participants.find((x) => x.id === req.params.id); if (!p) fail(res, 404, 'That participant no longer exists.'); return p; };

  /* ---------- admin ---------- */
  app.get('/api/research', admin, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ tasks: TASKS.map(([name, scenario, criterion]) => ({ name, scenario, criterion })), sus: SUS, heuristics: HEURISTICS, groups: GROUPS, alternatives: ALTERNATIVES,
      participants: R().participants, evaluators: R().evaluators, summary: summary(R()) });
  });

  app.post('/api/research/participants', admin, async (req, res) => {
    const b = req.body || {};
    if (b.consent !== true) return fail(res, 400, 'Read the consent form with the participant and tick that they agreed.');
    const group = GROUPS.includes(b.group) ? b.group : 'Other';
    const p = { id: AS.uid(), code: nextCode(R().participants, 'P'), group, consentAt: Date.now(), token: token(), createdAt: Date.now(), tasks: {}, interview: null, sus: null };
    R().participants.push(p);
    await save();
    res.json(p);
  });

  app.post('/api/research/participants/:id/task', admin, async (req, res) => {
    const p = participant(req, res); if (!p) return;
    const b = req.body || {};
    const task = Number(b.task);
    if (!(task >= 1 && task <= TASKS.length)) return fail(res, 400, 'Choose a task.');
    if (!['unaided', 'help', 'failed'].includes(b.outcome)) return fail(res, 400, 'Choose how the task ended.');
    p.tasks = p.tasks || {};
    p.tasks[task] = { outcome: b.outcome, seconds: b.seconds === '' || b.seconds == null ? null : Math.max(0, Math.round(Number(b.seconds))), errors: Math.max(0, Math.round(Number(b.errors) || 0)), notes: text(b.notes, 1000), at: Date.now() };
    await save();
    res.json(p);
  });

  app.post('/api/research/participants/:id/interview', admin, async (req, res) => {
    const p = participant(req, res); if (!p) return;
    p.interview = { notes: text((req.body || {}).notes, 8000), quotes: text((req.body || {}).quotes, 3000), at: Date.now() };
    await save();
    res.json(p);
  });

  app.delete('/api/research/participants/:id', admin, async (req, res) => {
    R().participants = R().participants.filter((x) => x.id !== req.params.id);
    await save();
    res.json({ ok: true });
  });

  app.post('/api/research/evaluators', admin, async (req, res) => {
    const e = { id: AS.uid(), code: nextCode(R().evaluators, 'E'), group: text((req.body || {}).group, 80), token: token(), createdAt: Date.now(), findings: [] };
    R().evaluators.push(e);
    await save();
    res.json(e);
  });

  app.delete('/api/research/evaluators/:id', admin, async (req, res) => {
    R().evaluators = R().evaluators.filter((x) => x.id !== req.params.id);
    await save();
    res.json({ ok: true });
  });

  /* ---------- public study pages (only through the private links above) ---------- */
  const byToken = (list, t) => list.find((x) => x.token && x.token === String(t || ''));
  const limit = (req, res) => (auth.limited('study:' + req.ip, 120, 10 * 60000) ? (fail(res, 429, 'Too many answers from this device. Try again later.'), true) : false);

  app.get('/study/sus/:token', (req, res) => {
    const p = byToken(R().participants, req.params.token);
    res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex');
    if (!p) return res.status(404).send(views.notFound());
    res.send(views.studySus({ token: p.token, code: p.code, done: !!p.sus, items: SUS }));
  });

  app.post('/api/study/sus', async (req, res) => {
    if (limit(req, res)) return;
    const b = req.body || {};
    const p = byToken(R().participants, b.token);
    if (!p) return fail(res, 404, 'This questionnaire link is not valid. Ask the facilitator for a new one.');
    const answers = Array.isArray(b.answers) ? b.answers.map(Number) : [];
    if (answers.length !== 10 || answers.some((v) => !(v >= 1 && v <= 5))) return fail(res, 400, 'Answer all ten statements, then send.');
    p.sus = { answers, score: susScore(answers), at: Date.now() };
    await save();
    res.json({ ok: true });
  });

  app.get('/study/review/:token', (req, res) => {
    const e = byToken(R().evaluators, req.params.token);
    res.set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex');
    if (!e) return res.status(404).send(views.notFound());
    res.send(views.studyReview({ token: e.token, code: e.code, findings: e.findings || [], heuristics: HEURISTICS, alternatives: ALTERNATIVES }));
  });

  app.post('/api/study/review', async (req, res) => {
    if (limit(req, res)) return;
    const b = req.body || {};
    const e = byToken(R().evaluators, b.token);
    if (!e) return fail(res, 404, 'This evaluation link is not valid. Ask the team for a new one.');
    const heuristic = Number(b.heuristic);
    const severity = Number(b.severity);
    if (!ALTERNATIVES[b.alternative]) return fail(res, 400, 'Choose which design you evaluated.');
    if (!(heuristic >= 1 && heuristic <= 10)) return fail(res, 400, 'Choose the heuristic the problem breaks.');
    if (!(severity >= 0 && severity <= 4)) return fail(res, 400, 'Choose a severity from 0 to 4.');
    const problem = text(b.problem, 1000);
    if (problem.length < 5) return fail(res, 400, 'Describe the problem in a sentence.');
    e.findings = e.findings || [];
    const f = { id: AS.uid(), alternative: b.alternative, heuristic, severity, problem, where: text(b.where, 200), at: Date.now() };
    e.findings.push(f);
    await save();
    res.json(f);
  });
};
