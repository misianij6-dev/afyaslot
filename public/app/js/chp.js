/* AfyaSlot: community health promoter view (FR-16, AR-06, ER-07).
   Book for neighbours who have no phone or cannot read, and keep track of those bookings. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});
  const svcName = (id) => AS.tx((AS.service(id) || {}).name, 'en');
  const STATUS = { booked: 'Booked', reminded: 'Reminder sent', 'checked-in': 'At the clinic', 'in-consultation': 'Being seen', completed: 'Seen', cancelled: 'Cancelled', 'no-show': 'Missed' };

  S.chp = () => {
    const mine = AS.state.appts.filter((a) => a.bookedByAccount === AS.session.accountId);
    const today = AS.todayISO();
    const upcoming = mine.filter((a) => a.date >= today && !['cancelled', 'completed', 'no-show'].includes(a.status)).sort((x, y) => AS.when(x) - AS.when(y));
    const past = mine.filter((a) => !upcoming.includes(a)).sort((x, y) => AS.when(y) - AS.when(x));

    const row = (a) => h('li', { class: 'chp-row' },
      h('div', { class: 'chp-when' }, h('strong', null, a.date === today ? 'Today' : AS.fmtDate(a.date, 'en')), h('span', null, AS.fmtTime(a.time, 'en'))),
      h('div', null,
        h('p', { class: 'sched-name' }, a.personName),
        h('p', { class: 'hint' }, `${svcName(a.serviceId)}. Ref ${a.ref}. ${a.phone ? 'SMS to ' + AS.fmtPhone(a.phone) : 'No phone: give them the reference on paper'}.`),
        h('div', { class: 'tags' }, h('span', { class: 'tag' }, STATUS[a.status] || a.status))),
      upcoming.includes(a) && AS.canChange(a)
        ? h('button', {
          class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button',
          onclick: async () => {
            const ok = await AS.confirm({ title: `Cancel ${a.personName}'s appointment on ${AS.fmtWhen(a.date, a.time, 'en')}?`, body: 'Only do this if they asked you to. The time will be offered to someone else.', ok: 'Cancel appointment', cancel: 'Keep appointment', danger: true });
            if (!ok) return;
            try { await AS.act('cancel', { id: a.id, notify: true }); AS.toast('Appointment cancelled.', { icon: 'check' }); } catch (e) { AS.fail(e); }
          },
        }, I('x'), 'Cancel')
        : null);

    return h('div', { class: 'staff' },
      AS.staffHeader('Community bookings'),
      h('div', { class: 'chp-grid' },
        h('section', { class: 'card stack chp-intro', 'aria-labelledby': 'chp-h' },
          h('h2', { class: 'h2', id: 'chp-h' }, 'Book for someone in your community'),
          h('p', null, 'For neighbours who have no phone, cannot read, or find booking hard. They join the same queue as everyone else.'),
          h('ol', { class: 'steps' },
            h('li', null, 'Explain what you are booking and ask if they agree.'),
            h('li', null, 'Choose the service, day and time with them.'),
            h('li', null, 'Give them the reference. If they have a phone, they also get an SMS.')),
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => AS.assistedDialog() }, I('calplus'), 'Book an appointment'),
          h('p', { class: 'hint' }, 'AfyaSlot records that you made the booking and that the patient agreed (ER-07).')),
        h('section', { class: 'card stack', 'aria-labelledby': 'chp-list-h' },
          h('h2', { class: 'h2', id: 'chp-list-h' }, 'Coming up'),
          upcoming.length ? h('ol', { class: 'sched' }, upcoming.map(row)) : h('p', { class: 'desk-empty' }, 'No upcoming appointments you booked.'),
          past.length ? [h('h3', { class: 'h3' }, 'Earlier'), h('ol', { class: 'sched' }, past.slice(0, 10).map(row))] : null)));
  };
})();
