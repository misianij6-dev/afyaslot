'use strict';
/* The clinic data each role is allowed to see. Other patients' appointments still count toward
   slot availability and queue position, so they are sent with names, phones, references and
   reasons removed (Data Protection Act, 2019: collect and share only what is needed). */
const { AS } = require('./db');

const REDACTED_FIELDS = ['id', 'kind', 'serviceId', 'date', 'time', 'status', 'checkedInAt', 'calledAt', 'urgent', 'ticket', 'room', 'createdAt', 'simulated'];
const redact = (a) => { const o = {}; REDACTED_FIELDS.forEach((k) => { if (a[k] !== undefined) o[k] = a[k]; }); return o; };
const publicClinicians = () => AS.state.clinicians.map(({ id, name, title, services, room }) => ({ id, name, title, services, room }));
const publicUser = (u) => { const { passwordHash, ...rest } = u; return rest; };
const publicUsers = (users) => Object.fromEntries(Object.entries(users).map(([k, u]) => [k, publicUser(u)]));
const publicAccounts = () => AS.state.accounts.map(({ id, email, name, role, clinicianId }) => ({ id, email, name, role, clinicianId }));

function base() {
  const s = AS.state;
  return {
    v: s.v, services: s.services, clinicians: publicClinicians(), taken: s.taken, tickets: s.tickets, seeded: s.seeded,
    session: null, users: {}, people: [], appts: [], sms: [], waitlist: [], callbacks: [], messages: [], accounts: [],
    blocks: s.blocks.map(({ id, clinicianId, date, start, end }) => ({ id, clinicianId, date, start, end })),
    sim: { slotTaken: false },
  };
}

function snapshot(ctx) {
  const s = AS.state;
  const out = base();
  switch (ctx.role) {
    case 'patient': {
      const phone = ctx.phone;
      out.session = { phone };
      if (s.users[phone]) out.users[phone] = publicUser(s.users[phone]);
      out.people = s.people.filter((p) => p.ownerPhone === phone);
      out.appts = s.appts.map((a) => (a.ownerPhone === phone ? a : redact(a)));
      out.sms = s.sms.filter((m) => m.to === phone);
      out.waitlist = s.waitlist.filter((w) => w.phone === phone);
      break;
    }
    case 'chp':
      out.appts = s.appts.map((a) => (a.bookedByAccount === ctx.accountId ? a : redact(a)));
      break;
    case 'receptionist':
      out.appts = s.appts;
      out.callbacks = s.callbacks;
      out.blocks = s.blocks;
      break;
    case 'clinician':
      out.appts = s.appts;
      out.blocks = s.blocks;
      break;
    case 'admin':
      Object.assign(out, {
        users: publicUsers(s.users), people: s.people, appts: s.appts, sms: s.sms, waitlist: s.waitlist, callbacks: s.callbacks,
        messages: s.messages, accounts: publicAccounts(), blocks: s.blocks, sim: s.sim,
      });
      break;
    default:
      out.appts = s.appts.map(redact);
  }
  return out;
}

/** Numbers for the public home page: counts only. */
function publicStats() {
  const today = AS.todayISO();
  const visits = AS.state.appts.filter((a) => a.date === today);
  const waits = visits.filter((a) => a.checkedInAt && a.calledAt).map((a) => (a.calledAt - a.checkedInAt) / 60000);
  return {
    waiting: AS.waiting().length,
    withClinician: AS.withClinician().length,
    bookedToday: visits.filter((a) => a.kind === 'booked' && a.status !== 'cancelled').length,
    avgWait: waits.length ? Math.round(waits.reduce((x, y) => x + y, 0) / waits.length) : null,
    services: AS.state.services.length,
    clinicName: AS.CLINIC.name,
    updatedAt: Date.now(),
  };
}

module.exports = { snapshot, publicStats };
