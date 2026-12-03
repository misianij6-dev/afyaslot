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
    if (a.bookedBy === 'reception') return ['monitor', 'Front desk'];
    return ['globe', 'Online'];
  }
  AS.howBooked = how;

  /** Monday to Saturday of the week `offset` weeks from this one (the clinic is closed on Sundays). */
  let week = 0;
  function deskDays() {
    const today = AS.todayISO();
    const monday = AS.addDays(today, -((AS.fromISO(today).getDay() + 6) % 7) + week * 7);
    return [0, 1, 2, 3, 4, 5].map((i) => AS.addDays(monday, i));
  }
  /** Booked and still-free places across every service that runs that day. */
  function dayLoad(d) {
    let bookable = 0, used = 0;
    AS.services().filter((svc) => AS.runsOn(svc, d)).forEach((svc) => { const c = AS.dayCapacity(svc, d); bookable += c.bookable; used += Math.min(c.used, c.bookable); });
    const booked = AS.apptsOn(d).filter((a) => a.personName && a.status !== 'cancelled').length;
    return { booked, free: Math.max(0, bookable - used), pct: bookable ? Math.min(100, Math.round((used / bookable) * 100)) : 0, open: bookable > 0 };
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
    const today = AS.todayISO();
    const days = deskDays();
    if (!day || !days.includes(day)) day = days.includes(today) ? today : days.find((d) => d >= today) || days[0];
    const all = AS.apptsOn(day).filter((a) => a.personName && (svcFilter === 'all' || a.serviceId === svcFilter));
    const counts = Object.fromEntries(FILTERS.map(([k, , f]) => [k, all.filter(f).length]));
    const test = FILTERS.find(([k]) => k === filter)[2];
    const list = all.filter(test).filter(matches);
    const open = day === today ? all.filter((a) => a.status === 'booked' && AS.when(a).getTime() < Date.now() - 30 * 60000).length : 0;

    const fmtShort = (d) => AS.fmtDate(d, 'en').split(' ').slice(1).join(' ');
    const strip = h('div', { class: 'dw-days', role: 'group', 'aria-label': 'Day' }, days.map((d) => {
      const L = dayLoad(d);
      const past = d < today;
      return h('button', {
        type: 'button', class: 'dw-day' + (past ? ' is-past' : '') + (d === today ? ' is-today' : ''), 'aria-pressed': String(d === day), 'data-fk': 'dday-' + d,
        'aria-label': `${AS.fmtDate(d, 'en')}${d === today ? ', today' : ''}: ${L.booked} booked${L.open && !past ? `, ${L.free} places free` : ''}`,
        onclick: () => { day = d; AS.render(); },
      },
      h('span', { class: 'dw-dow' }, AS.dayShort(AS.fromISO(d).getDay(), 'en'), d === today ? h('span', { class: 'dw-today' }, 'Today') : null),
      h('span', { class: 'dw-date' }, fmtShort(d)),
      h('span', { class: 'dw-meter', 'aria-hidden': 'true' }, h('span', { style: `width:${L.pct}%` })),
      h('span', { class: 'dw-count' }, h('b', null, String(L.booked)), ' booked', L.open && !past ? h('span', { class: 'dw-free' }, ` · ${L.free} free`) : null));
    }));
    const weekNav = h('div', { class: 'dw-nav' },
      h('button', { class: 'icon-btn', type: 'button', disabled: week <= 0, 'aria-label': 'Previous week', 'data-fk': 'wk-prev', onclick: () => { week--; day = null; AS.render(); } }, I('back')),
      h('p', { class: 'dw-range' }, week === 0 ? 'This week' : week === 1 ? 'Next week' : `In ${week} weeks`, h('span', null, `${fmtShort(days[0])} – ${fmtShort(days[5])}`)),
      h('button', { class: 'icon-btn', type: 'button', disabled: week >= 4, 'aria-label': 'Next week', 'data-fk': 'wk-next', onclick: () => { week++; day = null; AS.render(); } }, I('next')),
      week ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { week = 0; day = today; AS.render(); } }, 'Today') : null);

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
      h('section', { class: 'card desk-week', 'aria-label': 'Choose a day' },
        h('div', { class: 'dw-top' }, weekNav,
          h('button', { class: 'btn btn-primary desk-book', type: 'button', onclick: assistedDialog }, I('calplus'), 'Book for a patient', h('kbd', null, 'B'))),
        strip,
        open ? h('div', { class: 'desk-open', role: 'status' }, I('alert'),
          h('span', null, `${open} ${open === 1 ? 'appointment' : 'appointments'} from earlier today ${open === 1 ? 'is' : 'are'} still open. Mark each one attended or missed.`),
          filter !== 'booked' ? h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { filter = 'booked'; AS.render(); } }, 'Show them') : null) : null),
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
    const picker = AS.slotPicker({ svc: AS.service(svcId), lang: 'en', onChange: () => err(msg, '') });
    const msg = h('p', { class: 'field-msg', 'aria-live': 'assertive' });
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        if (name.length < 2) { err(msg, "Enter the patient's name."); return form.elements.name.focus(); }
        let phone = null;
        if (String(fd.get('phone')).trim()) {
          const r = AS.checkPhone(fd.get('phone'));
          if (!r.ok) { err(msg, r.err); return form.elements.phone.focus(); }
          phone = r.phone;
        }
        const { date, time } = picker.get();
        if (!date || !time) { err(msg, 'Choose a day and a time.'); return; }
        if (fd.get('consent') !== 'on') { err(msg, 'Ask the patient for consent and tick the box. We record who booked and that they agreed.'); return form.elements.consent.focus(); }
        try {
          const a = await AS.act('assistedBook', { phone, name, serviceId: svcId, date, time, consent: true, lang: fd.get('lang') });
          m.close();
          AS.toast(`Booked ${name} for ${AS.fmtWhen(a.date, a.time, 'en')} (ref ${a.ref}). Give the patient this reference.`, { icon: 'check', duration: 7000 });
        } catch (ex) {
          if (ex.code === 'taken') { err(msg, 'That time was just taken. Choose another.'); picker.refresh(); } else err(msg, ex.message);
        }
      },
    },
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-name' }, 'Patient name'), h('input', { id: 'ab-name', name: 'name', class: 'input', autocomplete: 'off' })),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-phone' }, 'Phone number (optional)'), h('input', { id: 'ab-phone', name: 'phone', class: 'input', type: 'tel', inputmode: 'tel' }))),
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'ab-svc' }, 'Service'),
      h('select', { id: 'ab-svc', class: 'input', onchange: (e) => { svcId = e.target.value; picker.setService(AS.service(svcId)); } }, svcOptions(svcId))),
    picker.el,
    h('div', { class: 'check-row' }, h('input', { type: 'checkbox', id: 'ab-consent', name: 'consent' }),
      h('label', { for: 'ab-consent' }, h('strong', null, 'The patient agreed to this appointment'), h('span', { class: 'hint' }, 'and to the clinic keeping it to plan their care (ER-01, ER-07).'))),
    h('p', { class: 'hint' }, `Booked by ${AS.session.name}, ${AS.session.roleLabel}.`),
    msg,
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('check'), 'Book appointment'));
    const m = AS.modal('Book for a patient', form, { wide: true });
  }

  /** Move a patient's appointment to another free time (the patient asked at the desk or by phone). */
  AS.rescheduleDialog = function (a) {
    const svc = AS.service(a.serviceId);
    const msg = h('p', { class: 'field-msg', 'aria-live': 'assertive' });
    const picker = AS.slotPicker({ svc, date: a.date, exceptId: a.id, lang: 'en', onChange: () => { err(msg, ''); sum(); } });
    const choice = h('p', { class: 'rs-choice' });
    const sum = () => {
      const { date, time } = picker.get();
      choice.replaceChildren(I('next'), date && time ? h('span', null, 'New time: ', h('strong', null, AS.fmtWhen(date, time, 'en'))) : h('span', { class: 'hint' }, 'Choose a free day, then a free time.'));
    };
    sum();
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const { date, time } = picker.get();
        if (!date || !time) { err(msg, 'Choose a day and a time.'); return; }
        try {
          const x = await AS.act('reschedule', { id: a.id, date, time });
          m.close();
          AS.toast(`${a.personName} moved to ${AS.fmtWhen(x.date, x.time, 'en')}. The reference stays ${x.ref}.`, { icon: 'check', duration: 7000 });
        } catch (ex) {
          if (ex.code === 'taken') { err(msg, 'That time was just taken. Choose another.'); picker.refresh(); sum(); } else err(msg, ex.message);
        }
      },
    },
    h('div', { class: 'rs-current' },
      h('div', null, h('p', { class: 'rs-name' }, a.personName), h('p', { class: 'hint' }, `${svcName(a.serviceId)} · ref `, h('span', { class: 'ref' }, a.ref))),
      h('div', { class: 'rs-now' }, h('span', { class: 'rs-label' }, 'Now'), h('strong', null, AS.fmtWhen(a.date, a.time, 'en')))),
    picker.el,
    h('div', { class: 'rs-foot' }, choice, msg,
      h('button', { class: 'btn btn-primary', type: 'submit' }, I('calendar'), 'Move appointment')));
    const m = AS.modal('Reschedule', form, { wide: true });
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
        h('section', { class: 'card stack', 'aria-labelledby': 'msg-h' },
          h('h2', { class: 'h2', id: 'msg-h' }, 'Messages from the website'),
          (AS.state.messages || []).length
            ? h('ul', { class: 'plain-list msgs' }, AS.state.messages.slice().reverse().map((m) => h('li', null,
              h('p', null, h('strong', null, m.name), ' ', h('a', { href: 'mailto:' + m.email }, m.email), h('span', { class: 'hint' }, `, ${AS.fmtDate(new Date(m.at).toISOString().slice(0, 10), 'en')} ${AS.fmtClock(new Date(m.at))}`)),
              h('p', { class: 'msg-body' }, m.message))))
            : h('p', { class: 'hint' }, 'No messages yet. They arrive from the contact form on the home page.'))));
  };

  /* ---------- users and roles: register doctors, nurses, receptionists and administrators ---------- */
  const POSITIONS = [
    { key: 'doctor', label: 'Doctor', title: 'Medical officer', role: 'clinician', services: ['gop', 'ncd'] },
    { key: 'co', label: 'Clinical officer', title: 'Clinical officer', role: 'clinician', services: ['gop'] },
    { key: 'nurse', label: 'Nurse', title: 'Nurse', role: 'clinician', services: ['child', 'anc'] },
    { key: 'dentist', label: 'Dentist', title: 'Dentist', role: 'clinician', services: ['dental'] },
    { key: 'receptionist', label: 'Receptionist', role: 'receptionist' },
    { key: 'admin', label: 'Clinic administrator', role: 'admin' },
  ];

  function tempPassword() {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    const r = new Uint32Array(10); crypto.getRandomValues(r);
    return Array.from(r, (n) => abc[n % abc.length]).join('').replace(/(.{5})/, '$1-');
  }

  function staffDialog() {
    let pos = POSITIONS[0];
    const msg = h('p', { class: 'field-msg', 'aria-live': 'assertive' });
    const clinFields = h('div', { class: 'stack-sm' });
    const pw = h('input', { id: 'st-pw', name: 'password', class: 'input mono', value: tempPassword(), autocomplete: 'new-password', spellcheck: 'false' });
    const drawClin = () => {
      clinFields.hidden = pos.role !== 'clinician';
      if (pos.role !== 'clinician') return clinFields.replaceChildren();
      const used = AS.clinicians().map((c) => c.room);
      const room = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((r) => !used.includes(r)) || 1;
      clinFields.replaceChildren(
        h('div', { class: 'grid-2' },
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'st-title' }, 'Job title'), h('input', { id: 'st-title', name: 'title', class: 'input', value: pos.title })),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'st-room' }, 'Room'), h('input', { id: 'st-room', name: 'room', class: 'input', type: 'number', min: 1, max: 99, value: room }))),
        h('fieldset', { class: 'days-field' }, h('legend', { class: 'label' }, 'Services they see patients for'),
          h('div', { class: 'svc-checks' }, AS.services().map((sv) => h('label', { class: 'day-check' },
            h('input', { type: 'checkbox', name: 'svc', value: sv.id, checked: pos.services.includes(sv.id) }), svcName(sv.id))))),
        h('p', { class: 'hint' }, 'Their share of each service\'s places follows their blocked time, and they see these services in their schedule.'));
    };
    const posPick = h('div', { class: 'pos-pick', role: 'radiogroup', 'aria-label': 'Position' }, POSITIONS.map((p) => h('label', { class: 'pos-opt' },
      h('input', { type: 'radio', name: 'pos', value: p.key, checked: p === pos, onchange: () => { pos = p; drawClin(); } }),
      h('span', { class: 'pos-name' }, p.label),
      h('span', { class: 'pos-role' }, ROLE_LABELS[p.role]))));
    drawClin();
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const args = { name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(), role: pos.role, password: String(fd.get('password') || '') };
        if (pos.role === 'clinician') Object.assign(args, { title: String(fd.get('title') || '').trim(), room: Number(fd.get('room')), services: fd.getAll('svc') });
        if (args.name.length < 2) { err(msg, 'Enter the staff member\'s full name.'); return form.elements.name.focus(); }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(args.email)) { err(msg, 'Enter a work email address, like name@clinic.org.'); return form.elements.email.focus(); }
        if (args.password.length < 8) { err(msg, 'The first password needs at least 8 characters.'); return pw.focus(); }
        if (pos.role === 'clinician' && !args.services.length) { err(msg, 'Choose at least one service.'); return; }
        try {
          await AS.act('addStaff', args);
          m.close();
          AS.toast(`${args.name} can now sign in as ${ROLE_LABELS[pos.role].toLowerCase()} with ${args.email.toLowerCase()} and the first password you gave them.`, { icon: 'check', duration: 9000 });
        } catch (ex) { err(msg, ex.message); }
      },
    },
    h('fieldset', { class: 'days-field' }, h('legend', { class: 'label' }, 'Position'), posPick),
    h('div', { class: 'grid-2' },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'st-name' }, 'Full name'), h('input', { id: 'st-name', name: 'name', class: 'input', autocomplete: 'off', placeholder: 'e.g. Dr Jane Mwangi' })),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'st-email' }, 'Work email (they sign in with it)'), h('input', { id: 'st-email', name: 'email', class: 'input', type: 'email', autocomplete: 'off', placeholder: 'name@clinic.org' }))),
    clinFields,
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'st-pw' }, 'First password'),
      h('div', { class: 'pw-row' }, pw, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { pw.value = tempPassword(); pw.focus(); } }, I('refresh'), 'New')),
      h('p', { class: 'hint' }, 'Give it to them in person. At least 8 characters.')),
    msg,
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('plus'), 'Register staff member'));
    const m = AS.modal('Add a staff member', form, { wide: true });
  }

  async function removeStaff(acc) {
    const ok = await AS.confirm({ title: `Remove ${acc.name}?`, body: 'They can no longer sign in. Their past appointments stay on record.', ok: 'Remove', cancel: 'Keep', danger: true });
    if (!ok) return;
    try { await AS.act('removeStaff', { id: acc.id }); AS.toast(`${acc.name} removed.`, { icon: 'check' }); } catch (e) { AS.fail(e); }
  }

  function usersCard() {
    const accs = (AS.state.accounts || []).slice().sort((x, y) => ['admin', 'receptionist', 'clinician'].indexOf(x.role) - ['admin', 'receptionist', 'clinician'].indexOf(y.role) || x.name.localeCompare(y.name));
    const count = (r) => accs.filter((a) => a.role === r).length;
    const detail = (a) => {
      const c = a.clinicianId ? AS.clinician(a.clinicianId) : null;
      return c ? `${c.title} · Room ${c.room} · ${c.services.map(svcName).join(', ')}` : { receptionist: 'Front desk · every service', admin: 'All pages, settings and accounts' }[a.role] || '';
    };
    return h('section', { class: 'card stack users-card', 'aria-labelledby': 'acc-h' },
      h('div', { class: 'users-head' },
        h('div', null, h('h2', { class: 'h2', id: 'acc-h' }, 'Staff accounts'),
          h('p', { class: 'hint' }, `${accs.length} staff: ${count('clinician')} ${count('clinician') === 1 ? 'clinician' : 'clinicians'}, ${count('receptionist')} at the front desk, ${count('admin')} ${count('admin') === 1 ? 'administrator' : 'administrators'}. Patients register themselves with their phone number.`)),
        h('button', { class: 'btn btn-primary', type: 'button', onclick: staffDialog }, I('plus'), 'Add staff member')),
      h('div', { class: 'table-wrap' },
        h('table', { class: 'table users-table' },
          h('thead', null, h('tr', null, ['Name', 'Sign-in email', 'Role', 'Works on', ''].map((c) => h('th', { scope: 'col' }, c)))),
          h('tbody', null, accs.map((a) => h('tr', null,
            h('th', { scope: 'row' }, h('span', { class: 'ph-name' }, a.name), a.id === AS.session.accountId ? h('span', { class: 'tag tag-you' }, 'You') : null),
            h('td', null, h('span', { class: 'mono' }, a.email)),
            h('td', null, h('span', { class: 'role-pill role-' + a.role }, ROLE_LABELS[a.role] || a.role)),
            h('td', { class: 'hint' }, detail(a)),
            h('td', { class: 'ph-actions' }, a.id.startsWith('acc-s-') && a.id !== AS.session.accountId
              ? h('button', { class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button', 'aria-label': `Remove ${a.name}`, onclick: () => removeStaff(a) }, I('trash'), 'Remove')
              : h('span', { class: 'hint' }, a.id.startsWith('acc-s-') ? '' : 'Demo'))))))),
      h('p', { class: 'hint' }, 'Every page and every change is checked on the server against the person\'s role.'));
  }

  /** Users and roles: its own page in the administrator's sidebar. */
  S.users = () => h('div', { class: 'staff' },
    staffHeader('Users and roles'),
    usersCard(),
    h('section', { class: 'card stack users-card', 'aria-labelledby': 'roles-h' },
      h('h2', { class: 'h2', id: 'roles-h' }, 'What each role can use'),
      h('ul', { class: 'role-grid' }, Object.keys(ROLE_ACCESS).map((r) => h('li', { class: 'role-item' },
        h('span', { class: 'role-pill role-' + r }, ROLE_LABELS[r]),
        h('p', null, ROLE_ACCESS[r][0].toUpperCase() + ROLE_ACCESS[r].slice(1)))))));

  const ROLE_LABELS = { patient: 'Patient', receptionist: 'Receptionist', clinician: 'Clinician', admin: 'Clinic administrator' };
  const ROLE_ACCESS = {
    patient: 'books, reschedules and cancels for themselves and family, on a smartphone or computer (or by USSD).',
    receptionist: "the day's appointments, booking and rescheduling for patients, marking attended or missed, past appointments.",
    clinician: 'their own appointments by day, blocked time, marking attended or missed.',
    admin: 'everything above, plus settings, accounts and testing tools.',
  };

})();
