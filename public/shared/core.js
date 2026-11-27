/* AfyaSlot core: slot availability, appointments, fair queue, clinicians and simulated SMS.
   Isomorphic: on the server (Node) this is the source of truth and every write runs here;
   in the browser the same functions answer read questions over the role-filtered snapshot
   the server sends (who is waiting, which slots are free). */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const AS = (root.AS = root.AS || {});

  /* ---------- small helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const hhmm = (n) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  AS.todayISO = () => toISO(new Date());
  AS.addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  AS.slotDate = (date, time) => { const d = fromISO(date); const m = mins(time); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d; };
  AS.fromISO = fromISO;
  AS.mins = mins;

  /* ---------- the demo clinic (fictional) ---------- */
  AS.CLINIC = {
    name: 'Mwangaza Health Centre',
    phone: '0700 123 456',
    tel: '+254700123456',
    address: { en: 'Off Ngong Road, Nairobi (demo address)', sw: 'Karibu na Barabara ya Ngong, Nairobi (anwani ya majaribio)' },
    maps: 'https://www.google.com/maps/search/?api=1&query=Ngong+Road+Nairobi',
    ussd: '*384*24#',
    rooms: 4,
    minutesPerPatient: 5,
  };

  const DEFAULT_SERVICES = [
    {
      id: 'gop', days: [1, 2, 3, 4, 5, 6], slotMin: 15, capacity: 3, reserve: 35, sha: 'covered',
      name: { en: 'See a doctor', sw: 'Kumwona daktari' },
      sub: { en: 'General outpatient', sw: 'Wagonjwa wa nje' },
      cost: { en: 'KSh 300 consultation', sw: 'KSh 300 kumwona daktari' },
      bring: { en: 'Your phone, ID or birth certificate, SHA number if you have one, and any medicines you take.', sw: 'Simu yako, kitambulisho au cheti cha kuzaliwa, nambari ya SHA kama unayo, na dawa zozote unazotumia.' },
    },
    {
      id: 'child', days: [1, 3, 5], slotMin: 15, capacity: 2, reserve: 30, sha: 'covered',
      name: { en: 'Child clinic', sw: 'Kliniki ya watoto' },
      sub: { en: 'Growth checks and vaccines for under-5s', sw: 'Ukuaji na chanjo kwa watoto chini ya miaka 5' },
      cost: { en: 'Free', sw: 'Bure' },
      bring: { en: "The child's Mother and Child Health booklet.", sw: 'Kitabu cha Afya ya Mama na Mtoto cha mtoto.' },
    },
    {
      id: 'anc', days: [2, 4], slotMin: 20, capacity: 2, reserve: 30, sha: 'covered',
      name: { en: 'Pregnancy check-up', sw: 'Kliniki ya wajawazito' },
      sub: { en: 'Antenatal clinic', sw: 'Kliniki ya kabla ya kujifungua' },
      cost: { en: 'Free', sw: 'Bure' },
      bring: { en: 'Your Mother and Child Health booklet and any scan or test results.', sw: 'Kitabu chako cha Afya ya Mama na Mtoto na majibu yoyote ya vipimo.' },
    },
    {
      id: 'dental', days: [1, 4], slotMin: 30, capacity: 1, reserve: 30, sha: 'partial',
      name: { en: 'Dental', sw: 'Meno' },
      sub: { en: 'Teeth check-up and treatment', sw: 'Uchunguzi na matibabu ya meno' },
      cost: { en: 'KSh 500 check-up. Treatment is priced at the clinic.', sw: 'KSh 500 uchunguzi. Bei ya matibabu hutolewa kliniki.' },
      bring: { en: 'Your ID and SHA number. Eat before you come.', sw: 'Kitambulisho chako na nambari ya SHA. Kula kabla ya kuja.' },
    },
    {
      id: 'ncd', days: [3], slotMin: 15, capacity: 3, reserve: 30, sha: 'covered',
      name: { en: 'Blood pressure and diabetes', sw: 'Shinikizo la damu na kisukari' },
      sub: { en: 'Monthly check-ups and refills', sw: 'Uchunguzi wa kila mwezi na dawa' },
      cost: { en: 'KSh 200', sw: 'KSh 200' },
      bring: { en: 'Your clinic card, your medicines and any sugar readings.', sw: 'Kadi yako ya kliniki, dawa zako na vipimo vyovyote vya sukari.' },
    },
  ];
  AS.DEFAULT_SERVICES = DEFAULT_SERVICES;

  /* Fictional clinicians. Each runs one or more services and works from one room. */
  const DEFAULT_CLINICIANS = [
    { id: 'c1', name: 'Dr Amani Njeri', title: 'Medical officer', services: ['gop', 'ncd'], room: 1 },
    { id: 'c2', name: 'Mercy Achieng', title: 'Clinical officer', services: ['gop'], room: 2 },
    { id: 'c3', name: 'Wairimu Kiprono', title: 'Nurse', services: ['child', 'anc'], room: 3 },
    { id: 'c4', name: 'Dr Hassan Ali', title: 'Dentist', services: ['dental'], room: 4 },
  ];
  AS.DEFAULT_CLINICIANS = DEFAULT_CLINICIANS;

  const SIM_NAMES = ['Achieng Odhiambo', 'Kamau Njoroge', 'Fatuma Hassan', 'Kiprotich Langat', 'Mary Wambui',
    'Mutua Musyoka', 'Halima Abdi', 'Esther Chebet', 'Daniel Ouma', 'Grace Nyambura', 'Ali Omar', 'Faith Atieno'];

  /* ---------- state ---------- */
  function fresh() {
    return {
      v: 1,
      session: null,
      accounts: [],
      messages: [],
      users: {},
      people: [],
      appts: [],
      sms: [],
      waitlist: [],
      callbacks: [],
      taken: [],
      services: clone(DEFAULT_SERVICES),
      clinicians: clone(DEFAULT_CLINICIANS),
      blocks: [],
      sim: { slotTaken: false },
      tickets: { date: '', n: 0 },
      seeded: '',
      ussd: null,
    };
  }

  AS.fresh = fresh;
  AS.state = AS.state || fresh();
  const listeners = new Set();
  AS.subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  AS.emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

  /** Called after every write. The server hooks AS.onSave to persist and notify clients. */
  AS.save = function () { if (AS.onSave) AS.onSave(); AS.emit(); };
  AS.uid = uid;

  /* ---------- services and slots ---------- */
  AS.services = () => AS.state.services;
  AS.service = (id) => AS.state.services.find((s) => s.id === id);
  AS.runsOn = (svc, iso) => svc.days.includes(fromISO(iso).getDay());

  AS.slotTimes = function (svc) {
    const out = [];
    for (let t = 8 * 60; t + svc.slotMin <= 13 * 60; t += svc.slotMin) out.push(hhmm(t));
    for (let t = 14 * 60; t + svc.slotMin <= 17 * 60; t += svc.slotMin) out.push(hhmm(t));
    return out;
  };

  // Deterministic "other patients" so the demo always has some full slots.
  function simOcc(svc, date, time) {
    const r = hash(`${svc.id}|${date}|${time}`) % 100;
    const early = mins(time) < 10 * 60 ? 15 : 0;
    if (svc.capacity === 1) return r < 35 + early ? 1 : 0;
    if (r < 20 + early) return svc.capacity;
    if (r < 45 + early) return 1;
    return 0;
  }
  const simDayFull = (svc, date) => hash(`${svc.id}|${date}|day`) % 9 === 0 && date !== AS.todayISO();

  const LIVE = ['booked', 'reminded', 'checked-in', 'in-consultation', 'completed', 'pending'];
  function realCount(svcId, date, time, exceptId) {
    return AS.state.appts.filter((a) => a.kind === 'booked' && a.serviceId === svcId && a.date === date &&
      a.time === time && a.id !== exceptId && !a.simulated && LIVE.includes(a.status)).length;
  }
  function slotCount(svc, date, time, exceptId) {
    const taken = AS.state.taken.includes(`${svc.id}|${date}|${time}`) ? svc.capacity : 0;
    return Math.max(taken, simOcc(svc, date, time) + realCount(svc.id, date, time, exceptId));
  }

  /* ---------- clinicians and blocked time (FR-11) ---------- */
  AS.clinicians = () => AS.state.clinicians;
  AS.clinician = (id) => AS.state.clinicians.find((c) => c.id === id);
  AS.cliniciansFor = (svcId) => AS.state.clinicians.filter((c) => c.services.includes(svcId));
  function isBlocked(cid, date, time, len) {
    const s = mins(time), e = s + len;
    return AS.state.blocks.some((b) => b.clinicianId === cid && b.date === date && mins(b.start) < e && mins(b.end) > s);
  }
  /**
   * Places in one slot after blocked time. Each clinician on a service carries an equal share of
   * its capacity, so when one blocks time that share stops being bookable.
   */
  AS.slotCap = function (svc, date, time) {
    const assigned = AS.cliniciansFor(svc.id);
    if (!assigned.length) return svc.capacity;
    const share = Math.ceil(svc.capacity / assigned.length);
    const blocked = assigned.filter((c) => isBlocked(c.id, date, time, svc.slotMin)).length;
    return Math.max(0, svc.capacity - blocked * share);
  };
  AS.blocksFor = (cid, date) => AS.state.blocks
    .filter((b) => b.clinicianId === cid && (!date || b.date === date))
    .sort((x, y) => (x.date === y.date ? mins(x.start) - mins(y.start) : x.date < y.date ? -1 : 1));
  AS.addBlock = function ({ clinicianId, date, start, end, reason }) {
    const b = { id: uid(), clinicianId, date, start, end, reason, createdAt: Date.now() };
    AS.state.blocks.push(b);
    AS.save();
    return b;
  };
  AS.removeBlock = function (id) { AS.state.blocks = AS.state.blocks.filter((b) => b.id !== id); AS.save(); };

  /**
   * Booked patients whose slot no longer has room for them (after a block). In an over-full slot
   * the most recently booked patients are the ones asked to move.
   */
  AS.needsNewTime = function (date) {
    const out = [];
    AS.state.services.forEach((svc) => {
      const real = AS.state.appts.filter((a) => a.kind === 'booked' && !a.simulated && a.serviceId === svc.id && a.date === date &&
        ['booked', 'reminded', 'pending'].includes(a.status));
      const times = [...new Set(real.map((a) => a.time))];
      times.forEach((t) => {
        const here = real.filter((a) => a.time === t).sort((x, y) => y.createdAt - x.createdAt);
        const over = Math.min(here.length, slotCount(svc, date, t) - AS.slotCap(svc, date, t));
        if (over > 0) out.push(...here.slice(0, over));
      });
    });
    return out;
  };
  AS.isAffected = (a) => a.kind === 'booked' && AS.needsNewTime(a.date).includes(a);

  /** Who a new block would push out, without saving it. */
  AS.previewBlock = function (b) {
    const before = new Set(AS.needsNewTime(b.date).map((a) => a.id));
    AS.state.blocks.push(Object.assign({ id: '__preview' }, b));
    const after = AS.needsNewTime(b.date).filter((a) => !before.has(a.id));
    AS.state.blocks.pop();
    return after;
  };

  /** Text patients asking them to pick a new time (no service named, ER-02). */
  AS.askToMove = function (appts) {
    appts.forEach((a) => {
      a.needsMove = true;
      const l = smsLang(a);
      AS.sendSms(a.phone, AS.t('sms_clinic_change', { when: AS.fmtWhenSms(a.date, a.time, l), ref: a.ref, phone: AS.CLINIC.phone }, l));
    });
    AS.save();
  };

  /** Daily capacity with a walk-in reserve (ER-03): booked patients never take it all. */
  AS.dayCapacity = function (svc, date, exceptId) {
    const times = AS.slotTimes(svc);
    const caps = times.map((t) => AS.slotCap(svc, date, t));
    const total = caps.reduce((n, c) => n + c, 0);
    const reserved = Math.ceil((total * svc.reserve) / 100);
    const bookable = total - reserved;
    const used = simDayFull(svc, date) ? bookable : times.reduce((n, t, i) => n + Math.min(caps[i], slotCount(svc, date, t, exceptId)), 0);
    return { total, reserved, bookable, used, full: used >= bookable };
  };

  /** Slots for one day: [{time, state: 'free'|'full', part: 'am'|'pm'}]; past times are left out. */
  AS.slotsFor = function (svc, date, exceptId) {
    const cap = AS.dayCapacity(svc, date, exceptId);
    const cutoff = date === AS.todayISO() ? Date.now() + 30 * 60000 : 0;
    return AS.slotTimes(svc)
      .filter((t) => AS.slotDate(date, t).getTime() > cutoff)
      .map((t) => ({
        time: t,
        part: mins(t) < 13 * 60 ? 'am' : 'pm',
        state: cap.full || slotCount(svc, date, t, exceptId) >= AS.slotCap(svc, date, t) ? 'full' : 'free',
      }));
  };

  /** Days the service runs in the next `n` days, with how many free times each has. */
  AS.daysFor = function (svc, n = 14, exceptId) {
    const out = [];
    const today = AS.todayISO();
    for (let i = 0; i < n; i++) {
      const date = AS.addDays(today, i);
      if (!AS.runsOn(svc, date)) continue;
      const slots = AS.slotsFor(svc, date, exceptId);
      if (i === 0 && slots.length === 0) continue; // today is over
      out.push({ date, free: slots.filter((s) => s.state === 'free').length });
    }
    return out;
  };

  AS.isFree = (svc, date, time, exceptId) =>
    AS.slotsFor(svc, date, exceptId).some((s) => s.time === time && s.state === 'free');

  /** The next `k` free slots on or after a given day and time. */
  AS.nextFree = function (svc, date, time, k = 3, exceptId) {
    const out = [];
    for (const d of AS.daysFor(svc, 21, exceptId)) {
      if (d.date < date) continue;
      for (const s of AS.slotsFor(svc, d.date, exceptId)) {
        if (s.state !== 'free') continue;
        if (d.date === date && time && mins(s.time) <= mins(time)) continue;
        out.push({ date: d.date, time: s.time });
        if (out.length >= k) return out;
      }
    }
    return out;
  };

  /** Facilitator trick for the "slot just taken" recovery path (S6-E). */
  AS.consumeSlotTaken = function (svcId, date, time) {
    if (!AS.state.sim.slotTaken) return false;
    AS.state.sim.slotTaken = false;
    AS.state.taken.push(`${svcId}|${date}|${time}`);
    AS.save();
    return true;
  };

  /** Kenyan mobile validation with plain-language errors (heuristic 9). */
  AS.checkPhone = function (raw) {
    const v = (raw || '').trim();
    if (!v) return { ok: false, err: AS.t('err_phone_empty') };
    if (/[^\d\s+\-()]/.test(v)) return { ok: false, err: AS.t('err_phone_chars') };
    let d = v.replace(/\D/g, '');
    if (d.startsWith('254')) d = '0' + d.slice(3);
    else if (/^[71]\d{8}$/.test(d)) d = '0' + d;
    if (d.length !== 10) return { ok: false, err: AS.t('err_phone_len', { n: d.length }) };
    if (!/^0[17]/.test(d)) return { ok: false, err: AS.t('err_phone_prefix') };
    return { ok: true, phone: d };
  };

  /* ---------- users and family ---------- */
  AS.user = (phone) => AS.state.users[phone || (AS.state.session && AS.state.session.phone)];
  AS.me = () => AS.user();
  AS.createUser = function ({ phone, name, yob, sex, passwordHash }) {
    AS.state.users[phone] = { phone, name, yob, sex: sex || '', createdAt: Date.now() };
    if (passwordHash) AS.state.users[phone].passwordHash = passwordHash; // server only; never sent to browsers
    AS.save();
    return AS.state.users[phone];
  };
  AS.people = (phone) => AS.state.people.filter((p) => p.ownerPhone === phone);
  AS.personsFor = function (phone) {
    const u = AS.user(phone);
    return [{ id: 'self', name: u ? u.name : '', relation: 'me', yob: u && u.yob }].concat(AS.people(phone));
  };
  AS.person = (phone, id) => AS.personsFor(phone).find((p) => p.id === id);
  AS.MAX_FAMILY = 6;
  AS.addPerson = function (phone, { name, relation, yob }) {
    if (AS.people(phone).length >= AS.MAX_FAMILY) throw new Error('max');
    const p = { id: uid(), ownerPhone: phone, name, relation, yob };
    AS.state.people.push(p);
    AS.save();
    return p;
  };
  AS.removePerson = function (id) { AS.state.people = AS.state.people.filter((p) => p.id !== id); AS.save(); };

  AS.deleteAccount = function (phone) {
    const now = Date.now();
    AS.state.appts.forEach((a) => {
      if (a.ownerPhone !== phone) return;
      if (['booked', 'reminded', 'pending'].includes(a.status)) pushStatus(a, 'cancelled', now);
      a.ownerPhone = null; a.personName = 'Deleted user'; a.reason = ''; a.phone = null;
    });
    AS.state.people = AS.state.people.filter((p) => p.ownerPhone !== phone);
    AS.state.sms = AS.state.sms.filter((m) => m.to !== phone);
    AS.state.waitlist = AS.state.waitlist.filter((w) => w.phone !== phone);
    delete AS.state.users[phone];
    AS.state.session = null;
    AS.save();
  };

  /* ---------- SMS (simulated) ---------- */
  AS.sendSms = function (to, body) {
    if (!to) return null;
    const m = { id: uid(), to, body, at: Date.now(), dir: 'out' };
    AS.state.sms.push(m);
    AS.save();
    return m;
  };
  AS.smsFor = (phone) => AS.state.sms.filter((m) => m.to === phone);
  const clinicShort = () => AS.CLINIC.name;

  function smsLang(a) { return a.lang || AS.lang(); }
  function confirmSms(a, key) {
    const l = smsLang(a);
    return AS.t(key, { when: AS.fmtWhenSms(a.date, a.time, l), clinic: clinicShort(), ref: a.ref }, l);
  }

  /** Reply keywords from FR-06: C cancels, R reschedules. */
  AS.handleSmsReply = function (phone, text) {
    AS.state.sms.push({ id: uid(), to: phone, body: text, at: Date.now(), dir: 'in' });
    const word = text.trim().toUpperCase();
    const l = AS.lang();
    const next = AS.upcoming(phone).find((a) => AS.canChange(a));
    if (word === 'C' || word === 'CANCEL') {
      if (!next) return AS.sendSms(phone, AS.t('sms_none', { phone: AS.CLINIC.phone }, l));
      AS.cancel(next.id, 'sms');
      return AS.sendSms(phone, confirmSms(next, 'sms_cancel'));
    }
    if (word === 'R') {
      if (!next) return AS.sendSms(phone, AS.t('sms_none', { phone: AS.CLINIC.phone }, l));
      return AS.sendSms(phone, AS.t('sms_r', { ref: next.ref, phone: AS.CLINIC.phone }, l));
    }
    return AS.sendSms(phone, AS.t('sms_help', { phone: AS.CLINIC.phone }, l));
  };

  /* ---------- appointments ---------- */
  const REF_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newRef() {
    let r;
    do { r = 'AF'; for (let i = 0; i < 3; i++) r += REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)]; }
    while (AS.state.appts.some((a) => a.ref === r));
    return r;
  }
  function pushStatus(a, status, at) { a.status = status; a.history.push({ status, at: at || Date.now() }); }
  AS.appt = (id) => AS.state.appts.find((a) => a.id === id);
  AS.apptByRef = (ref) => AS.state.appts.find((a) => a.ref === String(ref).toUpperCase());
  AS.when = (a) => AS.slotDate(a.date, a.time);

  /** Book a slot. Throws {code:'taken'} if the slot is no longer free (FR-03). */
  AS.book = function (o) {
    const svc = AS.service(o.serviceId);
    if (!AS.isFree(svc, o.date, o.time)) { const e = new Error('taken'); e.code = 'taken'; throw e; }
    const now = Date.now();
    const a = {
      id: uid(), ref: newRef(), kind: 'booked',
      ownerPhone: o.ownerPhone || null, phone: o.phone || o.ownerPhone || null,
      personId: o.personId || 'self', personName: o.personName,
      serviceId: o.serviceId, date: o.date, time: o.time, reason: (o.reason || '').slice(0, 200),
      bookedBy: o.bookedBy || 'self', channel: o.channel || 'web', lang: o.lang || AS.lang(),
      consentAt: o.consent ? now : null, status: 'booked', history: [],
      bookedByAccount: o.bookedByAccount || null, createdAt: now,
    };
    a.history.push({ status: a.status, at: now });
    AS.state.appts.push(a);
    AS.save();
    AS.sendSms(a.phone, confirmSms(a, 'sms_confirm'));
    return a;
  };

  AS.canChange = (a) => ['booked', 'reminded', 'pending'].includes(a.status) && AS.when(a).getTime() - Date.now() > 2 * 3600 * 1000;

  AS.cancel = function (id, by) {
    const a = AS.appt(id);
    if (!a) return;
    a.prevStatus = a.status;
    pushStatus(a, 'cancelled');
    a.cancelledBy = by || 'self';
    AS.save();
    notifyWaitlist(a);
    return a;
  };
  AS.undoCancel = function (id) {
    const a = AS.appt(id);
    if (!a || a.status !== 'cancelled') return;
    pushStatus(a, a.prevStatus || 'booked');
    AS.save();
  };
  AS.sendCancelSms = (a) => AS.sendSms(a.phone, confirmSms(a, 'sms_cancel'));

  AS.reschedule = function (id, date, time) {
    const a = AS.appt(id);
    const svc = AS.service(a.serviceId);
    if (!AS.isFree(svc, date, time, a.id)) { const e = new Error('taken'); e.code = 'taken'; throw e; }
    a.from = { date: a.date, time: a.time };
    a.date = date; a.time = time;
    a.needsMove = false;
    a.status = 'booked';
    a.history.push({ status: 'rescheduled', at: Date.now(), from: a.from });
    AS.save();
    AS.sendSms(a.phone, confirmSms(a, 'sms_moved'));
    return a;
  };

  const ACTIVE = ['pending', 'booked', 'reminded', 'checked-in', 'in-consultation'];
  AS.upcoming = (phone) => AS.state.appts
    .filter((a) => a.ownerPhone === phone && ACTIVE.includes(a.status) && a.date >= AS.todayISO())
    .sort((x, y) => AS.when(x) - AS.when(y));
  AS.past = (phone) => AS.state.appts
    .filter((a) => a.ownerPhone === phone && a.kind === 'booked' && !AS.upcoming(phone).includes(a))
    .sort((x, y) => AS.when(y) - AS.when(x));

  /** One-tap "Book again" pairs (recognition over recall). */
  AS.bookAgain = function (phone) {
    const seen = new Set();
    const out = [];
    AS.state.appts.filter((a) => a.ownerPhone === phone && a.kind === 'booked')
      .sort((x, y) => y.createdAt - x.createdAt)
      .forEach((a) => {
        const k = `${a.personId}|${a.serviceId}`;
        if (seen.has(k) || !AS.person(phone, a.personId) || !AS.service(a.serviceId)) return;
        seen.add(k);
        out.push({ personId: a.personId, serviceId: a.serviceId });
      });
    return out.slice(0, 3);
  };

  /* ---------- waitlist and reminders ---------- */
  AS.joinWaitlist = function (phone, serviceId, date) {
    if (!AS.state.waitlist.some((w) => w.phone === phone && w.serviceId === serviceId && w.date === date)) {
      AS.state.waitlist.push({ phone, serviceId, date, at: Date.now() });
      AS.save();
    }
  };
  function notifyWaitlist(a) {
    const w = AS.state.waitlist.find((x) => x.serviceId === a.serviceId && x.date === a.date && x.phone !== a.ownerPhone);
    if (!w) return;
    AS.state.waitlist = AS.state.waitlist.filter((x) => x !== w);
    AS.sendSms(w.phone, AS.t('sms_waitlist', { day: AS.fmtDate(a.date) }));
  }

  /** FR-06: reminders 24 h and 2 h before. The facilitator can trigger them now. */
  AS.sendReminders = function (force) {
    let n = 0;
    const now = Date.now();
    AS.state.appts.forEach((a) => {
      if (a.kind !== 'booked' || !['booked', 'reminded'].includes(a.status)) return;
      const ms = AS.when(a).getTime() - now;
      if (ms <= 0) return;
      const due24 = ms <= 24 * 3600e3 && !a.rem24;
      const due2 = ms <= 2 * 3600e3 && !a.rem2;
      if (!(force && ms <= 48 * 3600e3 && !a.rem24) && !due24 && !due2) return;
      if (ms <= 2 * 3600e3) a.rem2 = true; else a.rem24 = true;
      if (a.status === 'booked') pushStatus(a, 'reminded');
      const l = smsLang(a);
      AS.sendSms(a.phone, AS.t('sms_remind', {
        day: AS.fmtDay(a.date, l).toLowerCase(), time: AS.fmtTimeSms(a.time, l), clinic: clinicShort(), ref: a.ref,
      }, l));
      n++;
    });
    if (n) AS.save();
    return n;
  };

  /* ---------- today's queue (front desk) ---------- */
  function nextTicket() {
    const today = AS.todayISO();
    if (AS.state.tickets.date !== today) AS.state.tickets = { date: today, n: 0 };
    AS.state.tickets.n += 1;
    return String(AS.state.tickets.n).padStart(3, '0');
  }

  AS.todayVisits = () => AS.state.appts.filter((a) => a.date === AS.todayISO() && a.status !== 'pending');
  AS.arriving = () => AS.todayVisits().filter((a) => a.kind === 'booked' && ['booked', 'reminded'].includes(a.status))
    .sort((x, y) => mins(x.time) - mins(y.time));
  AS.withClinician = () => AS.todayVisits().filter((a) => a.status === 'in-consultation').sort((x, y) => x.calledAt - y.calledAt);

  /** Fair queue: urgent first; booked patients by their slot time (or arrival if late); walk-ins by arrival. */
  AS.queueKey = (a) => (a.kind === 'booked' ? Math.max(AS.when(a).getTime(), a.checkedInAt || 0) : a.checkedInAt);
  AS.waiting = () => AS.todayVisits().filter((a) => a.status === 'checked-in')
    .sort((x, y) => (x.urgent === y.urgent ? AS.queueKey(x) - AS.queueKey(y) : x.urgent ? -1 : 1));

  AS.position = function (a) {
    const i = AS.waiting().findIndex((x) => x.id === a.id);
    return i < 0 ? null : i + 1;
  };
  AS.waitMinutes = (pos) => pos * AS.CLINIC.minutesPerPatient;

  AS.checkIn = function (id) {
    const a = AS.appt(id);
    if (!a) return;
    a.checkedInAt = Date.now();
    a.ticket = nextTicket();
    pushStatus(a, 'checked-in');
    AS.save();
    return a;
  };

  AS.addWalkin = function ({ name, phone, yob, serviceId, urgent }) {
    const now = Date.now();
    const d = new Date(now);
    const a = {
      id: uid(), ref: newRef(), kind: 'walkin', ownerPhone: null, phone: phone || null,
      personId: null, personName: name, yob, serviceId, date: AS.todayISO(), time: AS.fmtClock(d),
      urgent: !!urgent, bookedBy: 'reception', channel: 'desk', lang: 'en',
      status: 'checked-in', checkedInAt: now, ticket: nextTicket(), history: [{ status: 'checked-in', at: now }], createdAt: now,
    };
    AS.state.appts.push(a);
    AS.save();
    return a;
  };

  function freeRoom() {
    const busy = new Set(AS.withClinician().map((a) => a.room));
    for (let r = 1; r <= AS.CLINIC.rooms; r++) if (!busy.has(r)) return r;
    return 1 + (AS.withClinician().length % AS.CLINIC.rooms);
  }
  AS.callIn = function (id, room) {
    const a = id ? AS.appt(id) : AS.waiting()[0];
    if (!a) return null;
    a.room = room || freeRoom();
    a.calledAt = Date.now();
    pushStatus(a, 'in-consultation');
    AS.save();
    AS.sendSms(a.phone, AS.t('sms_turn', { room: a.room, t: a.ticket }, smsLang(a)));
    return a;
  };
  AS.complete = function (id) { const a = AS.appt(id); if (!a) return; a.doneAt = Date.now(); pushStatus(a, 'completed'); AS.save(); };
  AS.noShow = function (id) { const a = AS.appt(id); if (!a) return; pushStatus(a, 'no-show'); AS.save(); };
  AS.markLate = function (id, minutes) { const a = AS.appt(id); if (!a) return; a.lateBy = minutes; a.lateAt = Date.now(); AS.save(); };

  /** Fill today's queue with simulated patients so the desk and queue screens look alive. */
  function seedToday() {
    const today = AS.todayISO();
    if (AS.state.seeded === today) return;
    AS.state.appts = AS.state.appts.filter((a) => !a.simulated);
    AS.state.seeded = today;
    const now = Date.now();
    const round = new Date(now); round.setMinutes(Math.ceil(round.getMinutes() / 15) * 15, 0, 0);
    const runs = (id) => AS.runsOn(AS.service(id), today);
    const svcIds = ['gop', 'gop', 'child', 'ncd', 'gop', 'dental', 'gop'].map((id) => (runs(id) ? id : 'gop'));
    let ni = hash(today) % SIM_NAMES.length;
    const name = () => SIM_NAMES[ni++ % SIM_NAMES.length];
    const mk = (extra) => {
      const a = Object.assign({
        id: uid(), ref: newRef(), simulated: true, ownerPhone: null, phone: null, personId: null,
        serviceId: svcIds[ni % svcIds.length], date: today, bookedBy: 'self', channel: 'web', lang: 'en',
        history: [], createdAt: now,
      }, extra);
      a.history.push({ status: a.status, at: now });
      AS.state.appts.push(a);
      return a;
    };
    const clock = (offsetMin) => AS.fmtClock(new Date(round.getTime() + offsetMin * 60000));
    // with clinicians
    mk({ kind: 'booked', personName: name(), time: clock(-30), status: 'in-consultation', checkedInAt: now - 50 * 60000, calledAt: now - 8 * 60000, ticket: nextTicket(), room: 1 });
    mk({ kind: 'walkin', personName: name(), time: clock(-40), status: 'in-consultation', checkedInAt: now - 45 * 60000, calledAt: now - 4 * 60000, ticket: nextTicket(), room: 2 });
    // waiting
    mk({ kind: 'booked', personName: name(), time: clock(-15), status: 'checked-in', checkedInAt: now - 25 * 60000, ticket: nextTicket() });
    mk({ kind: 'walkin', personName: name(), time: clock(-20), status: 'checked-in', checkedInAt: now - 20 * 60000, ticket: nextTicket() });
    mk({ kind: 'booked', personName: name(), time: clock(0), status: 'checked-in', checkedInAt: now - 10 * 60000, ticket: nextTicket() });
    // arriving soon (Mr Otieno is used in test task 6)
    mk({ kind: 'booked', personName: 'Joseph Otieno', serviceId: runs('ncd') ? 'ncd' : 'gop', time: clock(15), status: 'booked', channel: 'ussd' });
    mk({ kind: 'booked', personName: name(), time: clock(15), status: 'reminded' });
    mk({ kind: 'booked', personName: name(), time: clock(30), status: 'booked', bookedBy: 'chp' });
    mk({ kind: 'booked', personName: name(), time: clock(45), status: 'reminded' });
    mk({ kind: 'booked', personName: name(), time: clock(60), status: 'booked' });

    // The demo patient Wanjiru always has a checked-in appointment today, so the queue screen (S9) has something to show.
    const wanjiru = AS.state.users[DEMO_PATIENT];
    if (wanjiru && !AS.state.appts.some((a) => a.ownerPhone === DEMO_PATIENT && a.date === today)) {
      AS.state.appts.push({
        id: uid(), ref: newRef(), kind: 'booked', ownerPhone: DEMO_PATIENT, phone: DEMO_PATIENT, personId: 'self', personName: wanjiru.name,
        serviceId: 'gop', date: today, time: clock(0), reason: '', bookedBy: 'self', channel: 'web', lang: 'en',
        consentAt: now - 86400e3, status: 'checked-in', checkedInAt: now - 2 * 60000, ticket: nextTicket(),
        history: [{ status: 'booked', at: now - 86400e3 }, { status: 'checked-in', at: now - 2 * 60000 }], createdAt: now - 86400e3,
      });
    }
  }
  /** Refill today's demo queue once per day (the server calls this on start and on each request). */
  AS.seedToday = () => { if (AS.state.seeded !== AS.todayISO()) { seedToday(); AS.save(); } };

  /* ---------- demo patients, created on a fresh database ---------- */
  const DEMO_PATIENT = '0712345678';
  AS.DEMO_PATIENTS = [
    { phone: DEMO_PATIENT, name: 'Wanjiru Kamau', note: 'Two children, checked in today' },
    { phone: '0722000111', name: 'Joseph Otieno', note: 'Monthly blood pressure check-up' },
  ];
  AS.seedDemoPatients = function () {
    const year = new Date().getFullYear();
    if (!AS.user(DEMO_PATIENT)) {
      AS.createUser({ phone: DEMO_PATIENT, name: 'Wanjiru Kamau', yob: 1992, sex: 'f' });
      AS.addPerson(DEMO_PATIENT, { name: 'Baraka', relation: 'child', yob: year - 4 });
      AS.addPerson(DEMO_PATIENT, { name: 'Neema', relation: 'child', yob: year - 1 });
    }
    if (!AS.user('0722000111')) {
      AS.createUser({ phone: '0722000111', name: 'Joseph Otieno', yob: 1958, sex: 'm' });
      AS.state.appts.push({
        id: uid(), ref: newRef(), kind: 'booked', ownerPhone: '0722000111', phone: '0722000111', personId: 'self', personName: 'Joseph Otieno',
        serviceId: 'ncd', date: AS.addDays(AS.todayISO(), -28), time: '09:00', reason: '', bookedBy: 'self', channel: 'ussd', lang: 'en',
        consentAt: Date.now(), status: 'completed', history: [{ status: 'completed', at: Date.now() - 28 * 86400e3 }], createdAt: Date.now() - 30 * 86400e3,
      });
    }
    AS.save();
  };

  /* ---------- anonymised reports (DR-04) ---------- */
  AS.report = function () {
    return AS.state.services.map((s) => {
      const list = AS.state.appts.filter((a) => a.serviceId === s.id);
      const waits = list.filter((a) => a.checkedInAt && a.calledAt).map((a) => (a.calledAt - a.checkedInAt) / 60000);
      return {
        service: s,
        booked: list.filter((a) => a.kind === 'booked' && !a.simulated).length,
        walkins: list.filter((a) => a.kind === 'walkin').length,
        cancelled: list.filter((a) => a.status === 'cancelled').length,
        noShows: list.filter((a) => a.status === 'no-show').length,
        avgWait: waits.length ? Math.round(waits.reduce((x, y) => x + y, 0) / waits.length) : null,
      };
    });
  };
})();
