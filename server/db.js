'use strict';
/* Loads the shared AfyaSlot core into Node and connects it to MySQL (see sql.js).
   An empty database is filled with the demo clinic: services, clinicians, staff accounts and two patients. */
const bcrypt = require('bcryptjs');
const sql = require('./sql');

globalThis.AS = {};
require('../public/shared/i18n.js');
require('../public/shared/core.js');
const AS = globalThis.AS;

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'afyaslot-demo';

const DEMO_ACCOUNTS = [
  { id: 'acc-reception', email: 'reception@afyaslot.demo', name: 'Grace Wambui', role: 'receptionist' },
  { id: 'acc-amani', email: 'dr.amani@afyaslot.demo', name: 'Dr Amani Njeri', role: 'clinician', clinicianId: 'c1' },
  { id: 'acc-wairimu', email: 'nurse.wairimu@afyaslot.demo', name: 'Wairimu Kiprono', role: 'clinician', clinicianId: 'c3' },
  { id: 'acc-chp', email: 'chp.amina@afyaslot.demo', name: 'Amina Hassan', role: 'chp' },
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
  flushTimer = setTimeout(() => flush().catch(() => {}), 50); // background writes (e.g. the daily queue refill)
  listeners.forEach((fn) => { try { fn(version); } catch (e) { /* client gone */ } });
};

function seedPasswords() {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  AS.state.accounts = DEMO_ACCOUNTS.map((a) => Object.assign({ passwordHash: hash, createdAt: Date.now() }, a));
  AS.DEMO_PATIENTS.forEach((p) => { if (AS.state.users[p.phone]) AS.state.users[p.phone].passwordHash = hash; });
}

/** Wipe everything and start again with the demo clinic (also used by "Reset all demo data"). */
function freshDemo() {
  AS.state = AS.fresh();
  AS.seedDemoPatients();
  seedPasswords();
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
    console.log(`Loaded ${state.appts.length} appointments and ${Object.keys(state.users).length} patients from MySQL`);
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
