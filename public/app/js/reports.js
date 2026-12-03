/* AfyaSlot: reports for the clinic administrator. Pick a period and a service, see the totals, and
   download each report as a CSV file (opens in Excel or Google Sheets) or print it / save it as PDF.
   Everything is worked out in the browser from the appointments the administrator can already see. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const PERIODS = [
    ['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month'],
    ['next7', 'Next 7 days'], ['custom', 'Choose dates'],
  ];
  let period = '30';
  let from = null, to = null;
  let svcFilter = 'all';

  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const fmtD = (d) => AS.fmtDate(d, 'en');

  function range() {
    const today = AS.todayISO();
    if (period === 'today') return [today, today];
    if (period === '7') return [AS.addDays(today, -6), today];
    if (period === '30') return [AS.addDays(today, -29), today];
    if (period === 'month') return [today.slice(0, 8) + '01', today];
    if (period === 'next7') return [today, AS.addDays(today, 6)];
    const a = from || AS.addDays(today, -29), b = to || today;
    return a <= b ? [a, b] : [b, a];
  }

  /** The status as staff say it: a booked appointment from before today is still open (not yet closed). */
  function status(a) {
    if (a.status === 'booked') return a.date < AS.todayISO() ? 'Still open' : 'Booked';
    return { completed: 'Attended', 'no-show': 'Missed', cancelled: 'Cancelled', pending: 'Not synced' }[a.status] || a.status;
  }
  const via = (a) => (AS.howBooked ? AS.howBooked(a)[1] : a.channel);

  function appts() {
    const [a, b] = range();
    return AS.state.appts
      .filter((x) => x.kind === 'booked' && x.personName && x.date >= a && x.date <= b && (svcFilter === 'all' || x.serviceId === svcFilter))
      .sort((x, y) => (x.date === y.date ? (x.time < y.time ? -1 : 1) : x.date < y.date ? -1 : 1));
  }

  function tally(list) {
    const n = (s) => list.filter((a) => status(a) === s).length;
    const t = { total: list.length, attended: n('Attended'), missed: n('Missed'), cancelled: n('Cancelled'), open: n('Still open'), upcoming: n('Booked') };
    const closed = t.attended + t.missed;
    t.rate = closed ? Math.round((t.attended / closed) * 100) + '%' : '–';
    return t;
  }

  /* ---------- the reports ---------- */
  function reports(list) {
    const services = svcFilter === 'all' ? AS.services() : [AS.service(svcFilter)];
    const days = [...new Set(list.map((a) => a.date))];
    const tallyRow = (label, l) => { const t = tally(l); return [label, t.total, t.attended, t.missed, t.cancelled, t.open, t.upcoming, t.rate]; };
    const tallyHead = ['Booked', 'Attended', 'Missed', 'Cancelled', 'Still open', 'Upcoming', 'Attendance rate'];
    const channels = ['Online', 'USSD', 'Front desk'];
    return [
      {
        id: 'list', icon: 'calendar', title: 'Appointment list',
        what: 'Every appointment in the period, one row each: when, who, service, reference, status and how it was booked.',
        personal: true,
        head: ['Date', 'Time', 'Service', 'Patient', 'Phone', 'Reference', 'Status', 'Booked via', 'Demo data'],
        rows: list.map((a) => [a.date, a.time, svcName(a.serviceId), a.personName, a.phone ? AS.fmtPhone(a.phone) : '', a.ref, status(a), via(a), a.simulated ? 'Yes' : 'No']),
      },
      {
        id: 'service', icon: 'sliders', title: 'Attendance by service',
        what: 'For each service: how many were booked, attended, missed or cancelled, and the attendance rate (attended out of attended plus missed).',
        head: ['Service', ...tallyHead],
        rows: services.map((s) => tallyRow(svcName(s.id), list.filter((a) => a.serviceId === s.id))).concat([tallyRow('All services', list)]),
      },
      {
        id: 'daily', icon: 'clock', title: 'Daily totals',
        what: 'One row per day with appointments: the same counts, so busy and quiet days stand out.',
        head: ['Date', ...tallyHead],
        rows: days.map((d) => tallyRow(d, list.filter((a) => a.date === d))),
      },
      {
        id: 'missed', icon: 'phone', title: 'Missed appointments to follow up',
        what: 'Patients marked missed, with their phone number, so the clinic can call and offer a new time.',
        personal: true,
        head: ['Date', 'Time', 'Service', 'Patient', 'Phone', 'Reference'],
        rows: list.filter((a) => status(a) === 'Missed').map((a) => [a.date, a.time, svcName(a.serviceId), a.personName, a.phone ? AS.fmtPhone(a.phone) : 'No phone', a.ref]),
      },
      {
        id: 'channels', icon: 'globe', title: 'How appointments were booked',
        what: 'For each service: how many were booked online, by USSD on any phone, or by the front desk for a patient.',
        head: ['Service', ...channels, 'Total'],
        rows: services.map((s) => { const l = list.filter((a) => a.serviceId === s.id); return [svcName(s.id), ...channels.map((c) => l.filter((a) => via(a) === c).length), l.length]; })
          .concat([['All services', ...channels.map((c) => list.filter((a) => via(a) === c).length), list.length]]),
      },
    ];
  }

  /* ---------- files ---------- */
  function cell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // a name typed as a formula must not run in a spreadsheet
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  function fileName(r) {
    const [a, b] = range();
    return `afyaslot-${r.id}-${a}${a === b ? '' : '-to-' + b}${svcFilter === 'all' ? '' : '-' + svcFilter}.csv`;
  }
  function downloadCsv(r) {
    const csv = '﻿' + [r.head, ...r.rows].map((row) => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = h('a', { href: url, download: fileName(r) });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    AS.toast(`${r.title} downloaded (${r.rows.length} ${r.rows.length === 1 ? 'row' : 'rows'}).`, { icon: 'download' });
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function printReport(r) {
    const [a, b] = range();
    const w = window.open('', '_blank');
    if (!w) { AS.toast('Allow pop-ups for this site to print reports.', { tone: 'error' }); return; }
    w.document.write(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
      body{font:13px/1.45 system-ui,sans-serif;color:#1F2733;margin:28px}
      h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#5B6676}
      table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #D5CDBB;vertical-align:top}
      th{background:#E9EDF2;font-size:12px}tr{break-inside:avoid}.foot{margin-top:16px;font-size:11px}
    </style></head><body>
      <h1>${esc(r.title)}</h1>
      <p>${esc(AS.CLINIC.name)} · ${esc(fmtD(a))}${a === b ? '' : ' to ' + esc(fmtD(b))} · ${esc(svcFilter === 'all' ? 'All services' : svcName(svcFilter))} · ${r.rows.length} rows</p>
      <table><thead><tr>${r.head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
      <tbody>${r.rows.map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${r.head.length}">Nothing in this period.</td></tr>`}</tbody></table>
      <p class="foot">Printed from AfyaSlot on ${esc(new Date().toLocaleString('en-KE'))}${r.personal ? '. Contains patient names and phone numbers: keep it private.' : '.'}</p>
      </body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  }

  /* ---------- page ---------- */
  S.reports = () => {
    const list = appts();
    const t = tally(list);
    const [a, b] = range();
    const label = `${fmtD(a)}${a === b ? '' : ' – ' + fmtD(b)}`;

    const periodSel = h('select', { id: 'rp-period', class: 'input', onchange: (e) => { period = e.target.value; if (period === 'custom' && !from) { [from, to] = range(); } AS.render(); } },
      PERIODS.map(([v, l]) => h('option', { value: v, selected: v === period }, l)));
    const svcSel = h('select', { id: 'rp-svc', class: 'input', onchange: (e) => { svcFilter = e.target.value; AS.render(); } },
      h('option', { value: 'all', selected: svcFilter === 'all' }, 'All services'),
      AS.services().map((s) => h('option', { value: s.id, selected: s.id === svcFilter }, svcName(s.id))));
    const dateIn = (id, lab, val, set) => h('div', { class: 'field' }, h('label', { class: 'label', for: id }, lab),
      h('input', { id, class: 'input', type: 'date', value: val, onchange: (e) => { if (e.target.value) { set(e.target.value); AS.render(); } } }));

    const stat = (n, l, cls) => h('div', { class: 'rp-stat' + (cls ? ' ' + cls : '') }, h('span', { class: 'rp-n' }, String(n)), h('span', { class: 'rp-l' }, l));

    return h('div', { class: 'staff rp' },
      AS.staffHeader('Reports'),
      h('section', { class: 'card rp-filters', 'aria-label': 'Report period' },
        h('div', { class: 'rp-filter-row' },
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'rp-period' }, 'Period'), periodSel),
          period === 'custom' ? [dateIn('rp-from', 'From', a, (v) => { from = v; }), dateIn('rp-to', 'To', b, (v) => { to = v; })] : null,
          h('div', { class: 'field' }, h('label', { class: 'label', for: 'rp-svc' }, 'Service'), svcSel)),
        h('p', { class: 'rp-period' }, I('calendar'), h('span', null, h('strong', null, label), ` · ${svcFilter === 'all' ? 'all services' : svcName(svcFilter)}. Every report below uses this period and service.`)),
        h('div', { class: 'rp-stats' },
          stat(t.total, 'Appointments'), stat(t.attended, 'Attended', 'is-good'), stat(t.missed, 'Missed', 'is-bad'),
          stat(t.cancelled, 'Cancelled'), stat(t.open + t.upcoming, 'Still to close or come'), stat(t.rate, 'Attendance rate'))),
      h('div', { class: 'rp-list' }, reports(list).map((r) => h('article', { class: 'card rp-card' },
        h('div', { class: 'rp-card-head' },
          h('span', { class: 'rp-icon', 'aria-hidden': 'true' }, I(r.icon)),
          h('div', null, h('h2', { class: 'h3' }, r.title), h('p', { class: 'hint' }, r.what))),
        h('div', { class: 'rp-card-foot' },
          h('span', { class: 'rp-rows' }, `${r.rows.length} ${r.rows.length === 1 ? 'row' : 'rows'}`),
          r.personal ? h('span', { class: 'tag' }, I('shield'), 'Patient details: keep private') : null,
          h('div', { class: 'rp-actions' },
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => printReport(r) }, I('printer'), 'Print or PDF'),
            h('button', { class: 'btn btn-primary btn-sm', type: 'button', disabled: !r.rows.length, onclick: () => downloadCsv(r) }, I('download'), 'Download CSV')))))),
      h('p', { class: 'hint rp-note' }, 'CSV files open in Excel, Google Sheets or LibreOffice. Appointments marked "Demo data" are sample appointments made for testing, not real patients.'));
  };
})();
