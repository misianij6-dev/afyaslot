/* AfyaSlot: the administrator's dashboard and reports (DR-04: counts only, never names or phone numbers).
   Same light cards as every other screen. Reading order: what is happening right now, then the
   range's headline numbers (each compared with the period before), then the charts.
   Charts are plain HTML: one series each in the navy chart colour (validated: lightness, chroma and
   contrast pass), thin bars with a rounded data-end, a hover/focus tooltip, and a table view. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const RANGES = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];
  let range = '7';
  let svcFilter = 'all';
  const asTable = {}; // chart id -> true when showing its table

  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const fmtNum = (n) => (n == null ? '–' : n.toLocaleString('en-KE'));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const waitOf = (a) => (a.checkedInAt && a.calledAt ? (a.calledAt - a.checkedInAt) / 60000 : null);
  const mean = (xs) => (xs.length ? Math.round(xs.reduce((x, y) => x + y, 0) / xs.length) : null);

  const inRange = (from, to) => AS.state.appts.filter((a) => a.date >= from && a.date <= to && (svcFilter === 'all' || a.serviceId === svcFilter));

  function dataset() {
    const today = AS.todayISO();
    const days = Number(range);
    const from = AS.addDays(today, -(days - 1));
    // the same number of days just before, for "vs previous 7 days" (not for Today: half a day vs a full one misleads)
    const prev = days > 1 ? inRange(AS.addDays(from, -days), AS.addDays(from, -1)) : null;
    return { today, days, from, list: inRange(from, today), prev };
  }

  /** Headline numbers for one period. */
  function headline(list) {
    const booked = list.filter((a) => a.kind === 'booked');
    const live = list.filter((a) => a.status !== 'cancelled');
    const cancelled = list.filter((a) => a.status === 'cancelled');
    return {
      booked: booked.length - cancelled.length, cancelled: cancelled.length, live: live.length,
      seen: list.filter((a) => ['completed', 'in-consultation'].includes(a.status)).length,
      missed: list.filter((a) => a.status === 'no-show').length,
      walkins: list.filter((a) => a.kind === 'walkin').length,
      wait: mean(list.map(waitOf).filter((w) => w != null)),
    };
  }

  /** "12% more than the previous 7 days", in words and a neutral colour: more is not always better. */
  function delta(now, before, days, unit) {
    if (before == null || now == null || !before) return null;
    const diff = unit === 'min' ? now - before : Math.round(((now - before) / before) * 100);
    const period = `the previous ${days} days`;
    if (diff === 0) return h('p', { class: 'rp-tile-delta' }, `Same as ${period}`);
    const amount = unit === 'min' ? `${Math.abs(diff)} min` : `${Math.abs(diff)}%`;
    const word = unit === 'min' ? (diff > 0 ? 'longer' : 'shorter') : (diff > 0 ? 'more' : 'fewer');
    return h('p', { class: 'rp-tile-delta' }, I(diff > 0 ? 'up' : 'down'), `${amount} ${word} than ${period}`);
  }

  const OUTCOME = (a) => {
    if (a.status === 'cancelled') return 'Cancelled';
    if (a.status === 'no-show') return 'Missed';
    if (a.status === 'completed') return 'Seen';
    if (a.status === 'in-consultation') return 'With clinician';
    if (a.status === 'checked-in') return 'Waiting';
    return 'Not arrived yet';
  };
  const HOW = (a) => {
    if (a.kind === 'walkin') return 'Walked in';
    if (a.bookedBy === 'chp') return 'Community health promoter';
    if (a.bookedBy === 'reception') return 'Front desk';
    if (a.channel === 'ussd') return 'USSD menu';
    if (a.channel === 'whatsapp') return 'WhatsApp';
    return 'Booked online';
  };

  /* ---------- tooltip (one floating element, hover and keyboard focus) ---------- */
  let tip = null;
  function showTip(el, x, y) {
    if (!tip) { tip = h('div', { class: 'rp-tip', role: 'tooltip' }); document.body.append(tip); }
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const px = x != null ? x : r.left + r.width / 2;
    const py = y != null ? y : r.top;
    tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, px - tip.offsetWidth / 2))}px`;
    tip.style.top = `${Math.max(8, py - tip.offsetHeight - 10)}px`;
  }
  const hideTip = () => { if (tip) tip.hidden = true; };
  const tipProps = (text) => ({
    'data-tip': text, tabindex: '0', 'aria-label': text,
    onmouseenter: (e) => showTip(e.currentTarget, e.clientX, e.clientY),
    onmousemove: (e) => showTip(e.currentTarget, e.clientX, e.clientY),
    onmouseleave: hideTip, onfocus: (e) => showTip(e.currentTarget), onblur: hideTip,
  });

  /* ---------- chart pieces ---------- */
  function niceMax(v) {
    if (v <= 5) return 5;
    const p = 10 ** Math.floor(Math.log10(v));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
  }

  /** Vertical columns over time. Labels only the busiest bar; the rest are in the tooltip and table. */
  function columns(points, unit) {
    const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
    const top = Math.max(...points.map((p) => p.value));
    const every = points.length > 12 ? Math.ceil(points.length / 8) : 1;
    let labelled = false;
    return h('div', { class: 'rp-cols' },
      h('div', { class: 'rp-yaxis', 'aria-hidden': 'true' }, [max, max / 2, 0].map((v) => h('span', null, fmtNum(v)))),
      h('div', { class: 'rp-plot' },
        h('div', { class: 'rp-grid', 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
        h('div', { class: 'rp-bars', style: `--n:${points.length}` }, points.map((p, i) => {
          const showValue = !labelled && p.value === top && top > 0;
          if (showValue) labelled = true;
          return h('div', Object.assign({ class: 'rp-col' }, tipProps(`${p.long}: ${fmtNum(p.value)} ${unit}`)),
            h('span', { class: 'rp-col-bar', style: `height:${max ? (p.value / max) * 100 : 0}%` },
              showValue ? h('span', { class: 'rp-col-val' }, fmtNum(p.value)) : null),
            h('span', { class: 'rp-col-x', 'aria-hidden': 'true' }, i % every === 0 || i === points.length - 1 ? p.label : ''));
        }))));
  }

  /** Horizontal bars for a few categories, value at the tip. */
  function bars(rows, unit) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    if (!rows.length) return h('p', { class: 'rp-empty' }, 'No data for this range yet.');
    return h('ul', { class: 'rp-hbars' }, rows.map((r) => h('li', Object.assign({ class: 'rp-hrow' }, tipProps(`${r.label}: ${fmtNum(r.value)} ${unit}`)),
      h('span', { class: 'rp-hlabel' }, r.label),
      h('span', { class: 'rp-htrack' }, r.value > 0 ? h('span', { class: 'rp-hbar', style: `width:max(3px, ${(r.value / max) * 100}%)` }) : null),
      h('span', { class: 'rp-hval' }, `${fmtNum(r.value)}${unit === 'min' ? ' min' : ''}`))));
  }

  function table(head, rows) {
    return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, head.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, rows.map((r) => h('tr', null, h('th', { scope: 'row' }, r[0]), r.slice(1).map((c) => h('td', null, c))))))); // eslint-disable-line
  }

  function chartCard(id, title, sub, chart, tableHead, tableRows, wide) {
    const showTable = !!asTable[id];
    return h('section', { class: 'card rp-card' + (wide ? ' rp-wide' : ''), 'aria-labelledby': `rp-${id}` },
      h('div', { class: 'rp-card-head' },
        h('div', null, h('h2', { class: 'h2', id: `rp-${id}` }, title), sub ? h('p', { class: 'hint' }, sub) : null),
        h('button', {
          class: 'btn btn-ghost btn-sm rp-toggle', type: 'button', 'aria-pressed': String(showTable), 'data-fk': `rpt-${id}`,
          onclick: () => { asTable[id] = !showTable; AS.render(); },
        }, showTable ? 'Show chart' : 'Show table')),
      showTable ? table(tableHead, tableRows) : chart);
  }

  /* ---------- export ---------- */
  function downloadCsv(list) {
    const head = ['date', 'time', 'service', 'type', 'how_booked', 'outcome', 'wait_minutes'];
    const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const lines = [head.join(',')].concat(list.sort((x, y) => (x.date + x.time < y.date + y.time ? -1 : 1)).map((a) => [
      a.date, a.time, svcName(a.serviceId), a.kind === 'walkin' ? 'walk-in' : 'booked', HOW(a), OUTCOME(a), waitOf(a) == null ? '' : Math.round(waitOf(a)),
    ].map(esc).join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
    const link = h('a', { href: url, download: `afyaslot-report-${AS.todayISO()}-${range}d.csv` });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    AS.toast('Report downloaded as a spreadsheet (CSV).', { icon: 'check' });
  }

  /* ---------- the screen ---------- */
  S.reports = () => {
    AS.onLeave(hideTip);
    const { today, days, from, list, prev } = dataset();
    const live = list.filter((a) => a.status !== 'cancelled');
    const n = headline(list);
    const p = prev ? headline(prev) : {};

    const tiles = [
      ['Appointments booked', fmtNum(n.booked), `${fmtNum(n.cancelled)} cancelled`, delta(n.booked, p.booked, days)],
      ['Patients seen', fmtNum(n.seen), `${pct(n.seen, n.live)}% of visits`, delta(n.seen, p.seen, days)],
      ['Missed appointments', fmtNum(n.missed), `${pct(n.missed, n.booked)}% of booked`, delta(n.missed, p.missed, days)],
      ['Walk-in patients', fmtNum(n.walkins), `${pct(n.walkins, n.live)}% of visits`, delta(n.walkins, p.walkins, days)],
      ['Average wait', n.wait == null ? '–' : `${n.wait} min`, 'from check-in to being called', delta(n.wait, p.wait, days, 'min')],
    ];

    // live, whole clinic, whatever the range: the operator's first question is "how is today going?"
    const now = [
      ['Waiting now', fmtNum(AS.waiting().length), 'checked in'],
      ['With a clinician', fmtNum(AS.withClinician().length), `of ${AS.CLINIC.rooms} rooms in use`],
      ['Still to arrive', fmtNum(AS.arriving().length), 'booked for today'],
    ];

    // visits over time: per day, or per hour for "Today"
    let points;
    if (days === 1) {
      points = Array.from({ length: 10 }, (_, i) => 8 + i).map((hr) => {
        const value = live.filter((a) => Number(a.time.slice(0, 2)) === hr).length;
        const label = `${hr % 12 || 12}${hr < 12 ? 'am' : 'pm'}`;
        return { label, long: `${label} to ${(hr + 1) % 12 || 12}${hr + 1 < 12 ? 'am' : 'pm'}`, value };
      });
    } else {
      points = Array.from({ length: days }, (_, i) => AS.addDays(from, i)).map((d) => ({
        label: AS.fmtDate(d, 'en').split(' ').slice(1).join(' '), long: AS.fmtDate(d, 'en'), value: live.filter((a) => a.date === d).length,
      }));
    }
    const byService = AS.services().map((s) => ({ label: svcName(s.id), value: live.filter((a) => a.serviceId === s.id).length }))
      .filter((r) => r.value > 0 || svcFilter === 'all').sort((a, b) => b.value - a.value);
    const waitByService = AS.services().map((s) => ({ label: svcName(s.id), value: mean(list.filter((a) => a.serviceId === s.id).map(waitOf).filter((w) => w != null)) }))
      .filter((r) => r.value != null).sort((a, b) => b.value - a.value);
    const howNames = ['Booked online', 'USSD menu', 'WhatsApp', 'Front desk', 'Community health promoter', 'Walked in'];
    const how = howNames.map((label) => ({ label, value: live.filter((a) => HOW(a) === label).length }));
    const outNames = ['Seen', 'With clinician', 'Waiting', 'Not arrived yet', 'Missed', 'Cancelled'];
    const outcomes = outNames.map((label) => ({ label, value: list.filter((a) => OUTCOME(a) === label).length }));

    const rangeLabel = days === 1 ? AS.fmtDate(today, 'en') : `${AS.fmtDate(from, 'en')} to ${AS.fmtDate(today, 'en')}`;
    return h('div', { class: 'staff dash' },
      AS.staffHeader('Dashboard'),
      h('div', null, h('section', { class: 'rp-now', 'aria-labelledby': 'rp-now-h' },
        h('h2', { class: 'rp-now-title', id: 'rp-now-h' }, h('span', { class: 'rp-live', 'aria-hidden': 'true' }), 'Right now', h('span', { class: 'rp-now-scope' }, 'Whole clinic, updates live')),
        h('dl', { class: 'rp-now-list' }, now.map(([label, value, sub]) => h('div', { class: 'rp-now-item' },
          h('dt', null, label), h('dd', null, h('span', { class: 'rp-now-value' }, value), h('span', { class: 'rp-now-sub' }, sub))))))),
      h('div', { class: 'rp-toolbar' },
        h('div', { class: 'segmented rp-range', role: 'group', 'aria-label': 'Date range' },
          RANGES.map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(range === v), 'data-fk': 'rr-' + v, onclick: () => { range = v; AS.render(); } }, label))),
        h('div', { class: 'rp-filter' },
          h('label', { class: 'vh', for: 'rp-svc' }, 'Service'),
          h('select', { id: 'rp-svc', class: 'input', 'data-fk': 'rp-svc', onchange: (e) => { svcFilter = e.target.value; AS.render(); } },
            h('option', { value: 'all', selected: svcFilter === 'all' }, 'All services'),
            AS.services().map((s) => h('option', { value: s.id, selected: svcFilter === s.id }, svcName(s.id))))),
        h('div', { class: 'rp-actions' },
          h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => downloadCsv(list) }, I('download'), 'Download CSV'),
          h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => window.print() }, I('printer'), 'Print or save as PDF'))),
      h('p', { class: 'rp-range-label' }, `${rangeLabel}${svcFilter === 'all' ? ', all services' : ', ' + svcName(svcFilter)}. Counts only: reports never show names or phone numbers.`),
      h('h2', { class: 'vh' }, 'Totals for this range'),
      h('div', { class: 'rp-tiles' }, tiles.map(([label, value, sub, change]) => h('div', { class: 'rp-tile' },
        h('p', { class: 'rp-tile-label' }, label), h('p', { class: 'rp-tile-value' }, value), h('p', { class: 'rp-tile-sub' }, sub), change))),
      h('div', { class: 'rp-grid-cards' },
        chartCard('time', days === 1 ? 'Visits by hour, today' : 'Visits per day', 'Booked and walk-in patients, cancellations left out',
          list.length ? columns(points, 'visits') : h('p', { class: 'rp-empty' }, 'No visits in this range yet.'),
          [days === 1 ? 'Hour' : 'Day', 'Visits'], points.map((p) => [p.long, fmtNum(p.value)]), true),
        chartCard('service', 'Visits by service', null, bars(byService, 'visits'), ['Service', 'Visits'], byService.map((r) => [r.label, fmtNum(r.value)])),
        chartCard('wait', 'Average wait by service', 'From check-in to being called', bars(waitByService, 'min'), ['Service', 'Average wait (min)'], waitByService.map((r) => [r.label, fmtNum(r.value)])),
        chartCard('how', 'How patients came', null, bars(how, 'visits'), ['How', 'Visits'], how.map((r) => [r.label, fmtNum(r.value)])),
        chartCard('outcome', 'Outcomes', 'Every appointment and walk-in in the range', bars(outcomes, 'visits'), ['Outcome', 'Count'], outcomes.map((r) => [r.label, fmtNum(r.value)]))));
  };
})();
