'use strict';
/* Loads the shared AfyaSlot core into Node and connects it to MySQL (see sql.js).
   An empty database is filled with the demo clinic: services, clinicians, staff accounts and two patients.
   Research records from the earlier research toolkit stay in the state (and MySQL) untouched, so nothing is lost. */
const bcrypt = require('bcryptjs');
const sql = require('./sql');
const { ROLES } = require('./roles');

globalThis.AS = {};
require('../public/shared/i18n.js');
require('../public/shared/core.js');
const AS = globalThis.AS;

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'afyaslot-demo';

const DEMO_ACCOUNTS = [
  { id: 'acc-reception', email: 'reception@afyaslot.demo', name: 'Grace Wambui', role: 'receptionist' },
  { id: 'acc-amani', email: 'dr.amani@afyaslot.demo', name: 'Dr Amani Njeri', role: 'clinician', clinicianId: 'c1' },
  { id: 'acc-mercy', email: 'co.mercy@afyaslot.demo', name: 'Mercy Achieng', role: 'clinician', clinicianId: 'c2' },
  { id: 'acc-wairimu', email: 'nurse.wairimu@afyaslot.demo', name: 'Wairimu Kiprono', role: 'clinician', clinicianId: 'c3' },
  { id: 'acc-hassan', email: 'dr.hassan@afyaslot.demo', name: 'Dr Hassan Ali', role: 'clinician', clinicianId: 'c4' },
  { id: 'acc-admin', email: 'admin@afyaslot.demo', name: 'Clinic administrator', role: 'admin' },
];

const listeners = new Set();
let version = 0;
let flushTimer = null;

/** Write pending changes to MySQL now. Actions await this before replying, so data is never lost. */
function flush() {
  clearTimeout(flushTimer);
  return sql.flush(AS.state).catch((e) => { console.error('MySQL write failed:', e.message); throw e; });
}

AS.onSave = () => {
  version += 1;
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => flush().catch(() => {}), 50); // background writes (e.g. the daily demo refill)
  listeners.forEach((fn) => { try { fn(version); } catch (e) { /* client gone */ } });
};

function seedPasswords() {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  AS.state.accounts = DEMO_ACCOUNTS.map((a) => Object.assign({ passwordHash: hash, createdAt: Date.now() }, a));
  AS.DEMO_PATIENTS.forEach((p) => { if (AS.state.users[p.phone]) AS.state.users[p.phone].passwordHash = hash; });
}

/** Wipe everything and start again with the demo clinic (also used by "Reset all demo data"). */
function freshDemo() {
  const research = AS.state && AS.state.research; // real research data survives a demo reset
  // staff the administrator registered survive it too (their ids start acc-s- and cs-)
  const staff = AS.state ? (AS.state.accounts || []).filter((a) => a.id.startsWith('acc-s-')) : [];
  const clinicians = AS.state ? (AS.state.clinicians || []).filter((c) => c.id.startsWith('cs-')) : [];
  AS.state = AS.fresh();
  if (research) AS.state.research = research;
  AS.state.clinicians.push(...clinicians);
  AS.seedDemoPatients();
  AS.seedPastDemo();
  seedPasswords();
  AS.state.accounts.push(...staff);
  AS.seedToday();
  AS.save();
}

async function load() {
  const c = await sql.init();
  console.log(`Connected to MySQL at ${c.host}:${c.port}, database "${c.database}"`);
  const state = await sql.load(AS.fresh);
  if (state) {
    AS.state = state;
    sql.remember(state); // what is already in MySQL
    // Demo accounts added in later versions appear in older databases too.
    // Roles that no longer exist (the community health promoter) lose their accounts.
    const gone = state.accounts.filter((a) => !ROLES[a.role]);
    if (gone.length) { state.accounts = state.accounts.filter((a) => ROLES[a.role]); console.log(`Removed accounts for retired roles: ${gone.map((a) => a.email).join(', ')}`); }
    const moved = AS.migrateToAppointments();
    if (moved) console.log(`Moved ${moved} records from the old queue to the appointment-only model`);
    const missing = DEMO_ACCOUNTS.filter((d) => !state.accounts.some((a) => a.id === d.id || a.email === d.email));
    if (missing.length) {
      const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
      missing.forEach((d) => state.accounts.push(Object.assign({ passwordHash: hash, createdAt: Date.now() }, d)));
      console.log(`Added demo accounts: ${missing.map((d) => d.email).join(', ')}`);
    }
    console.log(`Loaded ${state.appts.length} appointments and ${Object.keys(state.users).length} patients from MySQL`);
    const past = AS.seedPastDemo(); // older databases get the demo's open past appointments too
    if (past) console.log(`Added ${past} past demo appointments to close`);
    AS.seedToday();
  } else {
    console.log('Empty database: creating the demo clinic');
    freshDemo();
  }
  await flush();
}

module.exports = {
  AS,
  load,
  flush,
  freshDemo,
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  version: () => version,
  ping: sql.ping,
};
