/* AfyaSlot — clinician view (FR-11): see your schedule and next patient, block time for emergencies. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  const KEY = 'afyaslot.clinician';
  const fmtT = (t) => AS.fmtTime(t, 'en');
  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const pad = (n) => String(n).padStart(2, '0');
  const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const QUARTERS = Array.from({ length: 37 }, (_, i) => hhmm(8 * 60 + i * 15)); // 08:00 … 17:00
  const REASONS = ['Emergency', 'Ward round', 'Meeting or training', 'Leave'];
  const minsAgo = (ms) => Math.max(0, Math.round((Date.now() - ms) / 60000));

  let day = null;   // selected day in the schedule
  let form = null;  // block-time form values, kept across live re-renders

  function workDays() {
    const out = [];
    for (let i = 0; out.length < 7 && i < 10; i++) {
      const d = AS.addDays(AS.todayISO(), i);
      if (AS.fromISO(d).getDay() !== 0) out.push(d); // closed on Sundays
    }
    return out;
  }
  const dayLabel = (d) => (d === AS.todayISO() ? 'Today' : AS.fmtDate(d, 'en'));
  const dayIn = (d) => (d === AS.todayISO() ? 'today' : `on ${AS.fmtDate(d, 'en')}`);

  function defaultForm(date) {
    let start = '08:00';
    if (date === AS.todayISO()) {
      const now = new Date();
      const m = Math.floor((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
      if (m >= 8 * 60 && m < 17 * 60) start = hhmm(m);
      else if (m >= 17 * 60) start = '16:45';
    }
    const end = hhmm(Math.min(17 * 60, AS.mins(start) + 60));
    return { date, start, end, reason: 'Emergency', notify: false, err: '' };
  }

  S.clinician = () => {
    AS.every(30000, AS.render);
    const cs = AS.clinicians();
    const isAdmin = AS.session.role === 'admin';
    // A clinician only ever sees their own schedule; an administrator can look at anyone's.
    const c = isAdmin ? (AS.clinician(sessionStorage.getItem(KEY)) || cs[0]) : AS.clinician(AS.session.clinicianId);
    const days = workDays();
    if (!day || !days.includes(day)) day = days[0];
    if (!form || form.clinicianId !== c.id || !days.includes(form.date)) form = Object.assign(defaultForm(day), { clinicianId: c.id });
    const today = AS.todayISO();

    /* ----- who and which day ----- */
    const who = isAdmin
      ? h('div', { class: 'field clin-who' },
        h('label', { class: 'label', for: 'clin-who' }, 'Viewing the schedule of'),
        h('select', {
          id: 'clin-who', class: 'input', 'data-fk': 'clin-who',
          onchange: (e) => { sessionStorage.setItem(KEY, e.target.value); form = null; day = null; AS.render(); },
        }, cs.map((x) => h('option', { value: x.id, selected: x.id === c.id }, `${x.name}, ${x.title}`))))
      : h('div', { class: 'clin-who clin-me' },
        h('p', { class: 'clin-me-name' }, c.name),
        h('p', { class: 'hint' }, `${c.title}, Room ${c.room}. ${c.services.map(svcName).join(' and ')}.`));

    const mine = (a) => c.services.includes(a.serviceId);
    const dayStrip = h('div', { class: 'clin-days', role: 'group', 'aria-label': 'Day' },
      days.map((d) => {
        const n = AS.state.appts.filter((a) => a.date === d && a.kind === 'booked' && mine(a) && a.status !== 'cancelled').length;
        const blocked = AS.blocksFor(c.id, d).length;
        return h('button', {
          type: 'button', class: 'day', 'aria-pressed': String(d === day), 'data-fk': 'cday-' + d,
          onclick: () => { day = d; form = Object.assign(defaultForm(d), { clinicianId: c.id }); AS.render(); },
        },
        h('span', { class: 'day-name' }, d === today ? 'Today' : AS.dayShort(AS.fromISO(d).getDay(), 'en')),
        h('span', { class: 'day-num' }, AS.fmtDate(d, 'en').split(' ').slice(1).join(' ')),
        h('span', { class: 'day-free' }, `${n} named`),
        blocked ? h('span', { class: 'day-flag' }, I('clock'), `${blocked} blocked`) : null);
      }));

    /* ----- now: in my room and next patient (today only) ----- */
    let nowCard = null;
    if (day === today) {
      const inRoom = AS.withClinician().find((a) => a.room === c.room);
      const queue = AS.waiting().filter(mine);
      const next = queue[0];
      nowCard = h('section', { class: 'clin-now', 'aria-labelledby': 'now-h' },
        h('h2', { class: 'h3', id: 'now-h' }, `Room ${c.room} now`),
        inRoom
          ? h('div', { class: 'clin-now-row' },
            h('div', null,
              h('p', { class: 'clin-now-name' }, inRoom.personName),
              h('p', { class: 'hint' }, `Ticket ${inRoom.ticket}, ${svcName(inRoom.serviceId)}, in for ${minsAgo(inRoom.calledAt)} min`)),
            h('button', { class: 'btn btn-secondary btn-sm', type: 'button', 'data-fk': 'finish', onclick: async () => { try { await AS.act('complete', { id: inRoom.id }); AS.toast(`${inRoom.personName} finished.`, { icon: 'check' }); } catch (e) { AS.fail(e); } } }, I('check'), 'Finished'))
          : h('p', { class: 'hint' }, 'Nobody in your room.'),
        h('div', { class: 'clin-next' },
          h('p', { class: 'label' }, 'Next patient'),
          next
            ? h('div', { class: 'clin-now-row' },
              h('div', null,
                h('p', { class: 'clin-now-name' }, next.personName),
                h('p', { class: 'hint' }, `Ticket ${next.ticket}, ${svcName(next.serviceId)}${next.kind === 'walkin' ? ', walk-in' : ', booked ' + fmtT(next.time)}, waiting ${minsAgo(next.checkedInAt)} min`),
                next.urgent ? h('span', { class: 'tag tag-urgent' }, I('alert'), 'Urgent') : null,
                next.reason ? h('p', { class: 'clin-reason' }, `Reason: ${next.reason}`) : null),
              h('button', {
                class: 'btn btn-primary btn-sm', type: 'button', 'data-fk': 'callnext', disabled: !!inRoom,
                title: inRoom ? 'Finish with the patient in your room first' : null,
                onclick: async () => { try { const x = await AS.act('callIn', { id: next.id, room: c.room }); AS.toast(`Ticket ${x.ticket} called to Room ${c.room}.`); } catch (e) { AS.fail(e); } },
              }, I('door'), `Call to Room ${c.room}`))
            : h('p', { class: 'hint' }, 'Nobody is waiting for your services.'),
          queue.length > 1 ? h('p', { class: 'hint' }, `${queue.length - 1} more waiting after them.`) : null));
    }

    /* ----- capacity per service for the day ----- */
    const capacity = h('ul', { class: 'clin-cap' }, c.services.map((id) => {
      const svc = AS.service(id);
      const cap = AS.dayCapacity(svc, day);
      const pct = cap.bookable ? Math.min(100, Math.round((cap.used / cap.bookable) * 100)) : 100;
      if (!AS.runsOn(svc, day)) {
        return h('li', null, h('div', { class: 'clin-cap-top' }, h('strong', null, svcName(id)),
          h('span', { class: 'hint' }, `Does not run on ${AS.dayFull(AS.fromISO(day).getDay(), 'en')}s`)));
      }
      return h('li', null,
        h('div', { class: 'clin-cap-top' }, h('strong', null, svcName(id)), h('span', null, cap.bookable ? `${cap.used} of ${cap.bookable} bookable places taken` : 'Fully blocked')),
        h('div', { class: 'meter', role: 'img', 'aria-label': `${pct}% of bookable places taken` }, h('span', { style: `width:${pct}%` })),
        h('p', { class: 'hint' }, `${cap.reserved} more kept for walk-ins.`));
    }));

    /* ----- schedule list: named appointments and blocks in time order ----- */
    const affected = new Set(AS.needsNewTime(day).map((a) => a.id));
    const appts = AS.state.appts.filter((a) => a.date === day && a.kind === 'booked' && mine(a) && !['cancelled'].includes(a.status));
    const blocks = AS.blocksFor(c.id, day);
    const rows = [
      ...appts.map((a) => ({ at: AS.mins(a.time), node: apptRow(a, affected.has(a.id)) })),
      ...blocks.map((b) => ({ at: AS.mins(b.start) - 0.5, node: blockRow(b) })),
    ].sort((x, y) => x.at - y.at).map((r) => r.node);

    const schedule = h('section', { class: 'card stack', 'aria-labelledby': 'sched-h' },
      h('h2', { class: 'h2', id: 'sched-h' }, `Schedule for ${dayLabel(day)}`),
      capacity,
      rows.length ? h('ol', { class: 'sched' }, rows)
        : h('p', { class: 'desk-empty' }, 'No named appointments yet. Patients appear here as they book online, at the front desk or with a community health promoter.'));

    return h('div', { class: 'staff' },
      AS.staffHeader('Clinician schedule'),
      h('div', { class: 'clin-top' }, who, dayStrip),
      h('div', { class: 'clin-grid' },
        h('div', { class: 'stack' }, nowCard, schedule),
        blockForm(c, days)));
  };

  function apptRow(a, needsTime) {
    const status = { booked: 'Booked', reminded: 'Reminded', 'checked-in': 'Waiting', 'in-consultation': 'With clinician', completed: 'Seen', 'no-show': 'Missed', pending: 'Not synced' }[a.status] || a.status;
    return h('li', { class: 'sched-row' },
      h('span', { class: 'sched-time' }, fmtT(a.time)),
      h('div', null,
        h('p', { class: 'sched-name' }, a.personName),
        h('p', { class: 'hint' }, svcName(a.serviceId) + (a.bookedBy === 'chp' ? ', booked by CHP' : a.bookedBy === 'reception' ? ', booked at the desk' : '')),
        a.reason ? h('p', { class: 'clin-reason' }, `Reason: ${a.reason}`) : null,
        h('div', { class: 'tags' },
          h('span', { class: 'tag' }, status),
          needsTime ? h('span', { class: 'tag tag-late' }, I('alert'), a.needsMove ? 'Asked to choose a new time' : 'Needs a new time') : null)));
  }

  function blockRow(b) {
    return h('li', { class: 'sched-row sched-block' },
      h('span', { class: 'sched-time' }, fmtT(b.start)),
      h('div', { class: 'sched-block-body' },
        h('p', { class: 'sched-name' }, I('clock'), `Blocked until ${fmtT(b.end)}`),
        h('p', { class: 'hint' }, `${b.reason}. New appointments cannot be booked with you in this time.`)),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', 'data-fk': 'rm-' + b.id, onclick: () => removeBlock(b) }, I('x'), 'Remove'));
  }

  async function removeBlock(b) {
    const ok = await AS.confirm({
      title: `Remove the block ${dayIn(b.date)}, ${fmtT(b.start)} to ${fmtT(b.end)}?`,
      body: 'Patients will be able to book this time again.', ok: 'Remove block', cancel: 'Keep block',
    });
    if (!ok) return;
    try { await AS.act('removeBlock', { id: b.id }); } catch (e) { AS.fail(e); return; }
    AS.toast('Block removed. The time is bookable again.', { icon: 'check' });
  }

  /* ----- block time (FR-11) ----- */
  function blockForm(c, days) {
    const f = form;
    const msg = h('p', { class: 'field-msg' + (f.err ? ' err' : ''), id: 'blk-msg', 'aria-live': 'assertive' }, f.err ? [I('alert'), h('span', null, f.err)] : null);
    const valid = AS.mins(f.end) > AS.mins(f.start);
    const preview = valid ? AS.previewBlock({ clinicianId: c.id, date: f.date, start: f.start, end: f.end }) : [];
    const set = (patch) => { Object.assign(form, patch, { err: '' }); AS.render(); };

    const sel = (id, label, value, options, key) => h('div', { class: 'field' },
      h('label', { class: 'label', for: id }, label),
      h('select', { id, class: 'input', 'data-fk': id, onchange: (e) => { if (key === 'date') day = e.target.value; set({ [key]: e.target.value }); } },
        options.map(([v, text]) => h('option', { value: v, selected: v === value }, text))));

    const isToday = f.date === AS.todayISO();
    const quick = [
      isToday ? ['Next hour', () => { const d = defaultForm(f.date); set({ start: d.start, end: d.end }); }] : null,
      ['Morning', () => set({ start: '08:00', end: '13:00' })],
      ['Afternoon', () => set({ start: '14:00', end: '17:00' })],
      ['All day', () => set({ start: '08:00', end: '17:00' })],
    ].filter(Boolean);

    const running = c.services.filter((id) => AS.runsOn(AS.service(id), f.date));
    const services = running.map(svcName).join(' and ');
    let impact;
    if (!valid) impact = h('p', { class: 'field-msg err' }, I('alert'), h('span', null, 'End time must be after the start time.'));
    else if (!running.length) impact = h('div', { class: 'notice' }, I('info'), h('p', null, `None of your services run ${dayIn(f.date)}, so no bookings change. You can still block the time to show you are away.`));
    else {
      impact = h('div', { class: 'notice' + (preview.length ? ' notice-warn' : '') },
        I(preview.length ? 'alert' : 'info'),
        h('div', null,
          h('p', null, `Stops new bookings with you for ${services} ${dayIn(f.date)}, from ${fmtT(f.start)} to ${fmtT(f.end)}`),
          preview.length
            ? [h('p', { style: 'margin-top:6px' }, h('strong', null, `${preview.length} booked ${preview.length === 1 ? 'patient no longer fits' : 'patients no longer fit'}:`)),
              h('ul', { class: 'plain-list clin-affected' }, preview.map((a) => h('li', null, `${fmtT(a.time)} ${a.personName}${a.phone ? '' : ' (no phone)'}`)))]
            : h('p', { class: 'hint', style: 'margin-top:4px' }, 'No booked patients are affected.')));
    }

    const submit = h('button', { class: 'btn btn-primary', type: 'submit', disabled: !valid },
      I('clock'), valid ? `Block ${fmtT(f.start)} to ${fmtT(f.end)}` : 'Choose a valid time');

    const formEl = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const s = AS.mins(f.start), en = AS.mins(f.end);
        if (en <= s) return set({ err: 'End time must be after the start time.' });
        if (isToday) {
          const now = new Date();
          if (en <= now.getHours() * 60 + now.getMinutes()) { form.err = 'That time has already passed today. Choose a later time.'; return AS.render(); }
        }
        const clash = AS.blocksFor(c.id, f.date).find((b) => AS.mins(b.start) < en && AS.mins(b.end) > s);
        if (clash) { form.err = `This overlaps a block you already have (${fmtT(clash.start)} to ${fmtT(clash.end)}). Remove that block first, or choose another time.`; return AS.render(); }
        let r;
        try { r = await AS.act('addBlock', { clinicianId: c.id, date: f.date, start: f.start, end: f.end, reason: f.reason, notify: !!f.notify }); } catch (ex) { form.err = ex.message; AS.render(); return; }
        const b = r.block;
        const texted = r.texted;
        const moved = { length: r.moved };
        day = f.date;
        form = Object.assign(defaultForm(f.date), { clinicianId: c.id });
        let note = '';
        if (moved.length) note = texted.length ? ` ${texted.length} patient${texted.length === 1 ? ' was' : 's were'} asked in AfyaSlot to choose a new time.` : ` The front desk can see the ${moved.length} patient${moved.length === 1 ? '' : 's'} who need a new time.`;
        AS.toast(`Time blocked ${dayIn(b.date)}, ${fmtT(b.start)} to ${fmtT(b.end)}${note ? ' ' + note.trim() : ''}`, {
          icon: 'check', duration: 10000, countdown: true,
          action: { label: 'Undo', fn: async () => { try { await AS.act('removeBlock', { id: b.id, clearMove: texted }); AS.toast('Block removed.'); } catch (ex) { AS.fail(ex); } } },
        });
        AS.render();
      },
    },
    sel('blk-date', 'Day', f.date, days.map((d) => [d, dayLabel(d)]), 'date'),
    h('div', { class: 'quick', role: 'group', 'aria-label': 'Quick times' },
      quick.map(([label, fn]) => h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: fn }, label))),
    h('div', { class: 'grid-2' },
      sel('blk-start', 'From', f.start, QUARTERS.slice(0, -1).map((t) => [t, fmtT(t)]), 'start'),
      sel('blk-end', 'To', f.end, QUARTERS.slice(1).map((t) => [t, fmtT(t)]), 'end')),
    sel('blk-reason', 'Reason (staff only)', f.reason, REASONS.map((r) => [r, r]), 'reason'),
    impact,
    preview.length ? h('div', { class: 'check-row' },
      h('input', { type: 'checkbox', id: 'blk-notify', checked: f.notify, 'data-fk': 'blk-notify', onchange: (e) => { form.notify = e.target.checked; } }),
      h('label', { for: 'blk-notify' }, h('strong', null, 'Ask these patients to choose a new time'),
        h('span', { class: 'hint' }, 'They see a notice on their appointment in AfyaSlot. It does not say why.'))) : null,
    msg,
    submit);

    const upcoming = AS.state.blocks.filter((b) => b.clinicianId === c.id && b.date >= AS.todayISO())
      .sort((x, y) => (x.date === y.date ? AS.mins(x.start) - AS.mins(y.start) : x.date < y.date ? -1 : 1));

    return h('aside', { class: 'stack' },
      h('section', { class: 'card stack', 'aria-labelledby': 'blk-h' },
        h('div', null,
          h('h2', { class: 'h2', id: 'blk-h' }, 'Block time'),
          h('p', { class: 'hint' }, 'For emergencies, ward rounds or leave. Patients already waiting stay in the queue.')),
        formEl),
      h('section', { class: 'card stack', 'aria-labelledby': 'blks-h' },
        h('h2', { class: 'h3', id: 'blks-h' }, 'Your blocked times'),
        upcoming.length
          ? h('ul', { class: 'plain-list' }, upcoming.map((b) => h('li', { class: 'blk-item' },
            h('span', null, h('strong', null, `${dayLabel(b.date)}, ${fmtT(b.start)} to ${fmtT(b.end)}`), h('span', { class: 'hint' }, ` ${b.reason}`)),
            h('button', { class: 'btn btn-ghost btn-sm', type: 'button', 'aria-label': `Remove block on ${dayLabel(b.date)} from ${fmtT(b.start)}`, onclick: () => removeBlock(b) }, I('x'), 'Remove'))))
          : h('p', { class: 'hint' }, 'None.')));
  }
})();
