/* AfyaSlot: past appointments, for the front desk, clinicians and the administrator.
   Lists appointments before today. Any that were never closed (still booked) can be marked attended
   or missed, or cancelled; ones marked missed can still be marked attended, in case the patient did come.
   The server checks every action again: clinicians only close appointments for services they provide. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const OPEN = ['pending', 'booked'];
    const LABEL = { pending: 'Not synced', booked: 'Still open', completed: 'Attended', cancelled: 'Cancelled', 'no-show': 'Missed' };
  const FILTERS = [
    ['open', 'Still open', (a) => OPEN.includes(a.status)],
    ['completed', 'Attended', (a) => a.status === 'completed'],
    ['cancelled', 'Cancelled', (a) => a.status === 'cancelled'],
    ['no-show', 'Missed', (a) => a.status === 'no-show'],
    ['all', 'All', () => true],
  ];
  const PERIODS = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time']];
  const MAX_ROWS = 200;

  let filter = 'open';
  let period = '30';
  let query = '';
  
  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const isClinician = () => AS.session.role === 'clinician';
  const myServices = () => { const c = AS.clinician(AS.session.clinicianId); return c ? c.services : []; };

  function pastList() {
    const today = AS.todayISO();
    const from = period === 'all' ? '' : AS.addDays(today, -Number(period));
    const mine = isClinician() ? myServices() : null;
    return AS.state.appts
      .filter((a) => a.date < today && a.date >= from && a.personName && (!mine || mine.includes(a.serviceId)))
      .sort((x, y) => AS.when(y) - AS.when(x));
  }

  const matches = (a) => {
    if (!query) return true;
    const q = query.toLowerCase().replace(/\s/g, '');
    return (a.personName || '').toLowerCase().replace(/\s/g, '').includes(q) || (a.phone || '').includes(q) || (a.ref || '').toLowerCase().includes(q);
  };

  function row(a) {
    return h('tr', null,
      h('td', { class: 'ph-c-when' }, h('span', { class: 'ph-when' }, AS.fmtDate(a.date, 'en')), h('span', { class: 'ph-time' }, AS.fmtTime(a.time, 'en'))),
      h('th', { scope: 'row', class: 'ph-c-name' }, h('span', { class: 'ph-name' }, a.personName),
        a.phone ? h('span', { class: 'ph-sub' }, AS.fmtPhone(a.phone)) : null),
      h('td', { class: 'ph-c-svc' }, svcName(a.serviceId)),
      h('td', { class: 'ph-c-ref' }, a.ref ? h('span', { class: 'ref' }, a.ref) : h('span', { class: 'hint' }, '–')),
      h('td', { class: 'ph-c-status' }, h('span', { class: 'pill pill-' + a.status }, OPEN.includes(a.status) ? I('alert') : null, LABEL[a.status] || a.status)),
      h('td', { class: 'ph-actions' }, AS.staffActions(a)));
  }

  S.history = () => {
    const all = pastList();
    const counts = Object.fromEntries(FILTERS.map(([k, , f]) => [k, all.filter(f).length]));
    const test = FILTERS.find(([k]) => k === filter)[2];
    const list = all.filter(test).filter(matches);
    const shown = list.slice(0, MAX_ROWS);
    const scope = isClinician() ? `Showing your services: ${myServices().map(svcName).join(', ')}.` : 'Showing every service.';

    const search = h('input', {
      class: 'input', type: 'search', id: 'ph-search', 'data-fk': 'ph-search', placeholder: 'Name, phone or reference', value: query, autocomplete: 'off',
      oninput: (e) => { query = e.target.value; AS.render(); },
    });
    const periodSel = h('select', { class: 'input', id: 'ph-period', onchange: (e) => { period = e.target.value; AS.render(); } },
      PERIODS.map(([v, l]) => h('option', { value: v, selected: v === period }, l)));

    const empty = filter === 'open' && !query
      ? 'Nothing left open. Every past appointment in this period is marked attended, missed or cancelled.'
      : 'No appointments match.';

    return h('div', { class: 'staff' }, AS.staffHeader('Past appointments'),
      h('p', { class: 'hint ph-lead' }, 'Appointments before today. Close any that are still open: mark them attended if the patient came, or missed if not. ', scope),
      h('div', { class: 'card ph-card' },
        h('div', { class: 'segmented ph-filter', role: 'group', 'aria-label': 'Show' }, FILTERS.map(([k, l]) => h('button', {
          type: 'button', 'aria-pressed': String(filter === k), 'data-fk': 'ph-f-' + k, onclick: () => { filter = k; AS.render(); },
        }, l, h('span', { class: 'ph-count' }, String(counts[k]))))),
        h('div', { class: 'ph-tools' },
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'ph-search' }, 'Find a patient'), search),
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'ph-period' }, 'Period'), periodSel)),
        shown.length
          ? h('div', { class: 'table-wrap' }, h('table', { class: 'table ph-table' },
            h('caption', { class: 'vh' }, `${LABEL[filter] || 'Past'} appointments`),
            h('thead', null, h('tr', null, ['When', 'Patient', 'Service', 'Reference', 'Status', 'Actions'].map((x) => h('th', { scope: 'col' }, x)))),
            h('tbody', null, shown.map(row))))
          : h('div', { class: 'empty' }, I(filter === 'open' ? 'check' : 'calendar'), h('p', null, empty)),
        list.length > MAX_ROWS ? h('p', { class: 'hint' }, `Showing the latest ${MAX_ROWS} of ${list.length}. Search or choose a shorter period to see others.`) : null));
  };
})();
