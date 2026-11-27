/* AfyaSlot — staff views: front-desk dashboard (S12), clinic settings and reports, waiting-room display. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const minsAgo = (ms) => Math.max(0, Math.round((Date.now() - ms) / 60000));
  const fmtT = (t) => AS.fmtTime(t, 'en');
  let query = '';
  let seen = null; // ids already in the waiting column, for the "new arrival" flash

  function staffHeader(title, extra) {
    const now = new Date();
    return h('header', { class: 'staff-head' },
      h('div', { class: 'staff-brand' }, h('img', { src: '/app/icon.svg', alt: '', width: 32, height: 32 }),
        h('div', null, h('h1', { class: 'staff-title' }, title), h('p', { class: 'staff-sub' }, AS.CLINIC.name))),
      h('p', { class: 'staff-clock' }, `${AS.fmtDate(AS.todayISO(), 'en')}, ${AS.fmtClock(now)}`),
      AS.isOffline() ? h('p', { class: 'staff-offline', role: 'status' }, I('wifiOff'), 'Offline: you can see the last saved data, but changes need a connection') : null,
      h('div', { class: 'staff-user' },
        h('span', { class: 'staff-avatar', 'aria-hidden': 'true' }, (AS.session.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()),
        h('span', null, h('strong', null, AS.session.name), h('span', { class: 'hint' }, AS.session.roleLabel)),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => AS.signOut() }, I('logout'), 'Sign out')),
      h('nav', { class: 'staff-nav', 'aria-label': 'Your services' },
        AS.session.services.map((sv) => h('a', {
          href: '#/' + sv.route, 'aria-current': AS.route === sv.route ? 'page' : null,
          // The TV display opens in its own tab and keeps this tab's sign-in.
          onclick: sv.route === 'display' ? (e) => { e.preventDefault(); AS.openTab('display'); } : null,
        }, I(sv.icon), sv.label, sv.route === 'display' ? AS.vh(' (opens in a new tab)') : null))),
      extra || null);
  }

  AS.staffHeader = staffHeader;

  const matches = (a) => {
    if (!query) return true;
    const q = query.toLowerCase().replace(/\s/g, '');
    return (a.personName || '').toLowerCase().replace(/\s/g, '').includes(q) ||
      (a.phone || '').includes(q) || (a.ref || '').toLowerCase().includes(q) || (a.ticket || '') === q;
  };

  function badges(a) {
    const out = [];
    if (a.urgent) out.push(h('span', { class: 'tag tag-urgent' }, I('alert'), 'Urgent'));
    out.push(h('span', { class: 'tag' }, a.kind === 'walkin' ? [I('walk'), 'Walk-in'] : [I('calendar'), 'Booked']));
    if (a.channel === 'ussd') out.push(h('span', { class: 'tag' }, I('keyboard'), 'USSD'));
    if (a.bookedBy === 'chp') out.push(h('span', { class: 'tag' }, I('users'), 'Booked by CHP'));
    if (a.bookedBy === 'reception' && a.kind === 'booked') out.push(h('span', { class: 'tag' }, I('monitor'), 'Assisted'));
    if (a.kind === 'booked' && (a.needsMove || AS.isAffected(a))) out.push(h('span', { class: 'tag tag-late' }, I('alert'), a.needsMove ? 'Asked to choose a new time' : 'Needs a new time: clinician unavailable'));
    if (a.lateBy) out.push(h('span', { class: 'tag tag-late' }, I('clock'), `Running ${a.lateBy} min late`));
    return h('div', { class: 'tags' }, out);
  }

  async function checkIn(a) {
    try { const x = await AS.act('checkIn', { id: a.id }); AS.toast(`Checked in ${x.personName}. Ticket ${x.ticket}.`, { icon: 'check' }); } catch (e) { AS.fail(e); }
  }
  async function callNext(id) {
    try {
      const x = await AS.act('callIn', id ? { id } : {});
      AS.toast(x && x.ticket ? `Ticket ${x.ticket} to Room ${x.room}.` : 'Nobody is waiting.');
    } catch (e) { AS.fail(e); }
  }

  function col(id, title, hint, list, card) {
    return h('section', { class: 'desk-col', 'aria-labelledby': id },
      h('div', { class: 'desk-col-head' },
        h('h2', { id }, title, h('span', { class: 'count' }, String(list.length))),
        h('p', { class: 'hint' }, hint)),
      list.length ? h('ol', { class: 'desk-list' }, list.map(card)) : h('p', { class: 'desk-empty' }, 'Nobody here.'));
  }

  S.desk = () => {
    AS.every(30000, AS.render);
    const arriving = AS.arriving().filter(matches);
    const waiting = AS.waiting();
    const withC = AS.withClinician().filter(matches);
    const prevSeen = seen;
    seen = new Set(waiting.map((a) => a.id));

    const search = h('input', {
      id: 'desk-search', class: 'input desk-search', type: 'search', value: query, 'data-fk': 'desk-search',
      placeholder: 'Name, phone, reference or ticket', autocomplete: 'off', 'aria-describedby': 'search-hint',
      oninput: (e) => { query = e.target.value; AS.render(); },
      onkeydown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = AS.arriving().filter(matches)[0];
          if (first) { checkIn(first); query = ''; AS.render(); }
          else AS.toast('No arriving patient matches. Press W to add a walk-in.');
        }
        if (e.key === 'Escape') { query = ''; AS.render(); }
      },
    });

    const arrivingCard = (a) => {
      const late = AS.when(a).getTime() < Date.now() - 30 * 60000;
      return h('li', { class: 'desk-card' },
        h('div', { class: 'desk-card-top' }, h('span', { class: 'desk-time' }, fmtT(a.time)), h('span', { class: 'desk-ref' }, a.ref)),
        h('p', { class: 'desk-name' }, a.personName),
        h('p', { class: 'desk-svc' }, svcName(a.serviceId)),
        badges(a),
        h('div', { class: 'desk-actions' },
          h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => checkIn(a), 'data-fk': 'ci-' + a.id }, I('check'), 'Check in'),
          late ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { try { await AS.act('noShow', { id: a.id }); AS.toast(`${a.personName} marked as missed.`); } catch (e) { AS.fail(e); } } }, 'Mark missed') : null));
    };
    const waitingCard = (a, i) => h('li', { class: 'desk-card' + (prevSeen && !prevSeen.has(a.id) ? ' flash' : '') + (matches(a) ? '' : ' is-dim') },
      h('div', { class: 'desk-card-top' },
        h('span', { class: 'desk-pos', 'aria-label': `Position ${i + 1}` }, String(i + 1)),
        h('span', { class: 'desk-ticket' }, I('ticket'), a.ticket)),
      h('p', { class: 'desk-name' }, a.personName),
      h('p', { class: 'desk-svc' }, `${svcName(a.serviceId)}${a.kind === 'booked' ? ', booked ' + fmtT(a.time) : ''}`),
      h('p', { class: 'desk-wait' }, I('hourglass'), `Waiting ${minsAgo(a.checkedInAt)} min`),
      badges(a),
      h('div', { class: 'desk-actions' },
        h('button', { class: 'btn btn-secondary btn-sm', type: 'button', 'data-fk': 'call-' + a.id, onclick: () => callNext(a.id) }, I('door'), 'Call in')));
    const withCard = (a) => h('li', { class: 'desk-card' },
      h('div', { class: 'desk-card-top' }, h('span', { class: 'desk-room' }, `Room ${a.room}`), h('span', { class: 'desk-ticket' }, I('ticket'), a.ticket)),
      h('p', { class: 'desk-name' }, a.personName),
      h('p', { class: 'desk-svc' }, svcName(a.serviceId)),
      h('p', { class: 'desk-wait' }, I('clock'), `In for ${minsAgo(a.calledAt)} min`),
      h('div', { class: 'desk-actions' },
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', 'data-fk': 'done-' + a.id, onclick: () => AS.act('complete', { id: a.id }).catch(AS.fail) }, I('check'), 'Finished')));

    return h('div', { class: 'staff' },
      staffHeader('Front desk'),
      h('div', { class: 'desk-tools' },
        h('div', { class: 'desk-search-wrap' },
          h('label', { class: 'vh', for: 'desk-search' }, 'Find a patient'),
          I('search'), search),
        h('button', { class: 'btn btn-primary', type: 'button', onclick: walkinDialog }, I('walk'), 'Add walk-in', h('kbd', null, 'W')),
        h('button', { class: 'btn btn-secondary', type: 'button', onclick: assistedDialog }, I('calplus'), 'Book for a patient', h('kbd', null, 'B')),
        h('button', { class: 'btn btn-secondary', type: 'button', onclick: () => callNext() }, I('door'), 'Call next', h('kbd', null, 'N'))),
      h('p', { class: 'hint desk-keys', id: 'search-hint' }, I('keyboard'),
        'Press / to search. Press Enter in search to check in the first match. The queue is fair: urgent patients first, then booked patients by their time and walk-ins by arrival.'),
      h('div', { class: 'desk-cols' },
        col('c-arr', 'Arriving soon', 'Booked for today, not here yet', arriving, arrivingCard),
        col('c-wait', 'Waiting', 'Checked in, in queue order', waiting, waitingCard),
        col('c-with', 'With clinician', `${AS.CLINIC.rooms} rooms`, withC, withCard)));
  };

  // keyboard shortcuts for the desk (heuristic 7: flexibility for expert users)
  document.addEventListener('keydown', (e) => {
    if (AS.route !== 'desk' || !AS.can('desk') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (typing) return;
    const k = e.key.toLowerCase();
    if (k === '/') { e.preventDefault(); document.getElementById('desk-search').focus(); }
    else if (k === 'w') { e.preventDefault(); walkinDialog(); }
    else if (k === 'b') { e.preventDefault(); assistedDialog(); }
    else if (k === 'n') { e.preventDefault(); callNext(); }
  });

  const svcOptions = (sel) => AS.services().map((s) => h('option', { value: s.id, selected: s.id === sel }, svcName(s.id)));
  function err(el, text) { el.className = 'field-msg' + (text ? ' err' : ''); el.replaceChildren(...(text ? [I('alert'), h('span', null, text)] : [])); }

  function walkinDialog() {
    const msg = h('p', { class: 'field-msg', id: 'wi-msg', 'aria-live': 'assertive' });
    const phoneMsg = h('p', { class: 'field-msg', id: 'wi-phone-msg', 'aria-live': 'polite' });
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        if (name.length < 2) { err(msg, 'Enter the patient\'s name.'); form.elements.name.focus(); return; }
        let phone = null;
        if (String(fd.get('phone')).trim()) {
          const r = AS.checkPhone(fd.get('phone'));
          if (!r.ok) { err(phoneMsg, r.err); form.elements.phone.focus(); return; }
          phone = r.phone;
        }
        let a;
        try { a = await AS.act('addWalkin', { name, phone, yob: fd.get('yob'), serviceId: fd.get('service'), urgent: fd.get('urgent') === 'on' }); } catch (ex) { err(msg, ex.message); return; }
        m.close();
        AS.toast(`${a.personName} added. Ticket ${a.ticket}, position ${AS.position(AS.appt(a.id) || a)}.`, { icon: 'check' });
      },
    },
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'wi-name' }, 'Name'), h('input', { id: 'wi-name', name: 'name', class: 'input', autocomplete: 'off', 'aria-describedby': 'wi-msg' }), msg),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'wi-phone' }, 'Phone (optional, for an SMS when it is their turn)'), h('input', { id: 'wi-phone', name: 'phone', class: 'input', type: 'tel', inputmode: 'tel', 'aria-describedby': 'wi-phone-msg' }), phoneMsg),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'wi-yob' }, 'Year of birth (optional)'), h('input', { id: 'wi-yob', name: 'yob', class: 'input', inputmode: 'numeric', maxlength: 4 }))),
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'wi-svc' }, 'Service'), h('select', { id: 'wi-svc', name: 'service', class: 'input' }, svcOptions('gop'))),
    h('div', { class: 'check-row' }, h('input', { type: 'checkbox', id: 'wi-urgent', name: 'urgent' }), h('label', { for: 'wi-urgent' }, h('strong', null, 'Urgent: see first'), h('span', { class: 'hint' }, 'Use only after triage. Urgent patients go to the top of the queue.'))),
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('plus'), 'Add to queue and check in'));
    const m = AS.modal('Add a walk-in patient', form);
  }

  /** Assisted booking for patients without a phone or who cannot read (FR-16, AR-06, ER-07). */
  AS.assistedDialog = assistedDialog;
  function assistedDialog() {
    const isChp = AS.session.role === 'chp';
    let svcId = 'gop';
    const dateSel = h('select', { id: 'ab-date', name: 'date', class: 'input' });
    const timeSel = h('select', { id: 'ab-time', name: 'time', class: 'input' });
    function fillDates() {
      const days = AS.daysFor(AS.service(svcId), 14).filter((d) => d.free > 0);
      dateSel.replaceChildren(...days.map((d) => h('option', { value: d.date }, `${AS.fmtDate(d.date, 'en')} (${d.free} free)`)));
      fillTimes();
    }
    function fillTimes() {
      const slots = dateSel.value ? AS.slotsFor(AS.service(svcId), dateSel.value).filter((s) => s.state === 'free') : [];
      timeSel.replaceChildren(...slots.map((s) => h('option', { value: s.time }, fmtT(s.time))));
    }
    dateSel.addEventListener('change', fillTimes);
    const msg = h('p', { class: 'field-msg', 'aria-live': 'assertive' });
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        if (name.length < 2) { err(msg, 'Enter the patient\'s name.'); return form.elements.name.focus(); }
        let phone = null;
        if (String(fd.get('phone')).trim()) {
          const r = AS.checkPhone(fd.get('phone'));
          if (!r.ok) { err(msg, r.err); return form.elements.phone.focus(); }
          phone = r.phone;
        }
        if (!fd.get('time')) { err(msg, 'Choose a day and time.'); return; }
        if (fd.get('consent') !== 'on') { err(msg, 'Ask the patient for consent and tick the box. We record who booked and that they agreed.'); return form.elements.consent.focus(); }
        try {
          const a = await AS.act('assistedBook', { phone, name, serviceId: svcId, date: fd.get('date'), time: fd.get('time'), consent: true, lang: fd.get('lang') });
          m.close();
          AS.toast(`Booked ${name} for ${AS.fmtWhen(a.date, a.time, 'en')} (ref ${a.ref}).${phone ? ' SMS sent.' : ' Write the reference on their card.'}`, { icon: 'check', duration: 7000 });
        } catch (ex) {
          if (ex.code === 'taken') { err(msg, 'That time was just taken. Choose another.'); fillTimes(); } else err(msg, ex.message);
        }
      },
    },
    msg,
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-name' }, 'Patient name'), h('input', { id: 'ab-name', name: 'name', class: 'input', autocomplete: 'off' })),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-phone' }, 'Phone for SMS (optional)'), h('input', { id: 'ab-phone', name: 'phone', class: 'input', type: 'tel', inputmode: 'tel' }))),
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-svc' }, 'Service'),
      h('select', { id: 'ab-svc', class: 'input', onchange: (e) => { svcId = e.target.value; fillDates(); } }, svcOptions(svcId))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-date' }, 'Day'), dateSel),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-time' }, 'Time'), timeSel)),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('p', { class: 'label' }, 'Booked by'),
        h('p', { class: 'input input-static' }, `${AS.session.name}, ${isChp ? 'Community Health Promoter' : AS.session.roleLabel}`)),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-lang' }, 'SMS language'),
        h('select', { id: 'ab-lang', name: 'lang', class: 'input' }, h('option', { value: 'en' }, 'English'), h('option', { value: 'sw' }, 'Kiswahili')))),
    h('div', { class: 'check-row' }, h('input', { type: 'checkbox', id: 'ab-consent', name: 'consent' }),
      h('label', { for: 'ab-consent' }, h('strong', null, 'The patient agreed to this appointment'), h('span', { class: 'hint' }, 'and to the clinic keeping it to plan their care (ER-01, ER-07).'))),
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('check'), 'Book appointment'));
    const m = AS.modal('Book for a patient', form, { wide: true });
    fillDates();
  }

  /* ---------- clinic settings and anonymised reports (FR-10, DR-04) ---------- */
  S.admin = () => {
    const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const forms = AS.services().map((svc) => {
      const times = AS.slotTimes(svc);
      const total = times.length * svc.capacity;
      const reserved = Math.ceil((total * svc.reserve) / 100);
      const form = h('form', {
        class: 'svc-admin', novalidate: true,
        onsubmit: async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const days = DAY.map((_, i) => i).filter((i) => fd.get('d' + i) === 'on');
          const cap = Number(fd.get('capacity'));
          const res = Number(fd.get('reserve'));
          if (!days.length) return AS.toast('Choose at least one day.', { tone: 'error' });
          if (!(cap >= 1 && cap <= 20)) return AS.toast('Places per time must be between 1 and 20.', { tone: 'error' });
          if (!(res >= 10 && res <= 80)) return AS.toast('Keep between 10% and 80% for walk-ins, so people without phones are never shut out (ER-03).', { tone: 'error' });
          try { await AS.act('updateService', { id: svc.id, days, slotMin: Number(fd.get('slotMin')), capacity: cap, reserve: res }); } catch (ex) { AS.fail(ex); return; }
          AS.toast(`${svcName(svc.id)} saved.`, { icon: 'check' });
          AS.render();
        },
      },
      h('h3', { class: 'h3' }, svcName(svc.id)),
      h('fieldset', { class: 'days-field' }, h('legend', { class: 'label' }, 'Days it runs'),
        h('div', { class: 'day-checks' }, DAY.map((d, i) => h('label', { class: 'day-check' }, h('input', { type: 'checkbox', name: 'd' + i, checked: svc.days.includes(i) }), d)))),
      h('div', { class: 'grid-3' },
        h('div', { class: 'field' }, h('label', { class: 'label', for: `sl-${svc.id}` }, 'Minutes per slot'),
          h('select', { id: `sl-${svc.id}`, name: 'slotMin', class: 'input' }, [10, 15, 20, 30].map((n) => h('option', { value: n, selected: n === svc.slotMin }, `${n} min`)))),
        h('div', { class: 'field' }, h('label', { class: 'label', for: `cp-${svc.id}` }, 'Places per slot'),
          h('input', { id: `cp-${svc.id}`, name: 'capacity', class: 'input', type: 'number', min: 1, max: 20, value: svc.capacity })),
        h('div', { class: 'field' }, h('label', { class: 'label', for: `rs-${svc.id}` }, 'Kept for walk-ins (%)'),
          h('input', { id: `rs-${svc.id}`, name: 'reserve', class: 'input', type: 'number', min: 10, max: 80, value: svc.reserve }))),
      h('p', { class: 'hint' }, `Hours 8:00 a.m. to 1:00 p.m. and 2:00 p.m. to 5:00 p.m. Each day: ${times.length} slots, ${total} places, ${reserved} kept for walk-ins.`),
      h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Save ' + svcName(svc.id)));
      return form;
    });

    const rows = AS.report();
    return h('div', { class: 'staff' },
      staffHeader('Settings and reports'),
      h('div', { class: 'admin-grid' },
        h('section', { class: 'card stack', 'aria-labelledby': 'svc-h' },
          h('h2', { class: 'h2', id: 'svc-h' }, 'Services, days and slots'),
          forms,
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => {
            if (await AS.confirm({ title: 'Restore the default services?', ok: 'Restore', cancel: 'Keep changes' })) { try { await AS.act('restoreServices'); AS.render(); } catch (e) { AS.fail(e); } }
          } }, I('refresh'), 'Restore defaults')),
        h('section', { class: 'card stack', 'aria-labelledby': 'rep-h' },
          h('h2', { class: 'h2', id: 'rep-h' }, 'Reports'),
          h('p', { class: 'hint' }, 'Counts only, no names (DR-04). Includes today\'s simulated queue.'),
          h('div', { class: 'table-wrap' },
            h('table', { class: 'table' },
              h('thead', null, h('tr', null, ['Service', 'Booked', 'Walk-ins', 'Cancelled', 'Missed', 'Average wait'].map((c) => h('th', { scope: 'col' }, c)))),
              h('tbody', null, rows.map((r) => h('tr', null,
                h('th', { scope: 'row' }, svcName(r.service.id)),
                h('td', null, String(r.booked)), h('td', null, String(r.walkins)), h('td', null, String(r.cancelled)), h('td', null, String(r.noShows)),
                h('td', null, r.avgWait == null ? 'No data yet' : `${r.avgWait} min`)))))),
          h('h3', { class: 'h3' }, 'Call-back requests'),
          AS.state.callbacks.length
            ? h('ul', { class: 'plain-list' }, AS.state.callbacks.slice().reverse().map((c) => h('li', null,
              h('strong', null, `${c.name || 'No name'}, ${AS.fmtPhone(c.phone)}`), h('span', { class: 'hint' }, ` ${AS.t(c.topic, null, 'en')}, ${AS.t(c.when, null, 'en').toLowerCase()}, requested ${AS.fmtClock(new Date(c.at))}`))))
            : h('p', { class: 'hint' }, 'No requests yet.'))),
      h('div', { class: 'admin-grid' },
        h('section', { class: 'card stack', 'aria-labelledby': 'acc-h' },
          h('h2', { class: 'h2', id: 'acc-h' }, 'Staff accounts and what they can use'),
          h('p', { class: 'hint' }, 'Every page and every change is checked on the server against the role below. Patients sign in with their phone number instead.'),
          h('div', { class: 'table-wrap' },
            h('table', { class: 'table' },
              h('thead', null, h('tr', null, ['Name', 'Email', 'Role'].map((c) => h('th', { scope: 'col' }, c)))),
              h('tbody', null, (AS.state.accounts || []).map((a) => h('tr', null,
                h('th', { scope: 'row' }, a.name), h('td', null, a.email),
                h('td', null, ROLE_LABELS[a.role] || a.role, a.clinicianId ? ` (Room ${(AS.clinician(a.clinicianId) || {}).room})` : '')))))),
          h('ul', { class: 'plain-list role-key' }, Object.keys(ROLE_ACCESS).map((r) => h('li', null, h('strong', null, ROLE_LABELS[r]), h('span', { class: 'hint' }, ` ${ROLE_ACCESS[r]}`))))),
        h('section', { class: 'card stack', 'aria-labelledby': 'msg-h' },
          h('h2', { class: 'h2', id: 'msg-h' }, 'Messages from the website'),
          (AS.state.messages || []).length
            ? h('ul', { class: 'plain-list msgs' }, AS.state.messages.slice().reverse().map((m) => h('li', null,
              h('p', null, h('strong', null, m.name), ' ', h('a', { href: 'mailto:' + m.email }, m.email), h('span', { class: 'hint' }, `, ${AS.fmtDate(new Date(m.at).toISOString().slice(0, 10), 'en')} ${AS.fmtClock(new Date(m.at))}`)),
              h('p', { class: 'msg-body' }, m.message))))
            : h('p', { class: 'hint' }, 'No messages yet. They arrive from the contact form on the home page.'))));
  };

  const ROLE_LABELS = { patient: 'Patient', receptionist: 'Receptionist', clinician: 'Clinician', chp: 'Community Health Promoter', admin: 'Clinic administrator' };
  const ROLE_ACCESS = {
    patient: 'books for themselves and family, follows the queue, SMS inbox and USSD.',
    receptionist: 'front desk, walk-ins, assisted booking, waiting-room display.',
    clinician: 'their own schedule, next patient, blocked time.',
    chp: 'books for community members with consent, sees only their own bookings.',
    admin: 'everything above, plus settings, reports, accounts and testing tools.',
  };

  /* ---------- waiting-room TV display: ticket numbers only, never names (9.7) ---------- */
  S.display = () => {
    AS.every(10000, AS.render);
    const withC = AS.withClinician();
    const next = AS.waiting().slice(0, 6);
    return h('div', { class: 'tv' },
      h('header', { class: 'tv-head' },
        h('span', { class: 'tv-brand' }, h('img', { src: '/app/icon.svg', alt: '', width: 40, height: 40 }), AS.CLINIC.name),
        h('span', { class: 'tv-clock' }, AS.fmtClock(new Date()))),
      h('main', { class: 'tv-main' },
        h('section', { class: 'tv-now', 'aria-labelledby': 'tv-now-h' },
          h('h1', { id: 'tv-now-h' }, 'Now being seen', h('span', { lang: 'sw' }, 'Wanaohudumiwa sasa')),
          withC.length ? h('ul', { class: 'tv-tiles' }, withC.map((a) => h('li', { class: 'tv-tile' },
            h('span', { class: 'tv-ticket' }, a.ticket), h('span', { class: 'tv-room' }, I('door'), `Room ${a.room}`, h('span', { lang: 'sw' }, ` / Chumba ${a.room}`)))))
            : h('p', { class: 'tv-empty' }, 'Rooms are free.')),
        h('section', { class: 'tv-next', 'aria-labelledby': 'tv-next-h' },
          h('h2', { id: 'tv-next-h' }, 'Next', h('span', { lang: 'sw' }, 'Wanaofuata')),
          next.length ? h('ol', { class: 'tv-queue' }, next.map((a) => h('li', null, a.ticket))) : h('p', { class: 'tv-empty' }, 'Nobody waiting.'))),
      h('footer', { class: 'tv-foot' },
        h('p', null, 'Listen and look for your ticket number. Names are never shown on this screen.'),
        h('p', { lang: 'sw' }, 'Sikiliza na uangalie nambari ya tiketi yako. Majina hayaonyeshwi kwenye skrini hii.'),
        h('p', { class: 'tv-em' }, I('alert'), 'Emergency? Tell the front desk now. / Dharura? Mwambie mhudumu wa mapokezi sasa.')));
  };
})();
