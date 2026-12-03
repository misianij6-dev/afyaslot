/* AfyaSlot — staff views: the day's appointments (S12), booking and rescheduling for a patient, clinic settings. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
    const fmtT = (t) => AS.fmtTime(t, 'en');
  let query = '';

  /** Page title, clinic and clock. Navigation, the user and sign-out live in the sidebar (frame.js). */
  function staffHeader(title, extra) {
    const now = new Date();
    return h('div', { class: 'staff-top' },
      AS.isOffline() ? h('p', { class: 'staff-offline', role: 'status' }, I('wifiOff'), 'Offline: you can see the last saved data, but changes need a connection') : null,
      h('div', { class: 'staff-page-head' },
        h('div', null, h('h1', { class: 'staff-title' }, title), h('p', { class: 'staff-sub' }, AS.CLINIC.name)),
        h('p', { class: 'staff-clock' }, `${AS.fmtDate(AS.todayISO(), 'en')}, ${AS.fmtClock(now)}`)),
      extra || null);
  }

  AS.staffHeader = staffHeader;

  const LABEL = { booked: 'Booked', completed: 'Attended', 'no-show': 'Missed', cancelled: 'Cancelled', pending: 'Not synced' };
  AS.staffStatus = (a) => LABEL[a.status] || a.status;
  const FILTERS = [
    ['all', 'All', (a) => a.status !== 'cancelled'],
    ['booked', 'Still to come', (a) => a.status === 'booked'],
    ['completed', 'Attended', (a) => a.status === 'completed'],
    ['no-show', 'Missed', (a) => a.status === 'no-show'],
    ['cancelled', 'Cancelled', (a) => a.status === 'cancelled'],
  ];
  let day = null;
  let filter = 'all';
  let svcFilter = 'all';
  const busy = new Set();

  const matches = (a) => {
    if (!query) return true;
    const q = query.toLowerCase().replace(/\s/g, '');
    return (a.personName || '').toLowerCase().replace(/\s/g, '').includes(q) ||
      (a.phone || '').includes(q) || (a.ref || '').toLowerCase().includes(q);
  };

  /** How the appointment was made, in a few words. */
  function how(a) {
    if (a.channel === 'ussd') return ['phone', 'USSD'];
    if (a.bookedBy === 'chp') return ['users', 'Community health promoter'];
    if (a.bookedBy === 'reception') return ['monitor', 'Front desk'];
    return ['globe', 'Online'];
  }
  AS.howBooked = how;

  function deskDays() {
    const out = [];
    for (let i = 0; out.length < 7 && i < 10; i++) {
      const d = AS.addDays(AS.todayISO(), i);
      if (AS.fromISO(d).getDay() !== 0) out.push(d); // closed on Sundays
    }
    return out;
  }

  async function run(a, name, done) {
    busy.add(a.id); AS.render();
    try { await AS.act(name, { id: a.id }); done(); } catch (e) { AS.fail(e); }
    busy.delete(a.id); AS.render();
  }
  AS.markAttended = (a) => run(a, 'complete', () => AS.toast(`${a.personName} marked attended.`, { icon: 'check' }));
  AS.markMissed = (a) => run(a, 'noShow', () => AS.toast(`${a.personName} marked missed.`, {
    duration: 8000, action: { label: 'They came', fn: async () => { try { await AS.act('complete', { id: a.id }); AS.toast(`${a.personName} marked attended.`, { icon: 'check' }); } catch (e) { AS.fail(e); } } },
  }));
  AS.staffCancel = async (a) => {
    const ok = await AS.confirm({
      title: `Cancel ${a.personName}'s appointment on ${AS.fmtWhen(a.date, a.time, 'en')}?`,
      body: 'The time becomes free for someone else. You can undo this straight away.',
      ok: 'Cancel appointment', cancel: 'Keep it', danger: true,
    });
    if (!ok) return;
    run(a, 'cancel', () => AS.toast(`${a.personName}'s appointment is cancelled.`, {
      duration: 10000, countdown: true,
      action: { label: 'Undo', fn: async () => { try { await AS.act('undoCancel', { id: a.id }); AS.toast('Restored.', { icon: 'check' }); } catch (e) { AS.fail(e); } } },
    }));
  };

  /** The buttons a staff member gets for one appointment. */
  AS.staffActions = function (a, opts) {
    const working = busy.has(a.id);
    const today = AS.todayISO();
    const out = [];
    const btn = (cls, icon, label, fn, aria) => h('button', { class: 'btn btn-sm ' + cls, type: 'button', disabled: working, 'aria-label': aria ? `${label}: ${a.personName}` : null, onclick: fn },
      working && icon === 'check' ? h('span', { class: 'spinner', 'aria-hidden': 'true' }) : I(icon), label);
    if (a.status === 'booked' && a.date <= today) {
      out.push(btn('btn-secondary', 'check', 'Attended', () => AS.markAttended(a), true));
      if (AS.when(a).getTime() < Date.now()) out.push(btn('btn-ghost', 'x', 'Missed', () => AS.markMissed(a), true));
    } else if (a.status === 'no-show') {
      out.push(btn('btn-ghost', 'check', 'They came', () => AS.markAttended(a), true));
    }
    if (a.status === 'booked' && a.date >= today && !(opts && opts.noChange)) {
      out.push(btn('btn-ghost', 'calendar', 'Reschedule', () => AS.rescheduleDialog(a), true));
      out.push(btn('btn-ghost btn-danger-text', 'x', 'Cancel', () => AS.staffCancel(a), true));
    }
    return out.length ? out : h('span', { class: 'hint' }, a.status === 'cancelled' ? 'Cancelled' : 'Closed');
  };

  function row(a) {
    const [hi, hl] = how(a);
    const moveTag = a.status === 'booked' && (a.needsMove || AS.isAffected(a))
      ? h('span', { class: 'tag tag-late' }, I('alert'), a.needsMove ? 'Asked to choose a new time' : 'Needs a new time') : null;
    return h('tr', null,
      h('td', { class: 'ph-c-when' }, h('span', { class: 'ph-when' }, fmtT(a.time))),
      h('th', { scope: 'row', class: 'ph-c-name' }, h('span', { class: 'ph-name' }, a.personName),
        a.phone ? h('span', { class: 'ph-sub' }, AS.fmtPhone(a.phone)) : h('span', { class: 'ph-sub' }, 'No phone'), moveTag),
      h('td', { class: 'ph-c-svc' }, svcName(a.serviceId), h('span', { class: 'ph-sub' }, I(hi), ' ', hl)),
      h('td', { class: 'ph-c-ref' }, h('span', { class: 'ref' }, a.ref)),
      h('td', { class: 'ph-c-status' }, h('span', { class: 'pill pill-' + a.status }, AS.staffStatus(a))),
      h('td', { class: 'ph-actions' }, AS.staffActions(a)));
  }

  S.desk = () => {
    AS.every(30000, AS.render);
    const days = deskDays();
    if (!day || !days.includes(day)) day = days[0];
    const today = AS.todayISO();
    const all = AS.apptsOn(day).filter((a) => a.personName && (svcFilter === 'all' || a.serviceId === svcFilter));
    const counts = Object.fromEntries(FILTERS.map(([k, , f]) => [k, all.filter(f).length]));
    const test = FILTERS.find(([k]) => k === filter)[2];
    const list = all.filter(test).filter(matches);
    const open = day === today ? all.filter((a) => a.status === 'booked' && AS.when(a).getTime() < Date.now() - 30 * 60000).length : 0;

    const strip = h('div', { class: 'clin-days', role: 'group', 'aria-label': 'Day' }, days.map((d) => {
      const n = AS.apptsOn(d).filter((a) => a.personName && a.status !== 'cancelled').length;
      return h('button', {
        type: 'button', class: 'day', 'aria-pressed': String(d === day), 'data-fk': 'dday-' + d,
        onclick: () => { day = d; AS.render(); },
      },
      h('span', { class: 'day-name' }, d === today ? 'Today' : AS.dayShort(AS.fromISO(d).getDay(), 'en')),
      h('span', { class: 'day-num' }, AS.fmtDate(d, 'en').split(' ').slice(1).join(' ')),
      h('span', { class: 'day-free' }, `${n} booked`));
    }));

    const search = h('input', {
      id: 'desk-search', class: 'input', type: 'search', value: query, 'data-fk': 'desk-search',
      placeholder: 'Name, phone or reference', autocomplete: 'off',
      oninput: (e) => { query = e.target.value; AS.render(); },
      onkeydown: (e) => { if (e.key === 'Escape') { query = ''; AS.render(); } },
    });
    const svcSel = h('select', { id: 'desk-svc', class: 'input', 'data-fk': 'desk-svc', onchange: (e) => { svcFilter = e.target.value; AS.render(); } },
      h('option', { value: 'all', selected: svcFilter === 'all' }, 'All services'),
      AS.services().map((sv) => h('option', { value: sv.id, selected: svcFilter === sv.id }, svcName(sv.id))));

    const empty = query ? 'No appointments match.' : filter === 'all' ? `Nothing booked ${day === today ? 'today' : 'on ' + AS.fmtDate(day, 'en')} yet.` : 'None.';

    return h('div', { class: 'staff' },
      staffHeader('Appointments'),
      h('div', { class: 'desk-tools' },
        strip,
        h('button', { class: 'btn btn-primary desk-book', type: 'button', onclick: assistedDialog }, I('calplus'), 'Book for a patient', h('kbd', null, 'B'))),
      open ? h('p', { class: 'notice notice-warn desk-open', role: 'status' }, I('alert'),
        h('span', null, `${open} ${open === 1 ? 'appointment' : 'appointments'} from earlier today ${open === 1 ? 'is' : 'are'} still open. Mark each one attended or missed.`)) : null,
      h('div', { class: 'card ph-card' },
        h('div', { class: 'segmented ph-filter', role: 'group', 'aria-label': 'Show' }, FILTERS.map(([k, l]) => h('button', {
          type: 'button', 'aria-pressed': String(filter === k), 'data-fk': 'df-' + k, onclick: () => { filter = k; AS.render(); },
        }, l, h('span', { class: 'ph-count' }, String(counts[k]))))),
        h('div', { class: 'ph-tools' },
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'desk-search' }, 'Find a patient'), search),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'desk-svc' }, 'Service'), svcSel)),
        list.length
          ? h('div', { class: 'table-wrap' }, h('table', { class: 'table ph-table' },
            h('caption', { class: 'vh' }, `Appointments ${day === today ? 'today' : 'on ' + AS.fmtDate(day, 'en')}`),
            h('thead', null, h('tr', null, ['Time', 'Patient', 'Service', 'Reference', 'Status', 'Actions'].map((x) => h('th', { scope: 'col' }, x)))),
            h('tbody', null, list.map(row))))
          : h('div', { class: 'empty' }, I('calendar'), h('p', null, empty))),
      h('p', { class: 'hint desk-keys' }, I('keyboard'), 'Shortcuts: / to search, B to book for a patient. Earlier days are under Past appointments.'));
  };

  // keyboard shortcuts for the desk (heuristic 7: flexibility for expert users)
  document.addEventListener('keydown', (e) => {
    if (AS.route !== 'desk' || !AS.can('desk') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (typing) return;
    const k = e.key.toLowerCase();
    if (k === '/') { e.preventDefault(); document.getElementById('desk-search').focus(); }
    else if (k === 'b') { e.preventDefault(); assistedDialog(); }
  });

  const svcOptions = (sel) => AS.services().map((s) => h('option', { value: s.id, selected: s.id === sel }, svcName(s.id)));
  function err(el, text) { el.className = 'field-msg' + (text ? ' err' : ''); el.replaceChildren(...(text ? [I('alert'), h('span', null, text)] : [])); }

  /** Assisted booking for patients without a phone or who cannot read (FR-16, AR-06, ER-07). */
  AS.assistedDialog = assistedDialog;
  function assistedDialog() {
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
          AS.toast(`Booked ${name} for ${AS.fmtWhen(a.date, a.time, 'en')} (ref ${a.ref}). Give the patient this reference.`, { icon: 'check', duration: 7000 });
        } catch (ex) {
          if (ex.code === 'taken') { err(msg, 'That time was just taken. Choose another.'); fillTimes(); } else err(msg, ex.message);
        }
      },
    },
    msg,
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-name' }, 'Patient name'), h('input', { id: 'ab-name', name: 'name', class: 'input', autocomplete: 'off' })),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-phone' }, 'Phone number (optional)'), h('input', { id: 'ab-phone', name: 'phone', class: 'input', type: 'tel', inputmode: 'tel' }))),
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-svc' }, 'Service'),
      h('select', { id: 'ab-svc', class: 'input', onchange: (e) => { svcId = e.target.value; fillDates(); } }, svcOptions(svcId))),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-date' }, 'Day'), dateSel),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-time' }, 'Time'), timeSel)),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('p', { class: 'label' }, 'Booked by'),
        h('p', { class: 'input input-static' }, `${AS.session.name}, ${AS.session.roleLabel}`))),
    h('div', { class: 'check-row' }, h('input', { type: 'checkbox', id: 'ab-consent', name: 'consent' }),
      h('label', { for: 'ab-consent' }, h('strong', null, 'The patient agreed to this appointment'), h('span', { class: 'hint' }, 'and to the clinic keeping it to plan their care (ER-01, ER-07).'))),
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('check'), 'Book appointment'));
    const m = AS.modal('Book for a patient', form, { wide: true });
    fillDates();
  }

  /** Move a patient's appointment to another free time (the patient asked at the desk or by phone). */
  AS.rescheduleDialog = function (a) {
    const svc = AS.service(a.serviceId);
    const dateSel = h('select', { id: 'rs-date', name: 'date', class: 'input' });
    const timeSel = h('select', { id: 'rs-time', name: 'time', class: 'input' });
    const fillTimes = () => {
      const slots = dateSel.value ? AS.slotsFor(svc, dateSel.value, a.id).filter((x) => x.state === 'free') : [];
      timeSel.replaceChildren(...slots.map((x) => h('option', { value: x.time }, fmtT(x.time))));
    };
    const days = AS.daysFor(svc, 14, a.id).filter((d) => d.free > 0);
    dateSel.replaceChildren(...days.map((d) => h('option', { value: d.date, selected: d.date === a.date }, `${AS.fmtDate(d.date, 'en')} (${d.free} free)`)));
    dateSel.addEventListener('change', fillTimes);
    fillTimes();
    const msg = h('p', { class: 'field-msg', 'aria-live': 'assertive' });
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        if (!timeSel.value) { err(msg, 'Choose a day and time.'); return; }
        try {
          const x = await AS.act('reschedule', { id: a.id, date: dateSel.value, time: timeSel.value });
          m.close();
          AS.toast(`${a.personName} moved to ${AS.fmtWhen(x.date, x.time, 'en')}. The reference stays ${x.ref}.`, { icon: 'check', duration: 7000 });
        } catch (ex) {
          if (ex.code === 'taken') { err(msg, 'That time was just taken. Choose another.'); fillTimes(); } else err(msg, ex.message);
        }
      },
    },
    h('p', null, h('strong', null, a.personName), `, ${svcName(a.serviceId)}. Now ${AS.fmtWhen(a.date, a.time, 'en')}, ref ${a.ref}.`),
    msg,
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'rs-date' }, 'New day'), dateSel),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'rs-time' }, 'New time'), timeSel)),
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('calendar'), 'Move appointment'));
    const m = AS.modal('Reschedule', form);
  };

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
          if (!(res >= 10 && res <= 80)) return AS.toast('Keep between 10% and 80% of places free for people who come without booking, so people without phones are never shut out (ER-03).', { tone: 'error' });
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
        h('div', { class: 'field' }, h('label', { class: 'label', for: `rs-${svc.id}` }, 'Kept free (%)'),
          h('input', { id: `rs-${svc.id}`, name: 'reserve', class: 'input', type: 'number', min: 10, max: 80, value: svc.reserve }))),
      h('p', { class: 'hint' }, `Hours 8:00 a.m. to 1:00 p.m. and 2:00 p.m. to 5:00 p.m. Each day: ${times.length} slots, ${total} places, ${reserved} kept free for people who come without booking.`),
      h('button', { class: 'btn btn-secondary btn-sm', type: 'submit' }, 'Save ' + svcName(svc.id)));
      return form;
    });

    return h('div', { class: 'staff' },
      staffHeader('Settings'),
      h('div', { class: 'admin-grid' },
        h('section', { class: 'card stack', 'aria-labelledby': 'svc-h' },
          h('h2', { class: 'h2', id: 'svc-h' }, 'Services, days and slots'),
          forms,
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => {
            if (await AS.confirm({ title: 'Restore the default services?', ok: 'Restore', cancel: 'Keep changes' })) { try { await AS.act('restoreServices'); AS.render(); } catch (e) { AS.fail(e); } }
          } }, I('refresh'), 'Restore defaults')),
        h('section', { class: 'card stack', 'aria-labelledby': 'cb-h' },
          h('h2', { class: 'h2', id: 'cb-h' }, 'Call-back requests'),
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
                h('td', null, ROLE_LABELS[a.role] || a.role)))))),
          h('ul', { class: 'plain-list role-key' }, Object.keys(ROLE_ACCESS).map((r) => h('li', null, h('strong', null, ROLE_LABELS[r]), h('span', { class: 'hint' }, ` ${ROLE_ACCESS[r]}`))))),
        h('section', { class: 'card stack', 'aria-labelledby': 'msg-h' },
          h('h2', { class: 'h2', id: 'msg-h' }, 'Messages from the website'),
          (AS.state.messages || []).length
            ? h('ul', { class: 'plain-list msgs' }, AS.state.messages.slice().reverse().map((m) => h('li', null,
              h('p', null, h('strong', null, m.name), ' ', h('a', { href: 'mailto:' + m.email }, m.email), h('span', { class: 'hint' }, `, ${AS.fmtDate(new Date(m.at).toISOString().slice(0, 10), 'en')} ${AS.fmtClock(new Date(m.at))}`)),
              h('p', { class: 'msg-body' }, m.message))))
            : h('p', { class: 'hint' }, 'No messages yet. They arrive from the contact form on the home page.'))));
  };

  const ROLE_LABELS = { patient: 'Patient', receptionist: 'Receptionist', clinician: 'Clinician', admin: 'Clinic administrator' };
  const ROLE_ACCESS = {
    patient: 'books, reschedules and cancels for themselves and family, on a smartphone or computer (or by USSD).',
    receptionist: "the day's appointments, booking and rescheduling for patients, marking attended or missed, past appointments.",
    clinician: 'their own appointments by day, blocked time, marking attended or missed.',
    admin: 'everything above, plus settings, accounts and testing tools.',
  };

})();
