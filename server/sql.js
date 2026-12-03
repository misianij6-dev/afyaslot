'use strict';
/* MySQL persistence for AfyaSlot.
   The shared core keeps a working copy of the clinic in memory (so the slot rules run fast and
   identically in the browser); MySQL is the system of record. On start-up everything is loaded from
   MySQL, and after every change the rows that changed are written back in one transaction. */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

/** SSL for hosted MySQL. Aiven and similar sign with their own CA: put it in DB_CA_CERT to verify it fully. */
function sslOption(wanted) {
  if (!wanted) return undefined;
  // A certificate pasted as one line keeps its line breaks as the two characters "\n".
  const ca = process.env.DB_CA_CERT ? process.env.DB_CA_CERT.replace(/\\n/g, '\n') : undefined;
  if (!ca) console.warn('MySQL: connecting with TLS but without DB_CA_CERT, so the server certificate is not verified.');
  return ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false };
}

function config() {
  const sslWanted = (v) => /^(true|required|1|verify_ca|verify_identity)$/i.test(v || '');
  if (process.env.DATABASE_URL) {
    const u = new URL(process.env.DATABASE_URL);
    const q = u.searchParams;
    return {
      host: u.hostname, port: Number(u.port) || 3306, user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password), database: u.pathname.replace(/^\//, '') || 'afyaslot',
      ssl: sslOption(sslWanted(q.get('ssl')) || sslWanted(q.get('ssl-mode')) || sslWanted(q.get('sslmode')) || sslWanted(process.env.DB_SSL)),
    };
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'afyaslot',
    ssl: sslOption(sslWanted(process.env.DB_SSL)),
  };
}

let pool = null;

/** Create the database if needed, then the tables. */
async function init() {
  const c = config();
  if (!/^[A-Za-z0-9_]+$/.test(c.database)) throw new Error('DB_NAME may only contain letters, numbers and underscores.');
  const admin = await mysql.createConnection({ host: c.host, port: c.port, user: c.user, password: c.password, ssl: c.ssl, multipleStatements: true });
  try {
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${c.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await admin.query(`USE \`${c.database}\``);
    await admin.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  } finally { await admin.end(); }
  pool = mysql.createPool(Object.assign({}, c, { waitForConnections: true, connectionLimit: 5, dateStrings: true, charset: 'utf8mb4' }));
  return c;
}

/* ---------- state -> rows ---------- */
const b = (v) => (v ? 1 : 0);
const n = (v) => (v === undefined ? null : v);
const TABLES = [
  { table: 'services', pk: ['id'], rows: (s) => s.services.map((x, i) => ({
    id: x.id, name_en: x.name.en, name_sw: x.name.sw, sub_en: x.sub.en, sub_sw: x.sub.sw, cost_en: x.cost.en, cost_sw: x.cost.sw,
    bring_en: x.bring.en, bring_sw: x.bring.sw, days: x.days.join(','), slot_min: x.slotMin, capacity: x.capacity, reserve: x.reserve, sha: x.sha, sort_order: i,
  })) },
  { table: 'clinicians', pk: ['id'], rows: (s) => s.clinicians.map((c) => ({ id: c.id, name: c.name, title: c.title, room: c.room })) },
  { table: 'clinician_services', pk: ['clinician_id', 'service_id'], rows: (s) => s.clinicians.flatMap((c) => c.services.map((sv) => ({ clinician_id: c.id, service_id: sv }))) },
  { table: 'patients', pk: ['phone'], rows: (s) => Object.values(s.users).map((u) => ({
    phone: u.phone, name: u.name, yob: n(u.yob ? Number(u.yob) : null), sex: u.sex || '', password_hash: n(u.passwordHash), created_at: u.createdAt || Date.now(),
  })) },
  { table: 'staff_accounts', pk: ['id'], rows: (s) => s.accounts.map((a) => ({
    id: a.id, email: a.email, name: a.name, role: a.role, clinician_id: n(a.clinicianId), password_hash: a.passwordHash, created_at: a.createdAt || Date.now(),
  })) },
  { table: 'family_members', pk: ['id'], rows: (s) => s.people.map((p) => ({ id: p.id, owner_phone: p.ownerPhone, name: p.name, relation: p.relation, yob: n(p.yob ? Number(p.yob) : null) })) },
  { table: 'appointments', pk: ['id'], rows: (s) => s.appts.map((a) => ({
    id: a.id, ref: a.ref, kind: a.kind, owner_phone: n(a.ownerPhone), phone: n(a.phone), person_id: n(a.personId), person_name: a.personName || '',
    service_id: a.serviceId, appt_date: a.date, appt_time: a.time, reason: a.reason || '', status: a.status, prev_status: n(a.prevStatus),
    booked_by: a.bookedBy || 'self', booked_by_account: n(a.bookedByAccount), channel: a.channel || 'web', lang: a.lang || 'en', consent_at: n(a.consentAt),
    urgent: b(a.urgent), ticket: n(a.ticket), room: n(a.room), checked_in_at: n(a.checkedInAt), called_at: n(a.calledAt), done_at: n(a.doneAt),
    late_by: n(a.lateBy), late_at: n(a.lateAt), needs_move: b(a.needsMove), cancelled_by: n(a.cancelledBy), cancel_sms_sent: b(a.cancelSmsSent),
    rem24: b(a.rem24), rem2: b(a.rem2), yob: a.yob ? String(a.yob).slice(0, 4) : null, simulated: b(a.simulated), created_at: a.createdAt || Date.now(),
  })) },
  { table: 'appointment_history', pk: ['appointment_id', 'seq'], rows: (s) => s.appts.flatMap((a) => (a.history || []).map((h, i) => ({
    appointment_id: a.id, seq: i, status: h.status, at: h.at, from_date: h.from ? h.from.date : null, from_time: h.from ? h.from.time : null,
  }))) },
  { table: 'blocked_times', pk: ['id'], rows: (s) => s.blocks.map((x) => ({ id: x.id, clinician_id: x.clinicianId, block_date: x.date, start_time: x.start, end_time: x.end, reason: x.reason || '', created_at: x.createdAt || Date.now() })) },
  { table: 'waitlist', pk: ['phone', 'service_id', 'wait_date'], rows: (s) => s.waitlist.map((w) => ({ phone: w.phone, service_id: w.serviceId, wait_date: w.date, at: w.at })) },
  { table: 'callbacks', pk: ['id'], rows: (s) => s.callbacks.map((c) => ({ id: c.id, name: c.name || '', phone: c.phone, topic: c.topic, when_pref: c.when, at: c.at })) },
  { table: 'contact_messages', pk: ['id'], rows: (s) => s.messages.map((m) => ({ id: m.id, name: m.name, email: m.email, message: m.message, at: m.at })) },
  { table: 'research_records', pk: ['id'], rows: (s) => {
    const r = s.research || { participants: [], evaluators: [] };
    return [...r.participants.map((x) => ({ id: x.id, kind: 'participant', data_json: JSON.stringify(x), at: x.createdAt })),
      ...r.evaluators.map((x) => ({ id: x.id, kind: 'evaluator', data_json: JSON.stringify(x), at: x.createdAt }))];
  } },
  { table: 'clinic_settings', pk: ['setting_key'], rows: (s) => ['seeded', 'sim', 'taken'].map((k) => ({ setting_key: k, value_json: JSON.stringify(s[k]) })) },
];

/* ---------- diff and write ---------- */
const written = new Map(); // table -> Map(pk -> json of the row last written)
const keyOf = (spec, row) => spec.pk.map((k) => String(row[k])).join('\u0001');

function remember(state) {
  TABLES.forEach((spec) => {
    const m = new Map();
    spec.rows(state).forEach((r) => m.set(keyOf(spec, r), JSON.stringify(r)));
    written.set(spec.table, m);
  });
}

let chain = Promise.resolve();
/** Write every changed row of the given state. Calls are serialised so transactions never overlap. */
function flush(state) {
  const job = chain.then(() => writeChanges(state));
  chain = job.catch(() => {});
  return job;
}

async function writeChanges(state) {
  const plan = TABLES.map((spec) => {
    const before = written.get(spec.table) || new Map();
    const now = new Map();
    const upserts = [];
    spec.rows(state).forEach((r) => {
      const k = keyOf(spec, r);
      const json = JSON.stringify(r);
      now.set(k, json);
      if (before.get(k) !== json) upserts.push(r);
    });
    const deletes = [...before.keys()].filter((k) => !now.has(k));
    return { spec, upserts, deletes, now };
  });
  if (!plan.some((p) => p.upserts.length || p.deletes.length)) return 0;

  const conn = await pool.getConnection();
  let count = 0;
  try {
    await conn.beginTransaction();
    // children first when deleting, parents first when inserting
    for (const p of [...plan].reverse()) {
      for (const k of p.deletes) {
        const vals = k.split('\u0001');
        await conn.query(`DELETE FROM \`${p.spec.table}\` WHERE ${p.spec.pk.map((c) => `\`${c}\` = ?`).join(' AND ')}`, vals);
        count++;
      }
    }
    for (const p of plan) {
      if (!p.upserts.length) continue;
      const cols = Object.keys(p.upserts[0]);
      const update = cols.filter((c) => !p.spec.pk.includes(c)).map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
      for (let i = 0; i < p.upserts.length; i += 200) {
        const batch = p.upserts.slice(i, i + 200);
        await conn.query(
          `INSERT INTO \`${p.spec.table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES ? ` +
          (update ? `ON DUPLICATE KEY UPDATE ${update}` : `ON DUPLICATE KEY UPDATE \`${cols[0]}\` = \`${cols[0]}\``),
          [batch.map((r) => cols.map((c) => r[c]))],
        );
        count += batch.length;
      }
    }
    await conn.commit();
    plan.forEach((p) => written.set(p.spec.table, p.now));
    return count;
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally { conn.release(); }
}

/* ---------- rows -> state ---------- */
const bool = (v) => v === 1 || v === true;
function clean(o) { Object.keys(o).forEach((k) => { if (o[k] === null || o[k] === undefined) delete o[k]; }); return o; }

/** Load the whole clinic from MySQL into a state object, or null if the database is empty. */
async function load(fresh) {
  const q = async (sql) => (await pool.query(sql))[0];
  const services = await q('SELECT * FROM services ORDER BY sort_order');
  if (!services.length) return null;
  const s = fresh();
  s.services = services.map((r) => ({
    id: r.id, days: r.days ? r.days.split(',').map(Number) : [], slotMin: r.slot_min, capacity: r.capacity, reserve: r.reserve, sha: r.sha,
    name: { en: r.name_en, sw: r.name_sw }, sub: { en: r.sub_en, sw: r.sub_sw }, cost: { en: r.cost_en, sw: r.cost_sw }, bring: { en: r.bring_en, sw: r.bring_sw },
  }));
  const cs = await q('SELECT * FROM clinician_services');
  s.clinicians = (await q('SELECT * FROM clinicians ORDER BY id')).map((r) => ({
    id: r.id, name: r.name, title: r.title, room: r.room, services: cs.filter((x) => x.clinician_id === r.id).map((x) => x.service_id),
  }));
  s.users = {};
  (await q('SELECT * FROM patients')).forEach((r) => {
    s.users[r.phone] = clean({ phone: r.phone, name: r.name, yob: r.yob, sex: r.sex, passwordHash: r.password_hash, createdAt: Number(r.created_at) });
  });
  s.accounts = (await q('SELECT * FROM staff_accounts ORDER BY created_at, id')).map((r) => clean({
    id: r.id, email: r.email, name: r.name, role: r.role, clinicianId: r.clinician_id, passwordHash: r.password_hash, createdAt: Number(r.created_at),
  }));
  s.people = (await q('SELECT * FROM family_members')).map((r) => clean({ id: r.id, ownerPhone: r.owner_phone, name: r.name, relation: r.relation, yob: r.yob }));
  const hist = await q('SELECT * FROM appointment_history ORDER BY appointment_id, seq');
  const histBy = new Map();
  hist.forEach((h) => {
    if (!histBy.has(h.appointment_id)) histBy.set(h.appointment_id, []);
    histBy.get(h.appointment_id).push(clean({ status: h.status, at: Number(h.at), from: h.from_date ? { date: h.from_date, time: h.from_time } : null }));
  });
  s.appts = (await q('SELECT * FROM appointments ORDER BY created_at, id')).map((r) => clean({
    id: r.id, ref: r.ref, kind: r.kind, ownerPhone: r.owner_phone, phone: r.phone, personId: r.person_id, personName: r.person_name,
    serviceId: r.service_id, date: r.appt_date, time: r.appt_time, reason: r.reason, status: r.status, prevStatus: r.prev_status,
    bookedBy: r.booked_by, bookedByAccount: r.booked_by_account, channel: r.channel, lang: r.lang, consentAt: r.consent_at == null ? null : Number(r.consent_at),
    urgent: bool(r.urgent) || null, ticket: r.ticket, room: r.room, checkedInAt: r.checked_in_at == null ? null : Number(r.checked_in_at),
    calledAt: r.called_at == null ? null : Number(r.called_at), doneAt: r.done_at == null ? null : Number(r.done_at), lateBy: r.late_by,
    lateAt: r.late_at == null ? null : Number(r.late_at), needsMove: bool(r.needs_move) || null, cancelledBy: r.cancelled_by,
    cancelSmsSent: bool(r.cancel_sms_sent) || null, rem24: bool(r.rem24) || null, rem2: bool(r.rem2) || null, yob: r.yob,
    simulated: bool(r.simulated) || null, createdAt: Number(r.created_at), history: histBy.get(r.id) || [],
  }));
  s.blocks = (await q('SELECT * FROM blocked_times')).map((r) => ({ id: r.id, clinicianId: r.clinician_id, date: r.block_date, start: r.start_time, end: r.end_time, reason: r.reason, createdAt: Number(r.created_at) }));
  s.waitlist = (await q('SELECT * FROM waitlist')).map((r) => ({ phone: r.phone, serviceId: r.service_id, date: r.wait_date, at: Number(r.at) }));
  s.callbacks = (await q('SELECT * FROM callbacks ORDER BY at')).map((r) => ({ id: r.id, name: r.name, phone: r.phone, topic: r.topic, when: r.when_pref, at: Number(r.at) }));
  s.messages = (await q('SELECT * FROM contact_messages ORDER BY at')).map((r) => ({ id: r.id, name: r.name, email: r.email, message: r.message, at: Number(r.at) }));
  const research = await q('SELECT * FROM research_records ORDER BY at');
  const parse = (r) => { try { return JSON.parse(r.data_json); } catch (e) { return null; } };
  s.research = { participants: research.filter((r) => r.kind === 'participant').map(parse).filter(Boolean), evaluators: research.filter((r) => r.kind === 'evaluator').map(parse).filter(Boolean) };
  (await q('SELECT * FROM clinic_settings')).forEach((r) => { if (r.setting_key === 'tickets') return; try { s[r.setting_key] = JSON.parse(r.value_json); } catch (e) { /* keep default */ } });
  return s;
}

async function ping() { await pool.query('SELECT 1'); }
async function close() { if (pool) await pool.end(); }

module.exports = { init, load, flush, remember, ping, close, config };
