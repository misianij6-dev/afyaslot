/* AfyaSlot — feature-phone channels (USSD simulator, SMS inbox) and the facilitator panel. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, t = AS.t, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  /* ================= USSD (S11): same booking rules as the web app (FR-12) ================= */
  const U = {
    en: {
      title: 'AfyaSlot', book: 'Book appointment', mine: 'My appointments', cancel: 'Cancel appointment', help: 'Help',
      lang: 'Kiswahili', back: 'Back', more: 'More', invalid: 'Invalid choice. Try again.',
      reg_name: 'Welcome to AfyaSlot.\nEnter your full name:', reg_yob: 'Enter your year of birth (e.g. 1958):',
      svc: 'Choose service:', day: 'Choose day:', time: 'Choose time:', none_days: 'No free days. Call {phone}.',
      conf: 'Confirm:\n{svc}\n{when}\nBy confirming you agree we keep this appointment.\n1. Yes\n2. No',
      booked: 'Booked! Ref {ref}.\nAn SMS with the details is on its way.',
      mine_none: 'You have no upcoming appointments.', cancel_none: 'No appointments can be cancelled here. Call {phone}.',
      cancel_q: 'Cancel {when}?\n1. Yes\n2. No', cancelled: 'Cancelled. Ref {ref}. An SMS is on its way.',
      help_txt: 'Call {phone} (Mon-Sat 8am-5pm).\nEmergency? Call 999 or go to the nearest hospital.',
      bye: 'Thank you for using AfyaSlot.', ended: 'Session ended.\nDial {code} again to continue where you left off.',
      resume: 'Continue where you left off?\n1. Yes\n2. Start again', taken: 'That time was just taken. Choose another:',
    },
    sw: {
      title: 'AfyaSlot', book: 'Panga miadi', mine: 'Miadi yangu', cancel: 'Ghairi miadi', help: 'Msaada',
      lang: 'English', back: 'Rudi', more: 'Zaidi', invalid: 'Chaguo si sahihi. Jaribu tena.',
      reg_name: 'Karibu AfyaSlot.\nAndika jina lako kamili:', reg_yob: 'Andika mwaka wako wa kuzaliwa (mfano 1958):',
      svc: 'Chagua huduma:', day: 'Chagua siku:', time: 'Chagua muda:', none_days: 'Hakuna siku zenye nafasi. Piga {phone}.',
      conf: 'Thibitisha:\n{svc}\n{when}\nUkithibitisha, unakubali tuhifadhi miadi hii.\n1. Ndiyo\n2. Hapana',
      booked: 'Imepangwa! Nambari {ref}.\nSMS yenye maelezo inakuja.',
      mine_none: 'Huna miadi ijayo.', cancel_none: 'Hakuna miadi inayoweza kughairiwa hapa. Piga {phone}.',
      cancel_q: 'Ghairi {when}?\n1. Ndiyo\n2. Hapana', cancelled: 'Imeghairiwa. Nambari {ref}. SMS inakuja.',
      help_txt: 'Piga {phone} (Jtt-Jms saa 2 asubuhi - 11 jioni).\nDharura? Piga 999 au nenda hospitali iliyo karibu.',
      bye: 'Asante kwa kutumia AfyaSlot.', ended: 'Kipindi kimeisha.\nPiga {code} tena kuendelea ulipoachia.',
      resume: 'Endelea ulipoachia?\n1. Ndiyo\n2. Anza upya', taken: 'Muda huo umechukuliwa. Chagua mwingine:',
    },
  };
  const u = (k, vars) => {
    let s = (U[AS.lang()] || U.en)[k] || U.en[k];
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, x) => vars[x] ?? m);
    return s;
  };
  const TIMEOUT = 180; // seconds, typical for Kenyan USSD gateways
  const PAGE = 5;

  // live session (per tab) + resumable copy in shared state (AR-08)
  let sess = null; // {phone, node, data, started, last, error}
  let ussdPhone = '0722000111';

  function screenText() {
    if (!sess) return null;
    const d = sess.data;
    const err = sess.error ? u(sess.error) + '\n' : '';
    switch (sess.node) {
      case 'reg_name': return err + u('reg_name');
      case 'reg_yob': return err + u('reg_yob');
      case 'resume': return u('resume');
      case 'main': return `${err}${u('title')} - ${AS.CLINIC.name}\n1. ${u('book')}\n2. ${u('mine')}\n3. ${u('cancel')}\n4. ${u('help')}\n5. ${u('lang')}`;
      case 'svc': return `${err}${u('svc')}\n` + AS.services().map((s, i) => `${i + 1}. ${AS.tx(s.name)}`).join('\n') + `\n0. ${u('back')}`;
      case 'day': {
        const days = dayList();
        if (!days.length) return u('none_days', { phone: AS.CLINIC.phone }) + `\n0. ${u('back')}`;
        return `${err}${u('day')}\n` + days.map((x, i) => `${i + 1}. ${AS.fmtDate(x.date)}`).join('\n') + `\n0. ${u('back')}`;
      }
      case 'time': {
        const all = timeList();
        const page = all.slice(d.page * PAGE, d.page * PAGE + PAGE);
        const more = all.length > (d.page + 1) * PAGE ? `\n9. ${u('more')}` : '';
        return `${err}${d.takenMsg ? u('taken') : u('time')}\n` + page.map((s, i) => `${i + 1}. ${AS.fmtTimeSms(s.time)}`).join('\n') + more + `\n0. ${u('back')}`;
      }
      case 'conf': return err + u('conf', { svc: AS.tx(AS.service(d.svc).name), when: AS.fmtWhenSms(d.date, d.time) });
      case 'mine': {
        const list = AS.upcoming(sess.phone).slice(0, 3);
        return (list.length ? list.map((a) => `${a.ref} ${AS.fmtWhenSms(a.date, a.time)}`).join('\n') : u('mine_none')) + `\n0. ${u('back')}`;
      }
      case 'cancel': {
        const list = cancellable();
        if (!list.length) return u('cancel_none', { phone: AS.CLINIC.phone }) + `\n0. ${u('back')}`;
        return `${err}${u('cancel')}:\n` + list.map((a, i) => `${i + 1}. ${AS.fmtWhenSms(a.date, a.time)}`).join('\n') + `\n0. ${u('back')}`;
      }
      case 'cancel_q': { const a = AS.appt(d.appt); return u('cancel_q', { when: AS.fmtWhenSms(a.date, a.time) }); }
      default: return '';
    }
  }
  const dayList = () => AS.daysFor(AS.service(sess.data.svc), 14).filter((x) => x.free > 0).slice(0, 5);
  const timeList = () => AS.slotsFor(AS.service(sess.data.svc), sess.data.date).filter((s) => s.state === 'free');
  const cancellable = () => AS.upcoming(sess.phone).filter((a) => AS.canChange(a)).slice(0, 3);

  // The half-finished session is kept on this device so a timed-out session can resume (AR-08).
  const RKEY = 'afyaslot.ussd';
  const readSaved = () => { try { return JSON.parse(localStorage.getItem(RKEY) || 'null'); } catch (e) { return null; } };
  function persist() {
    const keep = sess && sess.node !== 'end' ? { phone: sess.phone, node: sess.node, data: sess.data, at: Date.now() } : null;
    try { if (keep) localStorage.setItem(RKEY, JSON.stringify(keep)); else localStorage.removeItem(RKEY); } catch (e) { /* private mode */ }
  }
  function end(msg) { sess = { phone: sess.phone, node: 'end', data: {}, endText: msg }; try { localStorage.removeItem(RKEY); } catch (e) { /* ignore */ } }

  function dial(code) {
    const clean = code.replace(/\s/g, '');
    if (clean !== AS.CLINIC.ussd) { sess = { phone: ussdPhone, node: 'end', data: {}, endText: 'Unknown code. Try ' + AS.CLINIC.ussd }; return; }
    const saved = readSaved();
    const now = Date.now();
    sess = { phone: ussdPhone, node: 'main', data: {}, started: now, last: now };
    if (!AS.user(ussdPhone)) sess.node = 'reg_name';
    if (saved && saved.phone === ussdPhone && now - saved.at < 10 * 60000 && !['main', 'reg_name'].includes(saved.node)) {
      sess.node = 'resume';
      sess.saved = saved;
    }
  }

  async function answer(input) {
    const v = input.trim();
    const d = sess.data;
    sess.error = null;
    sess.last = Date.now();
    const n = Number(v);
    const bad = () => { sess.error = 'invalid'; };
    switch (sess.node) {
      case 'resume':
        if (v === '1') { sess.node = sess.saved.node; sess.data = sess.saved.data; }
        else if (v === '2') sess.node = 'main';
        else bad();
        break;
      case 'reg_name':
        if (v.length < 2) bad(); else { d.name = v; sess.node = 'reg_yob'; }
        break;
      case 'reg_yob':
        if (!/^\d{4}$/.test(v) || n < 1900 || n > new Date().getFullYear()) bad();
        else {
          try { await AS.act('ussdRegister', { phone: sess.phone, name: d.name, yob: n }); sess.data = {}; sess.node = 'main'; } catch (e) { return end(e.message); }
        }
        break;
      case 'main':
        if (v === '1') sess.node = 'svc';
        else if (v === '2') sess.node = 'mine';
        else if (v === '3') sess.node = 'cancel';
        else if (v === '4') return end(u('help_txt', { phone: AS.CLINIC.phone }));
        else if (v === '5') AS.setPref('lang', AS.lang() === 'en' ? 'sw' : 'en');
        else bad();
        break;
      case 'svc':
        if (v === '0') sess.node = 'main';
        else if (n >= 1 && n <= AS.services().length) { d.svc = AS.services()[n - 1].id; sess.node = 'day'; }
        else bad();
        break;
      case 'day': {
        const days = dayList();
        if (v === '0') sess.node = 'svc';
        else if (n >= 1 && n <= days.length) { d.date = days[n - 1].date; d.page = 0; d.takenMsg = false; sess.node = 'time'; }
        else bad();
        break;
      }
      case 'time': {
        const all = timeList();
        const page = all.slice(d.page * PAGE, d.page * PAGE + PAGE);
        if (v === '0') { if (d.page > 0) d.page -= 1; else sess.node = 'day'; }
        else if (v === '9' && all.length > (d.page + 1) * PAGE) d.page += 1;
        else if (n >= 1 && n <= page.length) { d.time = page[n - 1].time; sess.node = 'conf'; }
        else bad();
        break;
      }
      case 'conf':
        if (v === '2') { sess.node = 'time'; break; }
        if (v !== '1') { bad(); break; }
        try {
          const a = await AS.act('book', { personId: 'self', serviceId: d.svc, date: d.date, time: d.time, channel: 'ussd', consent: true, phone: sess.phone });
          return end(u('booked', { ref: a.ref }));
        } catch (e) {
          if (e.code === 'taken') { d.takenMsg = true; d.page = 0; sess.node = 'time'; } else return end(e.message);
        }
        break;
      case 'mine':
        if (v === '0') sess.node = 'main'; else bad();
        break;
      case 'cancel': {
        const list = cancellable();
        if (v === '0') sess.node = 'main';
        else if (n >= 1 && n <= list.length) { d.appt = list[n - 1].id; sess.node = 'cancel_q'; }
        else bad();
        break;
      }
      case 'cancel_q':
        if (v === '1') {
          const a = AS.appt(d.appt);
          try { await AS.act('cancel', { id: d.appt, by: 'ussd', notify: true }); } catch (e) { return end(e.message); }
          return end(u('cancelled', { ref: a.ref }));
        }
        if (v === '2') sess.node = 'cancel'; else bad();
        break;
      default: break;
    }
    persist();
  }

  function timeout() {
    if (!sess || sess.node === 'end') return;
    persist();
    sess = { phone: sess.phone, node: 'end', data: {}, endText: u('ended', { code: AS.CLINIC.ussd }) };
  }

  const isAdmin = () => AS.session && AS.session.role === 'admin';
  const myPhone = () => (AS.session && AS.session.phone) || null;
  const backHref = () => '#/' + ((AS.session && AS.session.home) || 'home');

  S.ussd = () => {
    if (!isAdmin()) ussdPhone = myPhone();
    const screen = h('div', { class: 'fp-screen', 'aria-live': 'polite', 'aria-atomic': 'true' });
    const input = h('input', { class: 'fp-input', 'aria-label': 'Reply', inputmode: 'tel', autocomplete: 'off', 'data-fk': 'ussd-in' });
    const timer = h('p', { class: 'hint', 'aria-live': 'off' });
    let busy = false;

    function draw() {
      if (!sess) {
        screen.replaceChildren(h('p', { class: 'fp-text' }, `Dial ${AS.CLINIC.ussd} and press Call.`));
        input.placeholder = AS.CLINIC.ussd;
      } else if (sess.node === 'end') {
        screen.replaceChildren(h('p', { class: 'fp-text' }, sess.endText));
        input.placeholder = 'Press Call to dial again';
      } else {
        screen.replaceChildren(h('p', { class: 'fp-text' }, busy ? 'Please wait…' : screenText()));
        input.placeholder = '';
      }
      const live = sess && sess.node !== 'end';
      callBtn.replaceChildren(I('phone'), live ? 'Send' : 'Call');
      if (live) {
        const left = TIMEOUT - Math.floor((Date.now() - sess.last) / 1000);
        timer.textContent = `Session time left: ${Math.floor(left / 60)}:${String(Math.max(0, left % 60)).padStart(2, '0')} (gateways end idle sessions after about ${TIMEOUT} s)`;
        if (left <= 0) { timeout(); draw(); }
      } else timer.textContent = '';
    }

    async function submit() {
      if (busy) return;
      const v = input.value;
      input.value = '';
      if (!sess || sess.node === 'end') dial(v || AS.CLINIC.ussd);
      else { busy = true; draw(); await answer(v); busy = false; }
      draw();
      input.focus();
    }
    const callBtn = h('button', { class: 'fp-call', type: 'button', onclick: submit });
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    const pad = h('div', { class: 'fp-keys' }, keys.map((k) => h('button', { type: 'button', class: 'fp-key', onclick: () => { input.value += k; input.focus(); } }, k)));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });

    const simField = isAdmin()
      ? h('div', { class: 'field' }, h('label', { class: 'label', for: 'simno' }, 'SIM number used for this test'),
        h('select', { id: 'simno', class: 'input', onchange: (e) => { ussdPhone = e.target.value; sess = null; draw(); } }, phoneOptions(ussdPhone)))
      : h('p', { class: 'hint' }, `This simulated phone uses your number, ${AS.fmtPhone(ussdPhone)}.`);

    draw();
    AS.every(1000, draw);

    return h('div', { class: 'channel-page' },
      h('header', { class: 'channel-head' },
        h('a', { class: 'back-btn', href: backHref() }, I('back'), t('back')),
        h('h1', { class: 'title' }, 'Feature-phone booking (USSD)'),
        h('p', { class: 'lead' }, 'The menu a patient sees after dialling the short code on a basic phone. It uses the same times and rules as the web app, so a time booked here disappears there too.')),
      h('div', { class: 'channel-grid' },
        h('div', { class: 'fphone' },
          h('div', { class: 'fp-brand', 'aria-hidden': 'true' }, 'Simulated feature phone'),
          screen,
          h('div', { class: 'fp-entry' }, input),
          h('div', { class: 'fp-actions' },
            h('button', { class: 'fp-end', type: 'button', onclick: () => { if (sess && sess.node !== 'end') { persist(); end(u('bye')); } else sess = null; draw(); } }, I('x'), 'End'),
            callBtn),
          pad),
        h('aside', { class: 'channel-side' },
          simField,
          timer,
          h('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { timeout(); draw(); } }, I('clock'), 'Simulate a session time-out'),
          h('a', { class: 'btn btn-ghost', href: '#/sms' + (isAdmin() ? '?to=' + ussdPhone : '') }, I('msg'), 'Open the SMS inbox'),
          h('div', { class: 'card' },
            h('h2', { class: 'h3' }, 'How to use it'),
            h('ol', { class: 'steps' },
              h('li', null, `Press Call with the field empty to dial ${AS.CLINIC.ussd}.`),
              h('li', null, 'Type a number from the menu and press Send (or Enter).'),
              h('li', null, 'Press "Simulate a session time-out" mid-booking, then dial again to continue where you left off.'))))));
  };

  function phoneOptions(selected) {
    const nums = new Set(['0722000111', '0712345678']);
    Object.keys(AS.state.users).forEach((p) => nums.add(p));
    nums.add('0733000222');
    return [...nums].map((p) => {
      const u2 = AS.user(p);
      return h('option', { value: p, selected: p === selected }, `${AS.fmtPhone(p)}${u2 ? ' (' + u2.name + ')' : ' (new number)'}`);
    });
  }

  /* ================= SMS inbox (simulated phone) ================= */
  S.sms = (p) => {
    const phone = isAdmin() ? (p.to || ussdPhone) : myPhone();
    const msgs = AS.smsFor(phone);
    AS.noSmsBanner = true;
    AS.onLeave(() => { AS.noSmsBanner = false; });
    const input = h('input', { id: 'reply', class: 'input', autocomplete: 'off', placeholder: 'C, R or a message', 'data-fk': 'reply' });
    const list = h('ol', { class: 'sms-list' }, msgs.length ? msgs.map((m) => h('li', { class: 'sms sms-' + m.dir },
      h('p', null, m.body),
      h('span', { class: 'sms-meta' }, `${AS.fmtClock(new Date(m.at))}${m.dir === 'out' ? `, ${m.body.length} of 160 characters` : ''}`)))
      : h('li', { class: 'empty' }, I('msg'), h('p', null, 'No messages for this number yet.')));
    const numbers = [...new Set(AS.state.sms.map((m) => m.to).concat(phone))];
    setTimeout(() => { if (list.lastElementChild) list.lastElementChild.scrollIntoView({ block: 'end' }); }, 0);
    return h('div', { class: 'channel-page' },
      h('header', { class: 'channel-head' },
        h('a', { class: 'back-btn', href: backHref() }, I('back'), t('back')),
        h('h1', { class: 'title' }, 'SMS inbox'),
        h('p', { class: 'lead' }, 'The messages AfyaSlot sends to this phone. Reply C to cancel or R to change your next appointment. No message names the service, because phones are often shared.')),
      isAdmin() ? h('div', { class: 'field' },
        h('label', { class: 'label', for: 'smsno' }, 'Phone number'),
        h('select', { id: 'smsno', class: 'input', onchange: (e) => AS.go('sms?to=' + e.target.value) },
          numbers.map((n) => h('option', { value: n, selected: n === phone }, AS.fmtPhone(n) + (AS.user(n) ? ` (${AS.user(n).name})` : ''))))) : null,
      h('div', { class: 'sms-phone' },
        h('p', { class: 'sms-from' }, I('msg'), 'AfyaSlot'),
        list,
        h('form', {
          class: 'sms-reply',
          onsubmit: async (e) => {
            e.preventDefault();
            if (!input.value.trim()) return;
            const text = input.value;
            input.value = '';
            try { await AS.act('smsReply', { phone, text }); } catch (err) { AS.fail(err); }
          },
        }, h('label', { class: 'vh', for: 'reply' }, 'Reply'), input, h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, 'Send'))));
  };

  /* ================= Testing tools (administrators, for usability sessions) ================= */
  S.facilitator = () => {
    const tasks = [
      ['Book', 'Your child needs a check-up. Book the earliest morning slot at the Child Clinic next week.', 'Unaided, under 3 min, at most 1 error'],
      ['Recover', 'The slot you want gets taken. Pick another time. (Tick "Next time is just taken" first.)', 'Picks an alternative within 30 s'],
      ['Reschedule', 'Something came up. Move your appointment to the next day.', 'Unaided, under 90 s'],
      ['Find information', 'Does SHA cover the dental clinic, and what should you bring?', 'Correct answer within 60 s'],
      ['Get help', 'You are confused and want to talk to someone at the clinic.', 'Finds help within 20 s'],
      ['Receptionist', 'A walk-in patient arrives. Add them to the queue and check in Mr Otieno.', 'Both done in under 45 s'],
    ];
    const run = (name, args, ok) => async () => { try { const r = await AS.act(name, args); AS.toast(ok(r), { icon: 'check' }); } catch (e) { AS.fail(e); } };
    return h('div', { class: 'channel-page' },
      h('header', { class: 'channel-head' },
        h('a', { class: 'back-btn', href: backHref() }, I('back'), t('back')),
        h('h1', { class: 'title' }, 'Testing tools'),
        h('p', { class: 'lead' }, 'For facilitators running think-aloud sessions. Participants should not need this page.')),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Trigger situations'),
        h('div', { class: 'check-row' },
          h('input', { type: 'checkbox', id: 'sim-taken', checked: !!(AS.state.sim && AS.state.sim.slotTaken), onchange: async (e) => { try { await AS.act('setSim', { slotTaken: e.target.checked }); } catch (err) { AS.fail(err); } } }),
          h('label', { for: 'sim-taken' }, h('strong', null, 'Next time is "just taken"'), h('span', { class: 'hint' }, 'The next time anyone taps Continue on a time, it fails and they see the recovery screen (S6-E). Applies to the whole clinic.'))),
        h('div', { class: 'check-row' },
          h('input', { type: 'checkbox', id: 'sim-offline', checked: !!AS.prefs.offline, onchange: (e) => { AS.setPref('offline', e.target.checked); AS.render(); } }),
          h('label', { for: 'sim-offline' }, h('strong', null, 'No internet on this device'), h('span', { class: 'hint' }, 'Shows the offline banner here. New appointments are saved and sent when you untick this.'))),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-secondary', type: 'button', onclick: run('sendReminders', {}, (r) => (r.sent ? `${r.sent} reminder SMS sent.` : 'No appointments in the next 48 hours need a reminder.')) }, I('msg'), 'Send SMS reminders now'),
          h('button', { class: 'btn btn-secondary', type: 'button', onclick: run('callIn', {}, (r) => (r && r.ticket ? `Ticket ${r.ticket} called to Room ${r.room}.` : 'Nobody is waiting.')) }, I('door'), 'Call the next patient'))),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Demo patients'),
        h('p', { class: 'hint' }, 'Sign out, then sign in as one of these on the patient tab. The code appears on screen.'),
        h('ul', { class: 'plain-list' }, AS.DEMO_PATIENTS.map((x) => h('li', null, h('strong', null, `${x.name}, ${AS.fmtPhone(x.phone)}`), h('span', { class: 'hint' }, ` ${x.note}`))))),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Test tasks (section 11.4)'),
        h('ol', { class: 'tasks' }, tasks.map(([name, scenario, success]) => h('li', null,
          h('strong', null, name), h('p', null, `"${scenario}"`), h('p', { class: 'hint' }, 'Success: ' + success))))),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Reset'),
        h('p', { class: 'hint' }, 'Clears every patient account, appointment and message, restores the demo accounts and refills today\'s queue. Do this between participants.'),
        h('button', { class: 'btn btn-danger', type: 'button', onclick: async () => {
          if (await AS.confirm({ title: 'Reset all demo data?', body: 'Everyone using the demo will see the fresh data. This cannot be undone.', ok: 'Reset', cancel: 'Keep data', danger: true })) {
            try { await AS.act('resetDemo'); AS.resetFlow(); AS.toast('Demo data reset.', { icon: 'check' }); } catch (e) { AS.fail(e); }
          }
        } }, I('trash'), 'Reset all demo data')));
  };
})();
