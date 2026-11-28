'use strict';
/* Design alternatives B and C as working channels on the same clinic data as the web app:
     B. USSD menu (Africa's Talking) and SMS confirmations, reminders and replies
     C. WhatsApp assistant (Meta WhatsApp Cloud API)
   A booking made here joins the same fair queue the front desk sees, with channel 'ussd' or 'whatsapp'.

   Settings (all optional; see docs/channels-setup.md):
     CHANNEL_KEY        shared secret; when set, USSD and SMS callbacks must carry ?key=CHANNEL_KEY
     AT_USERNAME        Africa's Talking username ('sandbox' while testing)
     AT_API_KEY         Africa's Talking API key (sends SMS; without it SMS are only logged)
     AT_SENDER_ID       optional registered sender name or short code
     SMS_FOR_WEB        '1' to also text confirmations for bookings made in the web app
     WA_TOKEN           WhatsApp Cloud API access token (without it replies are only logged)
     WA_PHONE_NUMBER_ID the WhatsApp test or business number's ID
     WA_VERIFY_TOKEN    any string you also type into Meta's webhook settings
     WA_APP_SECRET      the Meta app secret, to check that webhook calls really come from Meta
     WA_GRAPH_VERSION   Graph API version, default v23.0 */

const crypto = require('crypto');
const express = require('express');

module.exports = function channels(app, { AS, db, limited }) {
  const env = process.env;
  const log = []; // the last 60 channel events, for the Testing tools page
  const note = (kind, detail) => { log.unshift({ at: Date.now(), kind, detail: String(detail).slice(0, 1200) }); log.length = Math.min(log.length, 60); };

  /* ---------- shared helpers ---------- */
  const local = (raw) => { const r = AS.checkPhone(String(raw || '').replace(/^\+/, '')); return r.ok ? r.phone : null; };
  const intl = (phone) => '+254' + phone.slice(1);
  const langs = new Map(); // phone -> 'en' | 'sw' (kept in memory)
  const langOf = (phone) => langs.get(phone) || 'en';
  const svcName = (svc, lang) => AS.tx(svc.name, lang);
  const freeDays = (svc) => AS.daysFor(svc, 14).filter((d) => d.free > 0).slice(0, 6);
  const freeTimes = (svc, date) => AS.slotsFor(svc, date).filter((s) => s.state === 'free').slice(0, 8).map((s) => s.time);
  const day = (iso, lang) => AS.fmtDate(iso, lang);
  const time = (t, lang) => AS.fmtTime(t, lang);

  const T = {
    en: {
      welcome: 'AfyaSlot, Mwangaza Health Centre', book: 'Book an appointment', mine: 'My appointments', queue: 'My place in the queue', other: 'Kiswahili',
      name: 'Enter your full name', yob: 'Enter your year of birth, e.g. 1985', who: 'Who is it for?', me: 'Me',
      svc: 'Choose a service', dayQ: 'Choose a day', timeQ: 'Choose a time', free: '{n} free',
      consent: 'The clinic keeps your name and phone number to manage this appointment.',
      confirm: 'Confirm', cancelWord: 'Cancel', back: 'Back',
      booked: 'Booked: {svc}, {when}, for {who}. Ref {ref}. Arrive 10 minutes early. To cancel, dial again or reply CANCEL {ref}.',
      bookedShort: 'Booked: {svc}, {when}, for {who}. Ref {ref}. An SMS confirmation is on its way.',
      taken: 'Sorry, that time was just taken. Please choose another.', none: 'No free times in the next 2 weeks. Please call the clinic.',
      noAppts: 'You have no upcoming appointments.', cancelQ: 'Cancel this appointment?', cancelled: 'Your appointment {ref} is cancelled.',
      closed: 'Changes close 2 hours before. Please call the clinic.', invalid: 'Invalid choice.',
      inQueue: 'You are number {pos} in the queue, about {min} minutes.', yourTurn: 'It is your turn. Go to Room {room}.',
      notIn: 'You are booked for {when} but not checked in yet. Check in at the front desk when you arrive.', noToday: 'You have no appointment today.',
      ended: 'Nothing was booked. Dial again any time.',
      reminder: 'Reminder: {svc} tomorrow, {when}, at Mwangaza Health Centre. Ref {ref}. Reply CANCEL {ref} if you cannot come.',
      help: 'AfyaSlot: reply QUEUE for your place in the queue, NEXT for your next appointment, or CANCEL and your reference. Book on the web or by USSD.',
      next: 'Your next appointment: {svc}, {when}, ref {ref}.',
      emergency: 'In an emergency, call 999 or go to the nearest hospital now.',
    },
    // Kiswahili is a draft, to be checked with native speakers before testing.
    sw: {
      welcome: 'AfyaSlot, Kituo cha Afya Mwangaza', book: 'Panga miadi', mine: 'Miadi yangu', queue: 'Nafasi yangu foleni', other: 'English',
      name: 'Andika jina lako kamili', yob: 'Andika mwaka wa kuzaliwa, k.m. 1985', who: 'Ni ya nani?', me: 'Mimi',
      svc: 'Chagua huduma', dayQ: 'Chagua siku', timeQ: 'Chagua muda', free: 'nafasi {n}',
      consent: 'Kituo kitahifadhi jina na nambari yako ya simu kwa ajili ya miadi hii.',
      confirm: 'Thibitisha', cancelWord: 'Ghairi', back: 'Rudi',
      booked: 'Imepangwa: {svc}, {when}, kwa {who}. Nambari {ref}. Fika dakika 10 mapema. Kughairi, piga tena au jibu CANCEL {ref}.',
      bookedShort: 'Imepangwa: {svc}, {when}, kwa {who}. Nambari {ref}. Ujumbe wa SMS unakuja.',
      taken: 'Samahani, muda huo umechukuliwa sasa hivi. Chagua mwingine.', none: 'Hakuna nafasi wiki 2 zijazo. Piga simu kituoni.',
      noAppts: 'Huna miadi ijayo.', cancelQ: 'Ghairi miadi hii?', cancelled: 'Miadi yako {ref} imeghairiwa.',
      closed: 'Mabadiliko yanafungwa saa 2 kabla. Piga simu kituoni.', invalid: 'Chaguo si sahihi.',
      inQueue: 'Wewe ni nambari {pos} kwenye foleni, kama dakika {min}.', yourTurn: 'Ni zamu yako. Nenda Chumba {room}.',
      notIn: 'Una miadi {when} lakini bado hujaingia. Jiandikishe mapokezi ukifika.', noToday: 'Huna miadi leo.',
      ended: 'Hakuna kilichopangwa. Piga tena wakati wowote.',
      reminder: 'Kumbusho: {svc} kesho, {when}, Kituo cha Afya Mwangaza. Nambari {ref}. Jibu CANCEL {ref} kama hutaweza kuja.',
      help: 'AfyaSlot: jibu QUEUE kwa nafasi yako foleni, NEXT kwa miadi ijayo, au CANCEL na nambari yako.',
      next: 'Miadi yako ijayo: {svc}, {when}, nambari {ref}.',
      emergency: 'Dharura? Piga 999 au nenda hospitali iliyo karibu sasa.',
    },
  };
  const t = (lang, key, vars) => (T[lang][key] || T.en[key]).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));

  function queueText(phone, lang) {
    const a = AS.todayVisits().find((x) => x.ownerPhone === phone && ['booked', 'reminded', 'checked-in', 'in-consultation'].includes(x.status));
    if (!a) return t(lang, 'noToday');
    if (a.status === 'in-consultation') return t(lang, 'yourTurn', { room: a.room });
    if (a.status === 'checked-in') { const pos = AS.position(a); return t(lang, 'inQueue', { pos, min: AS.waitMinutes(pos) }); }
    return t(lang, 'notIn', { when: time(a.time, lang) });
  }

  /** Books for a phone number, creating the patient if the clinic does not know them yet. */
  async function book({ phone, name, yob, personId, serviceId, date, slot, lang, channel }) {
    if (!AS.user(phone)) AS.createUser({ phone, name, yob });
    const user = AS.user(phone);
    const person = AS.person(phone, personId || 'self') || AS.person(phone, 'self');
    const a = AS.book({
      ownerPhone: phone, personId: person.id, personName: person.id === 'self' ? user.name : person.name,
      serviceId, date, time: slot, consent: true, channel, lang,
    });
    await db.flush();
    note(channel, `booked ${a.ref} for ${phone}`);
    return a;
  }
  const bookedText = (a, lang) => t(lang, 'booked', { svc: svcName(AS.service(a.serviceId), lang), when: AS.fmtWhen(a.date, a.time, lang), who: a.personName, ref: a.ref });

  /* ---------- SMS (Africa's Talking) ---------- */
  async function sendSms(phone, message) {
    if (!env.AT_API_KEY || !env.AT_USERNAME) { note('sms (not sent: no API key)', `${phone}: ${message}`); return { sent: false }; }
    const host = env.AT_USERNAME === 'sandbox' ? 'https://api.sandbox.africastalking.com' : 'https://api.africastalking.com';
    const body = new URLSearchParams({ username: env.AT_USERNAME, to: intl(phone), message });
    if (env.AT_SENDER_ID) body.set('from', env.AT_SENDER_ID);
    try {
      const res = await fetch(host + '/version1/messaging', { method: 'POST', headers: { apiKey: env.AT_API_KEY, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(10000) });
      const data = await res.json().catch(() => ({}));
      const status = data.SMSMessageData && data.SMSMessageData.Recipients && data.SMSMessageData.Recipients[0] && data.SMSMessageData.Recipients[0].status;
      note('sms', `${phone}: ${status || res.status}`);
      return { sent: res.ok };
    } catch (e) { note('sms error', e.message); return { sent: false }; }
  }

  // Web bookings can be confirmed by SMS too, when SMS_FOR_WEB=1.
  const plainBook = AS.book;
  AS.book = function (o) {
    const a = plainBook.call(AS, o);
    if (env.SMS_FOR_WEB === '1' && a.channel === 'web' && a.phone) sendSms(a.phone, bookedText(a, a.lang || 'en'));
    return a;
  };

  // Evening reminders: after 5 p.m., one SMS for each booked appointment tomorrow.
  setInterval(async () => {
    if (new Date().getHours() < 17) return;
    const tomorrow = AS.addDays(AS.todayISO(), 1);
    const due = AS.state.appts.filter((a) => a.date === tomorrow && a.status === 'booked' && a.phone && !a.smsReminderAt);
    for (const a of due) {
      a.smsReminderAt = Date.now();
      const lang = a.lang || 'en';
      await sendSms(a.phone, t(lang, 'reminder', { svc: svcName(AS.service(a.serviceId), lang), when: time(a.time, lang), ref: a.ref }));
    }
    if (due.length) { AS.save(); db.flush().catch(() => {}); }
  }, 10 * 60000).unref();

  /* ---------- callbacks are form posts; guard them ---------- */
  const form = express.urlencoded({ extended: false, limit: '10kb' });
  const guard = (req, res, next) => {
    if (env.CHANNEL_KEY && req.query.key !== env.CHANNEL_KEY) return res.status(403).type('text/plain').send('END Not allowed.');
    if (limited('channel:' + req.ip, 300, 60000)) return res.status(429).type('text/plain').send('END Too many requests. Try again shortly.');
    next();
  };

  /* ---------- B1. USSD ----------
     Africa's Talking posts the whole path of key presses each time (text = "1*2*3"). We replay it
     through the menus: 0 goes back, 00 goes home, and an invalid entry is ignored and explained. */
  const sessions = new Map(); // USSD session id -> language when the session began
  function ussdReply(phone, text, sessionId) {
    const inputs = text ? String(text).split('*') : [];
    if (!sessions.has(sessionId)) { sessions.set(sessionId, langOf(phone)); if (sessions.size > 5000) sessions.delete(sessions.keys().next().value); }
    let lang = sessions.get(sessionId); // replayed from the start of the session, so a language switch is not undone
    const known = !!AS.user(phone);
    let state = { screen: 'root', data: {} };
    let history = [];
    let error = false;
    let action = null;

    const people = () => (AS.user(phone) ? AS.personsFor(phone) : []);
    function step(s, v, last) {
      const d = Object.assign({}, s.data);
      const pick = (list) => { const i = Number(v) - 1; return /^\d+$/.test(v) && i >= 0 && i < list.length ? list[i] : undefined; };
      switch (s.screen) {
        case 'root':
          if (v === '1') return known ? (people().length > 1 ? { screen: 'who', data: d } : { screen: 'svc', data: d }) : { screen: 'name', data: d };
          if (v === '2') return { screen: 'appts', data: d };
          if (v === '3') return last ? (action = 'queue', s) : null;
          if (v === '4') { lang = lang === 'en' ? 'sw' : 'en'; if (last) langs.set(phone, lang); return { screen: 'root', data: d }; }
          return null;
        case 'name': return v.trim().length >= 2 ? { screen: 'yob', data: Object.assign(d, { name: v.trim().slice(0, 60) }) } : null;
        case 'yob': { const y = Number(v); return y >= 1900 && y <= new Date().getFullYear() ? { screen: 'svc', data: Object.assign(d, { yob: y }) } : null; }
        case 'who': { const p = pick(people()); return p ? { screen: 'svc', data: Object.assign(d, { personId: p.id }) } : null; }
        case 'svc': { const svc = pick(AS.services()); return svc ? { screen: 'day', data: Object.assign(d, { serviceId: svc.id }) } : null; }
        case 'day': { const x = pick(freeDays(AS.service(d.serviceId))); return x ? { screen: 'time', data: Object.assign(d, { date: x.date }) } : null; }
        case 'time': { const x = pick(freeTimes(AS.service(d.serviceId), d.date)); return x ? { screen: 'confirm', data: Object.assign(d, { slot: x }) } : null; }
        case 'confirm':
          if (v === '1' || v === '2') return last ? (action = v === '1' ? 'book' : 'stop', s) : s;
          return null;
        case 'appts': { const a = pick(AS.upcoming(phone).slice(0, 3)); return a ? { screen: 'appt', data: Object.assign(d, { apptId: a.id }) } : null; }
        case 'appt': return v === '1' ? (last ? (action = 'cancel', s) : s) : null;
        default: return null;
      }
    }
    inputs.forEach((v, i) => {
      const last = i === inputs.length - 1;
      if (v === '00') { state = { screen: 'root', data: {} }; history = []; error = false; return; }
      if (v === '0' && history.length) { state = history.pop(); error = false; return; }
      const next = step(state, v.trim(), last);
      if (next === null) { error = last; return; }
      if (next !== state) { history.push(state); state = next; }
      error = false;
    });
    return { state, lang, error, action };
  }

  function ussdScreen({ state, lang, error }, phone) {
    const d = state.data;
    const list = (items) => items.map((x, i) => `${i + 1}. ${x}`).join('\n');
    const head = error ? t(lang, 'invalid') + '\n' : '';
    const back = `\n0. ${t(lang, 'back')}`;
    switch (state.screen) {
      case 'root': return `CON ${head}${t(lang, 'welcome')}\n${list([t(lang, 'book'), t(lang, 'mine'), t(lang, 'queue'), t(lang, 'other')])}`;
      case 'name': return `CON ${head}${t(lang, 'name')}`;
      case 'yob': return `CON ${head}${t(lang, 'yob')}`;
      case 'who': return `CON ${head}${t(lang, 'who')}\n${list(AS.personsFor(phone).map((p) => (p.id === 'self' ? t(lang, 'me') : p.name)))}${back}`;
      case 'svc': return `CON ${head}${t(lang, 'svc')}\n${list(AS.services().map((s) => svcName(s, lang)))}${back}`;
      case 'day': {
        const days = freeDays(AS.service(d.serviceId));
        if (!days.length) return `END ${t(lang, 'none')}`;
        return `CON ${head}${t(lang, 'dayQ')}\n${list(days.map((x) => `${day(x.date, lang)} (${t(lang, 'free', { n: x.free })})`))}${back}`;
      }
      case 'time': return `CON ${head}${t(lang, 'timeQ')}\n${list(freeTimes(AS.service(d.serviceId), d.date).map((x) => time(x, lang)))}${back}`;
      case 'confirm': {
        const who = d.personId && d.personId !== 'self' ? AS.person(phone, d.personId).name : (d.name || (AS.user(phone) || {}).name);
        return `CON ${head}${svcName(AS.service(d.serviceId), lang)}\n${AS.fmtWhen(d.date, d.slot, lang)}\n${who}\n${t(lang, 'consent')}\n1. ${t(lang, 'confirm')}\n2. ${t(lang, 'cancelWord')}`;
      }
      case 'appts': {
        const appts = AS.upcoming(phone).slice(0, 3);
        if (!appts.length) return `END ${t(lang, 'noAppts')}`;
        return `CON ${head}${t(lang, 'mine')}\n${list(appts.map((a) => `${day(a.date, lang)} ${time(a.time, lang)} ${a.ref}`))}${back}`;
      }
      case 'appt': {
        const a = AS.appt(d.apptId);
        return `CON ${head}${svcName(AS.service(a.serviceId), lang)}\n${AS.fmtWhen(a.date, a.time, lang)} (${a.ref})\n${t(lang, 'cancelQ')}\n1. ${t(lang, 'cancelWord')}${back}`;
      }
      default: return `END ${t(lang, 'ended')}`;
    }
  }

  app.post('/ussd', guard, form, async (req, res) => {
    res.type('text/plain');
    const phone = local(req.body.phoneNumber);
    if (!phone) return res.send('END This service is for Kenyan mobile numbers.');
    const r = ussdReply(phone, req.body.text || '', String(req.body.sessionId || phone));
    const lang = r.lang;
    const d = r.state.data;
    try {
      if (r.action === 'queue') return res.send(`END ${queueText(phone, lang)}`);
      if (r.action === 'stop') return res.send(`END ${t(lang, 'ended')}`);
      if (r.action === 'cancel') {
        const a = AS.appt(d.apptId);
        if (!a || a.ownerPhone !== phone) return res.send(`END ${t(lang, 'noAppts')}`);
        if (!AS.canChange(a)) return res.send(`END ${t(lang, 'closed')}`);
        AS.cancel(a.id, 'self'); await db.flush();
        note('ussd', `cancelled ${a.ref}`);
        return res.send(`END ${t(lang, 'cancelled', { ref: a.ref })}`);
      }
      if (r.action === 'book') {
        let a;
        try {
          a = await book({ phone, name: d.name, yob: d.yob, personId: d.personId, serviceId: d.serviceId, date: d.date, slot: d.slot, lang, channel: 'ussd' });
        } catch (e) { if (e.code === 'taken') return res.send(`END ${t(lang, 'taken')}`); throw e; }
        sendSms(phone, bookedText(a, lang));
        return res.send(`END ${t(lang, 'bookedShort', { svc: svcName(AS.service(a.serviceId), lang), when: AS.fmtWhen(a.date, a.time, lang), who: a.personName, ref: a.ref })}`);
      }
      res.send(ussdScreen(r, phone));
    } catch (e) {
      console.error('USSD', e);
      res.send('END Something went wrong. Please try again.');
    }
  });

  /* ---------- B2. Incoming SMS: QUEUE, NEXT, CANCEL <ref> ---------- */
  app.post('/sms/inbound', guard, form, async (req, res) => {
    res.sendStatus(200);
    const phone = local(req.body.from);
    if (!phone) return;
    const words = String(req.body.text || '').trim().toUpperCase().split(/\s+/);
    const lang = langOf(phone);
    note('sms in', `${phone}: ${words.join(' ')}`);
    if (['QUEUE', 'FOLENI'].includes(words[0])) return sendSms(phone, queueText(phone, lang));
    if (['NEXT', 'MIADI'].includes(words[0])) {
      const a = AS.upcoming(phone)[0];
      return sendSms(phone, a ? t(lang, 'next', { svc: svcName(AS.service(a.serviceId), lang), when: AS.fmtWhen(a.date, a.time, lang), ref: a.ref }) : t(lang, 'noAppts'));
    }
    if (['CANCEL', 'GHAIRI'].includes(words[0]) && words[1]) {
      const a = AS.apptByRef(words[1]);
      if (!a || a.ownerPhone !== phone) return sendSms(phone, t(lang, 'noAppts'));
      if (!AS.canChange(a)) return sendSms(phone, t(lang, 'closed'));
      AS.cancel(a.id, 'self'); await db.flush();
      return sendSms(phone, t(lang, 'cancelled', { ref: a.ref }));
    }
    return sendSms(phone, t(lang, 'help'));
  });

  /* ---------- C. WhatsApp assistant (Cloud API webhooks) ---------- */
  const chats = new Map(); // phone -> { step, data, at }
  const chatOf = (phone) => { const c = chats.get(phone); if (c && Date.now() - c.at < 30 * 60000) return c; const n = { step: null, data: {}, at: Date.now() }; chats.set(phone, n); return n; };
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  async function waSend(to, payload) {
    const body = Object.assign({ messaging_product: 'whatsapp', recipient_type: 'individual', to }, payload);
    if (!env.WA_TOKEN || !env.WA_PHONE_NUMBER_ID) { note('whatsapp (not sent: no token)', `${to}: ${JSON.stringify(payload).slice(0, 1100)}`); return; }
    try {
      const res = await fetch(`https://graph.facebook.com/${env.WA_GRAPH_VERSION || 'v23.0'}/${env.WA_PHONE_NUMBER_ID}/messages`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.WA_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) note('whatsapp error', `${res.status} ${(await res.text()).slice(0, 200)}`);
    } catch (e) { note('whatsapp error', e.message); }
  }
  const waText = (to, text) => waSend(to, { type: 'text', text: { body: text } });
  const waList = (to, text, button, rows) => waSend(to, { type: 'interactive', interactive: { type: 'list', body: { text }, action: { button: cut(button, 20), sections: [{ title: cut(button, 24), rows: rows.slice(0, 10) }] } } });
  const waButtons = (to, text, buttons) => waSend(to, { type: 'interactive', interactive: { type: 'button', body: { text }, action: { buttons: buttons.slice(0, 3).map(([id, title]) => ({ type: 'reply', reply: { id, title: cut(title, 20) } })) } } });

  function waMenu(to, phone, lang) {
    return waList(to, `${t(lang, 'welcome')}\n${t(lang, 'emergency')}`, lang === 'sw' ? 'Menyu' : 'Menu', [
      { id: 'menu:book', title: cut(t(lang, 'book'), 24) },
      { id: 'menu:mine', title: cut(t(lang, 'mine'), 24) },
      { id: 'menu:queue', title: cut(t(lang, 'queue'), 24) },
      { id: 'menu:lang', title: t(lang, 'other') },
    ]);
  }
  const waServices = (to, lang) => waList(to, t(lang, 'svc'), t(lang, 'svc'), AS.services().map((s) => ({
    id: 'svc:' + s.id, title: cut(svcName(s, lang), 24), description: cut(svcName(s, lang) + ' · ' + s.days.map((x) => AS.dayShort(x, lang)).join(', '), 72),
  })));

  async function waHandle(waId, input) {
    const phone = local(waId);
    if (!phone) return;
    const lang = langOf(phone);
    const chat = chatOf(phone);
    chat.at = Date.now();
    const [kind, value] = String(input.id || '').split(':');
    const text = String(input.text || '').trim();
    note('whatsapp in', `${phone}: ${input.id || text}`);

    if (!input.id && chat.step === 'name') {
      if (text.length < 2) return waText(waId, t(lang, 'name'));
      chat.data.name = text.slice(0, 60); chat.step = 'yob';
      return waText(waId, t(lang, 'yob'));
    }
    if (!input.id && chat.step === 'yob') {
      const y = Number(text);
      if (!(y >= 1900 && y <= new Date().getFullYear())) return waText(waId, `${t(lang, 'invalid')} ${t(lang, 'yob')}`);
      chat.data.yob = y; chat.step = null;
      return waServices(waId, lang);
    }
    if (kind === 'menu' && value === 'lang') { langs.set(phone, lang === 'en' ? 'sw' : 'en'); return waMenu(waId, phone, langOf(phone)); }
    if (kind === 'menu' && value === 'queue') return waText(waId, queueText(phone, lang));
    if (kind === 'menu' && value === 'book') {
      chat.data = {};
      if (!AS.user(phone)) { chat.step = 'name'; return waText(waId, t(lang, 'name')); }
      return waServices(waId, lang);
    }
    if (kind === 'svc') {
      const svc = AS.service(value);
      if (!svc) return waMenu(waId, phone, lang);
      chat.data.serviceId = svc.id;
      const days = freeDays(svc);
      if (!days.length) return waText(waId, t(lang, 'none'));
      return waList(waId, `${svcName(svc, lang)}\n${t(lang, 'dayQ')}`, t(lang, 'dayQ'), days.map((x) => ({ id: 'day:' + x.date, title: cut(day(x.date, lang), 24), description: t(lang, 'free', { n: x.free }) })));
    }
    if (kind === 'day' && chat.data.serviceId) {
      chat.data.date = value;
      const times = freeTimes(AS.service(chat.data.serviceId), value);
      if (!times.length) return waText(waId, t(lang, 'taken'));
      return waList(waId, `${day(value, lang)}\n${t(lang, 'timeQ')}`, t(lang, 'timeQ'), times.map((x) => ({ id: 'time:' + x, title: time(x, lang) })));
    }
    if (kind === 'time' && chat.data.date) {
      chat.data.slot = input.id.slice(5);
      const svc = AS.service(chat.data.serviceId);
      const who = chat.data.name || (AS.user(phone) || {}).name;
      return waButtons(waId, `${svcName(svc, lang)}\n${AS.fmtWhen(chat.data.date, chat.data.slot, lang)}\n${who}\n\n${t(lang, 'consent')}`, [['book:yes', t(lang, 'confirm')], ['book:no', t(lang, 'cancelWord')]]);
    }
    if (kind === 'book' && value === 'no') { chat.data = {}; return waText(waId, t(lang, 'ended')); }
    if (kind === 'book' && value === 'yes' && chat.data.slot) {
      const d = chat.data;
      try {
        const a = await book({ phone, name: d.name, yob: d.yob, serviceId: d.serviceId, date: d.date, slot: d.slot, lang, channel: 'whatsapp' });
        chat.data = {};
        return waText(waId, bookedText(a, lang));
      } catch (e) {
        if (e.code === 'taken') return waText(waId, t(lang, 'taken'));
        throw e;
      }
    }
    if (kind === 'menu' && value === 'mine') {
      const appts = AS.upcoming(phone).slice(0, 10);
      if (!appts.length) return waText(waId, t(lang, 'noAppts'));
      return waList(waId, t(lang, 'mine'), t(lang, 'mine'), appts.map((a) => ({ id: 'appt:' + a.id, title: cut(`${day(a.date, lang)} ${time(a.time, lang)}`, 24), description: cut(`${svcName(AS.service(a.serviceId), lang)} · ${a.ref}`, 72) })));
    }
    if (kind === 'appt') {
      const a = AS.appt(value);
      if (!a || a.ownerPhone !== phone) return waMenu(waId, phone, lang);
      return waButtons(waId, `${svcName(AS.service(a.serviceId), lang)}\n${AS.fmtWhen(a.date, a.time, lang)} (${a.ref})\n${t(lang, 'cancelQ')}`, [['cancel:' + a.id, t(lang, 'cancelWord')], ['menu:home', t(lang, 'back')]]);
    }
    if (kind === 'cancel') {
      const a = AS.appt(value);
      if (!a || a.ownerPhone !== phone) return waMenu(waId, phone, lang);
      if (!AS.canChange(a)) return waText(waId, t(lang, 'closed'));
      AS.cancel(a.id, 'self'); await db.flush();
      return waText(waId, t(lang, 'cancelled', { ref: a.ref }));
    }
    return waMenu(waId, phone, lang);
  }

  app.get('/webhooks/whatsapp', (req, res) => {
    if (req.query['hub.mode'] === 'subscribe' && env.WA_VERIFY_TOKEN && req.query['hub.verify_token'] === env.WA_VERIFY_TOKEN) return res.type('text/plain').send(String(req.query['hub.challenge'] || ''));
    res.sendStatus(403);
  });

  app.post('/webhooks/whatsapp', (req, res) => {
    if (env.WA_APP_SECRET) {
      const sig = req.get('X-Hub-Signature-256') || '';
      const want = 'sha256=' + crypto.createHmac('sha256', env.WA_APP_SECRET).update(req.rawBody || '').digest('hex');
      if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return res.sendStatus(401);
    }
    res.sendStatus(200); // answer Meta at once; replies go out as separate API calls
    for (const entry of (req.body && req.body.entry) || []) {
      for (const change of entry.changes || []) {
        for (const m of (change.value && change.value.messages) || []) {
          const reply = m.interactive && (m.interactive.list_reply || m.interactive.button_reply);
          waHandle(m.from, reply ? { id: reply.id } : { text: m.text && m.text.body }).catch((e) => console.error('WhatsApp', e));
        }
      }
    }
  });

  /* ---------- status for the Testing tools page ---------- */
  return {
    status: () => ({
      ussd: { url: '/ussd', protected: !!env.CHANNEL_KEY },
      sms: { inbound: '/sms/inbound', sending: !!(env.AT_API_KEY && env.AT_USERNAME), username: env.AT_USERNAME || null, webConfirmations: env.SMS_FOR_WEB === '1' },
      whatsapp: { webhook: '/webhooks/whatsapp', sending: !!(env.WA_TOKEN && env.WA_PHONE_NUMBER_ID), verifyTokenSet: !!env.WA_VERIFY_TOKEN, signatureChecked: !!env.WA_APP_SECRET },
      log: log.slice(0, 30),
    }),
  };
};
