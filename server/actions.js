'use strict';
/* Every change to clinic data goes through one of these actions. Each one lists the roles that may
   run it and checks ownership (a patient can only touch their own appointments and family). */
const bcrypt = require('bcryptjs');
const { AS, freshDemo } = require('./db');

class ActionError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const deny = (msg) => { throw new ActionError(403, 'forbidden', msg || 'Your account cannot do this.'); };
const bad = (msg, code) => { throw new ActionError(400, code || 'invalid', msg); };
const need = (cond, msg, code) => { if (!cond) bad(msg, code); };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^\d{2}:\d{2}$/;
const str = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);

function svcOf(id) { const s = AS.service(id); need(s, 'Choose a service.'); return s; }
function apptOf(id) { const a = AS.appt(id); if (!a) throw new ActionError(404, 'not_found', 'That appointment no longer exists.'); return a; }
function ownAppt(ctx, id) {
  const a = apptOf(id);
  if (ctx.role === 'patient' && a.ownerPhone !== ctx.phone) deny();
  return a;
}
const CLOSED = ['cancelled', 'completed'];
/** Clinicians may close appointments only for the services they provide. */
function clinicianScope(ctx, a) {
  if (ctx.role !== 'clinician') return;
  const c = AS.clinician(ctx.clinicianId);
  if (!c || !c.services.includes(a.serviceId)) deny('This appointment is for a service you do not provide.');
}
function slotArgs(a) {
  need(ISO.test(a.date || ''), 'Choose a day.');
  need(HHMM.test(a.time || ''), 'Choose a time.');
}
function phoneOf(raw) {
  const r = AS.checkPhone(raw);
  need(r.ok, r.err, 'phone');
  return r.phone;
}
const taken = () => { throw new ActionError(409, 'taken', 'That time was just taken. Choose another.'); };
function staffClinician(ctx, clinicianId) {
  if (ctx.role === 'clinician') { if (clinicianId && clinicianId !== ctx.clinicianId) deny('You can only change your own schedule.'); return AS.clinician(ctx.clinicianId); }
  const c = AS.clinician(clinicianId);
  need(c, 'Choose a clinician.');
  return c;
}

const A = {
  /* ---------- patients ---------- */
  checkSlot: {
    roles: ['patient', 'receptionist', 'admin'],
    run(ctx, a) {
      slotArgs(a);
      const svc = svcOf(a.serviceId);
      if (a.exceptId) ownAppt(ctx, a.exceptId);
      if (AS.consumeSlotTaken(svc.id, a.date, a.time) || !AS.isFree(svc, a.date, a.time, a.exceptId)) return { taken: true };
      return { ok: true };
    },
  },
  book: {
    roles: ['patient'],
    run(ctx, a) {
      slotArgs(a);
      const svc = svcOf(a.serviceId);
      need(a.consent === true, 'Tick the box to agree, so we can book your appointment.', 'consent');
      const phone = ctx.phone;
      const user = AS.user(phone);
      need(user, 'Register this phone number first.');
      const person = AS.person(phone, a.personId || 'self');
      need(person, 'Choose who the appointment is for.');
      try {
        return AS.book({
          ownerPhone: phone, personId: person.id, personName: person.id === 'self' ? user.name : person.name,
          serviceId: svc.id, date: a.date, time: a.time, reason: str(a.reason, 200), consent: true,
          channel: 'web', lang: ctx.lang,
        });
      } catch (e) { if (e.code === 'taken') taken(); throw e; }
    },
  },
  reschedule: {
    roles: ['patient', 'receptionist', 'admin'],
    run(ctx, a) {
      const appt = ownAppt(ctx, a.id);
      slotArgs(a);
      if (ctx.role === 'patient') need(AS.canChange(appt), 'Changes close 2 hours before. Call the clinic instead.', 'closed');
      try { return AS.reschedule(appt.id, a.date, a.time); } catch (e) { if (e.code === 'taken') taken(); throw e; }
    },
  },
  cancel: {
    roles: ['patient', 'receptionist', 'admin', 'clinician'],
    run(ctx, a) {
      const appt = ownAppt(ctx, a.id);
      if (ctx.role === 'patient') need(AS.canChange(appt), 'Changes close 2 hours before. Call the clinic instead.', 'closed');
      clinicianScope(ctx, appt);
      need(!CLOSED.includes(appt.status), 'This appointment is already closed.', 'closed');
      AS.cancel(appt.id, ctx.role === 'patient' ? 'self' : ctx.role);
      return { id: appt.id };
    },
  },
  undoCancel: {
    roles: ['patient', 'receptionist', 'admin', 'clinician'],
    run(ctx, a) { const appt = ownAppt(ctx, a.id); clinicianScope(ctx, appt); AS.undoCancel(appt.id); return { id: appt.id }; },
  },
  joinWaitlist: {
    roles: ['patient'],
    run(ctx, a) { need(ISO.test(a.date || ''), 'Choose a day.'); svcOf(a.serviceId); AS.joinWaitlist(ctx.phone, a.serviceId, a.date); return { ok: true }; },
  },
  addPerson: {
    roles: ['patient'],
    run(ctx, a) {
      const name = str(a.name, 80);
      const yob = Number(a.yob);
      need(name.length >= 2, 'Enter their name.');
      need(yob >= 1900 && yob <= new Date().getFullYear(), 'Enter a 4-digit year of birth.');
      need(['child', 'parent', 'spouse', 'other'].includes(a.relation), 'Choose how they are related to you.');
      need(AS.people(ctx.phone).length < AS.MAX_FAMILY, 'You can add up to 6 family members.');
      return AS.addPerson(ctx.phone, { name, relation: a.relation, yob });
    },
  },
  removePerson: {
    roles: ['patient'],
    run(ctx, a) {
      const p = AS.state.people.find((x) => x.id === a.id);
      if (!p || p.ownerPhone !== ctx.phone) deny();
      AS.removePerson(p.id);
      return { id: p.id };
    },
  },
  deleteAccount: {
    roles: ['patient'],
    run(ctx) { AS.deleteAccount(ctx.phone); return { signedOut: true }; },
  },
  callback: {
    roles: ['patient'],
    run(ctx, a) {
      const phone = phoneOf(a.phone);
      AS.state.callbacks.push({ id: AS.uid(), name: str(a.name, 80), phone, topic: str(a.topic, 20), when: str(a.when, 20), at: Date.now() });
      AS.save();
      return { phone };
    },
  },

  /* ---------- front desk and clinicians: close an appointment as attended or missed ---------- */
  complete: {
    roles: ['receptionist', 'admin', 'clinician'],
    run(ctx, a) {
      const x = apptOf(a.id);
      clinicianScope(ctx, x);
      need(AS.canClose(x), x.date > AS.todayISO() ? 'This appointment has not happened yet.' : 'This appointment is already closed.', 'closed');
      AS.complete(x.id);
      return { id: x.id };
    },
  },
  noShow: {
    roles: ['receptionist', 'admin', 'clinician'],
    run(ctx, a) {
      const x = apptOf(a.id);
      clinicianScope(ctx, x);
      need(x.status === 'booked' && x.date <= AS.todayISO(), x.date > AS.todayISO() ? 'This appointment has not happened yet.' : 'This appointment is already closed.', 'closed');
      AS.noShow(x.id);
      return { id: x.id };
    },
  },
  assistedBook: {
    roles: ['receptionist', 'admin'],
    run(ctx, a) {
      slotArgs(a);
      const name = str(a.name, 80);
      need(name.length >= 2, "Enter the patient's name.");
      need(a.consent === true, 'Ask the patient for consent and tick the box.', 'consent');
      const svc = svcOf(a.serviceId);
      try {
        return AS.book({
          ownerPhone: null, phone: a.phone ? phoneOf(a.phone) : null, personName: name, serviceId: svc.id, date: a.date, time: a.time,
          bookedBy: 'reception', bookedByAccount: ctx.accountId, channel: 'desk', consent: true,
          lang: a.lang === 'sw' ? 'sw' : 'en',
        });
      } catch (e) { if (e.code === 'taken') taken(); throw e; }
    },
  },

  /* ---------- clinicians (FR-11) ---------- */
  addBlock: {
    roles: ['clinician', 'admin'],
    run(ctx, a) {
      const c = staffClinician(ctx, a.clinicianId);
      need(ISO.test(a.date || '') && HHMM.test(a.start || '') && HHMM.test(a.end || ''), 'Choose a day and times.');
      const s = AS.mins(a.start), e = AS.mins(a.end);
      need(e > s, 'End time must be after the start time.');
      need(s >= 8 * 60 && e <= 17 * 60, 'Choose times between 8:00 a.m. and 5:00 p.m.');
      need(!AS.blocksFor(c.id, a.date).some((b) => AS.mins(b.start) < e && AS.mins(b.end) > s), 'This overlaps a block you already have. Remove that block first, or choose another time.', 'overlap');
      const moved = AS.previewBlock({ clinicianId: c.id, date: a.date, start: a.start, end: a.end });
      const block = AS.addBlock({ clinicianId: c.id, date: a.date, start: a.start, end: a.end, reason: str(a.reason, 40) || 'Emergency' });
      const texted = a.notify ? moved.filter((x) => x.ownerPhone) : []; // patients with an AfyaSlot account see a notice
      if (texted.length) AS.askToMove(texted);
      return { block, moved: moved.length, texted: texted.map((x) => x.id) };
    },
  },
  removeBlock: {
    roles: ['clinician', 'admin'],
    run(ctx, a) {
      const b = AS.state.blocks.find((x) => x.id === a.id);
      if (!b) throw new ActionError(404, 'not_found', 'That block was already removed.');
      staffClinician(ctx, b.clinicianId);
      AS.removeBlock(b.id);
      (a.clearMove || []).forEach((id) => { const x = AS.appt(id); if (x) x.needsMove = false; });
      AS.save();
      return { id: b.id };
    },
  },

  /* ---------- administrator ---------- */
  updateService: {
    roles: ['admin'],
    run(ctx, a) {
      const svc = svcOf(a.id);
      const days = (a.days || []).map(Number).filter((d) => d >= 0 && d <= 6);
      need(days.length, 'Choose at least one day.');
      need([10, 15, 20, 30].includes(Number(a.slotMin)), 'Choose a slot length.');
      need(a.capacity >= 1 && a.capacity <= 20, 'Places per slot must be between 1 and 20.');
      need(a.reserve >= 10 && a.reserve <= 80, 'Keep between 10% and 80% of places free for people who come without booking, so people without phones are never shut out (ER-03).');
      Object.assign(svc, { days, slotMin: Number(a.slotMin), capacity: Number(a.capacity), reserve: Number(a.reserve) });
      AS.save();
      return svc;
    },
  },
  /* Users and roles: the administrator registers doctors, nurses, receptionists and other staff. */
  addStaff: {
    roles: ['admin'],
    run(ctx, a) {
      const name = str(a.name, 80);
      need(name.length >= 2, 'Enter the staff member\'s full name.', 'name');
      const email = str(a.email, 120).toLowerCase();
      need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Enter a work email address, like name@clinic.org.', 'email');
      need(!AS.state.accounts.some((x) => x.email === email), 'An account with this email already exists.', 'email');
      need(['receptionist', 'clinician', 'admin'].includes(a.role), 'Choose a role.', 'role');
      const password = String(a.password || '');
      need(password.length >= 8 && password.length <= 72, 'The first password needs at least 8 characters.', 'password');
      const acc = { id: 'acc-s-' + AS.uid(), email, name, role: a.role, clinicianId: null, createdAt: Date.now(), passwordHash: bcrypt.hashSync(password, 10) };
      if (a.role === 'clinician') {
        const title = str(a.title, 60);
        need(title.length >= 2, 'Enter the job title, for example Nurse or Medical officer.', 'title');
        const services = [...new Set((a.services || []).map(String))].filter((id) => AS.service(id));
        need(services.length, 'Choose at least one service this clinician provides.', 'services');
        const room = Number(a.room);
        need(Number.isInteger(room) && room >= 1 && room <= 99, 'Enter a room number from 1 to 99.', 'room');
        const c = { id: 'cs-' + AS.uid(), name, title, services, room };
        AS.state.clinicians.push(c);
        acc.clinicianId = c.id;
      }
      AS.state.accounts.push(acc);
      AS.save();
      return { id: acc.id, name, email, role: acc.role };
    },
  },
  removeStaff: {
    roles: ['admin'],
    run(ctx, a) {
      const acc = AS.state.accounts.find((x) => x.id === a.id);
      if (!acc) throw new ActionError(404, 'not_found', 'That account was already removed.');
      need(acc.id !== ctx.accountId, 'You cannot remove your own account.');
      need(acc.id.startsWith('acc-s-'), 'Demo accounts stay, so the demo keeps working. You can remove staff you added.');
      if (acc.role === 'admin') need(AS.state.accounts.filter((x) => x.role === 'admin').length > 1, 'The clinic needs at least one administrator.');
      AS.state.accounts = AS.state.accounts.filter((x) => x.id !== acc.id);
      if (acc.clinicianId && acc.clinicianId.startsWith('cs-')) {
        AS.state.clinicians = AS.state.clinicians.filter((c) => c.id !== acc.clinicianId);
        AS.state.blocks = AS.state.blocks.filter((b) => b.clinicianId !== acc.clinicianId);
      }
      AS.save();
      return { id: acc.id };
    },
  },
  restoreServices: { roles: ['admin'], run() { AS.state.services = JSON.parse(JSON.stringify(AS.DEFAULT_SERVICES)); AS.save(); return { ok: true }; } },
  setSim: { roles: ['admin'], run(ctx, a) { AS.state.sim.slotTaken = !!a.slotTaken; AS.save(); return AS.state.sim; } },
  resetDemo: { roles: ['admin'], run() { freshDemo(); return { ok: true }; } },
};

function runAction(ctx, name, args) {
  const action = Object.prototype.hasOwnProperty.call(A, name) ? A[name] : null;
  if (!action) throw new ActionError(404, 'unknown', 'Unknown action.');
  if (!action.roles.includes(ctx.role)) deny();
  AS.prefs = { lang: ctx.lang }; // messages in the user's language
  return action.run(ctx, args && typeof args === 'object' ? args : {});
}

module.exports = { runAction, ActionError };
