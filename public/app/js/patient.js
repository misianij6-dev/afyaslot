/* AfyaSlot — patient screens S1–S10 (Alternative A: guided mobile web app). */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, t = AS.t, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  /* ---------- booking flow state (kept per tab, survives reloads and errors) ---------- */
  const FLOW_KEY = 'afyaslot.flow';
  try { AS.flow = JSON.parse(sessionStorage.getItem(FLOW_KEY) || 'null') || {}; } catch (e) { AS.flow = {}; }
  AS.setFlow = (patch) => { AS.flow = Object.assign({}, AS.flow, patch); sessionStorage.setItem(FLOW_KEY, JSON.stringify(AS.flow)); };
  AS.resetFlow = (init) => { const keep = { otp: AS.flow.otp, after: AS.flow.after }; AS.flow = Object.assign(keep, init || {}); sessionStorage.setItem(FLOW_KEY, JSON.stringify(AS.flow)); };

  const first = (name) => (name || '').split(' ')[0];
  const age = (yob) => new Date().getFullYear() - Number(yob);
  const relLabel = (p) => t('rel_' + (p.relation || 'other'));
  const svcName = (id) => AS.tx((AS.service(id) || {}).name);
  const daysText = (svc) => svc.days.map((d) => (AS.lang() === 'sw' ? AS.dayFull(d) : AS.dayShort(d))).join(', ');
  const personLabel = (a) => (a.personId === 'self' ? t('me') : a.personName);

  /* ---------- shared chrome ---------- */
  function langBtn() {
    const target = AS.lang() === 'en' ? 'sw' : 'en';
    return h('button', {
      class: 'chip-btn', type: 'button', 'aria-label': t('lang_aria'), lang: target,
      onclick: () => { AS.setPref('lang', target); AS.render(); },
    }, I('globe'), t('lang_target'));
  }

  AS.brand = () => h('span', { class: 'brand' },
    h('img', { src: AS.asset('/assets/brand/afyaslot-lockup.svg'), alt: 'AfyaSlot', width: 117, height: 32 }));

  /** Named steps, so people see what is done and what comes next (feedforward), not just "2 of 4". */
  function progress(step) {
    if (!step) return null;
    const [n, total] = step;
    const names = total === 4 ? [t('r_who'), t('r_service'), t('r_when'), t('step_review')] : [t('r_when'), t('step_review')];
    return h('nav', { class: 'stepper', 'aria-label': t('step', { n, total }) },
      h('ol', null, names.map((name, i) => {
        const state = i + 1 < n ? 'done' : i + 1 === n ? 'now' : 'todo';
        return h('li', { class: 'stepper-' + state, 'aria-current': state === 'now' ? 'step' : null },
          h('span', { class: 'stepper-dot', 'aria-hidden': 'true' }, state === 'done' ? I('check') : String(i + 1)),
          h('span', { class: 'stepper-name' }, name));
      })));
  }

  function summaryBar() {
    const f = AS.flow;
    const me = AS.me();
    const items = [];
    if (f.personId && me) {
      const p = AS.person(me.phone, f.personId);
      if (p) items.push(['user', t('r_who'), f.personId === 'self' ? t('me') : p.name]);
    }
    if (f.serviceId) items.push(['door', t('r_service'), svcName(f.serviceId)]);
    if (f.date && f.time) items.push(['clock', t('r_when'), AS.fmtWhen(f.date, f.time)]);
    if (!items.length) return null;
    return h('div', { class: 'summary', 'aria-label': t('review_title') },
      items.map(([ic, label, val]) => h('span', { class: 'summary-item' }, I(ic), AS.vh(label + ': '), val)));
  }

  function nav(active) {
    const items = [['home', 'home', 'nav_home'], ['appointments', 'calendar', 'nav_appts'], ['family', 'users', 'nav_family'], ['help', 'help', 'nav_help']];
    return h('nav', { class: 'bottomnav', 'aria-label': 'AfyaSlot' },
      items.map(([r, ic, k]) => h('a', { href: '#/' + r, class: 'nav-item', 'aria-current': active === r ? 'page' : null }, I(ic), h('span', null, t(k)))));
  }

  const emergency = () => h('p', { class: 'emergency' }, I('alert'), h('span', null, t('emergency')));

  /** Every patient screen: top bar (back, language, help), progress, summary, content, dock. */
  AS.shell = function (o) {
    // A slim app bar that stays put while the page scrolls; the page title sits below it.
    const top = h('header', { class: 'topbar' },
      h('div', { class: 'topbar-row' },
        o.back ? h('a', { class: 'back-btn', href: '#/' + o.back }, I('back'), t('back')) : AS.brand(),
        h('div', { class: 'top-actions' },
          langBtn(),
          // top-level screens: Help is already a tab, so the phone gets the Menu (the sidebar) here instead
          o.nav ? AS.menuButton('chip-btn menu-chip')
            : o.hideHelp ? null : h('a', { class: 'chip-btn', href: '#/help' }, I('help'), t('help')))));
    const head = o.title || o.lead ? h('div', { class: 'page-head' },
      o.title ? h('h1', { class: 'title' }, o.title) : null,
      o.lead ? h('p', { class: 'lead' }, o.lead) : null) : null;
    return h('div', { class: 'screen' + (o.tone ? ' tone-' + o.tone : '') },
      top,
      AS.isOffline() ? h('p', { class: 'offline', role: 'status' }, I('wifiOff'), t('offline')) : null,
      head,
      progress(o.step),
      o.summary ? summaryBar() : null,
      h('main', { class: 'content', id: 'main' }, o.body),
      emergency(),
      o.dock || o.nav ? h('div', { class: 'dock' },
        o.dock ? h('div', { class: 'dock-actions' }, o.dock) : null,
        o.nav ? nav(o.nav) : null) : null);
  };

  function field({ id, label, hint, input, msg }) {
    return h('div', { class: 'field' },
      h('label', { class: 'label', for: id }, label),
      hint ? h('p', { class: 'hint', id: id + '-hint' }, hint) : null,
      input,
      msg || h('p', { class: 'field-msg', id: id + '-msg', 'aria-live': 'polite' }));
  }
  function setMsg(el, kind, text) {
    el.className = 'field-msg' + (kind ? ' ' + kind : '');
    el.replaceChildren(...(text ? [I(kind === 'ok' ? 'check' : 'alert'), h('span', null, text)] : []));
  }

  function statusPill(a) {
    const icons = { booked: 'check', reminded: 'msg', 'checked-in': 'ticket', 'in-consultation': 'door', completed: 'check', cancelled: 'x', 'no-show': 'x', pending: 'hourglass' };
    return h('span', { class: 'pill pill-' + a.status }, I(icons[a.status] || 'info'), t('st_' + a.status));
  }

  /* ---------- appointment card (used on Home and Appointments) ---------- */
  async function cancelFlow(a) {
    const ok = await AS.confirm({
      title: t('cancel_q', { when: AS.fmtWhen(a.date, a.time) }), body: t('cancel_body'),
      ok: t('cancel_appt'), cancel: t('keep'), danger: true,
    });
    if (!ok) return;
    try { await AS.act('cancel', { id: a.id }); } catch (e) { AS.fail(e); return; }
    AS.render();
    AS.toast(t('cancelled_toast'), {
      duration: 10000, countdown: true,
      action: { label: t('undo'), fn: async () => { try { await AS.act('undoCancel', { id: a.id }); AS.render(); AS.toast(t('restored'), { icon: 'check' }); } catch (e) { AS.fail(e); } } },
    });
  }

  function apptCard(a) {
    const isToday = a.date === AS.todayISO();
    const active = ['booked', 'reminded', 'checked-in', 'in-consultation', 'pending'].includes(a.status);
    let queueLine = null;
    if (isToday && active) {
      const pos = a.status === 'checked-in' ? AS.position(a) : null;
      const text = a.status === 'in-consultation' ? t('queue_turn', { room: a.room })
        : pos ? t('queue_in', { pos: AS.ordinal(pos), min: AS.waitMinutes(pos) }) : t('queue_out');
      queueLine = h('a', { class: 'queue-line', href: '#/queue?id=' + a.id }, I('ticket'), h('span', null, text), I('next'));
    }
    const actions = [];
    if (active && AS.canChange(a)) {
      actions.push(h('a', { class: 'btn btn-secondary btn-sm', href: '#/reschedule?id=' + a.id }, I('calendar'), t('reschedule')));
      actions.push(h('button', { class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button', onclick: () => cancelFlow(a) }, I('x'), t('cancel_appt')));
    }
    return h('article', { class: 'appt-card' + (isToday && active ? ' is-today' : '') },
      h('div', { class: 'appt-top' },
        h('div', { class: 'appt-when' },
          h('span', { class: 'appt-day' }, AS.fmtDay(a.date)),
          h('span', { class: 'appt-time' }, AS.fmtTime(a.time))),
        statusPill(a)),
      h('h3', { class: 'appt-svc' }, svcName(a.serviceId)),
      h('p', { class: 'appt-meta' }, t('for_person', { name: personLabel(a) }), h('span', { class: 'sep', 'aria-hidden': 'true' }), t('ref'), ' ', h('strong', { class: 'ref' }, a.ref)),
      a.needsMove && active ? h('p', { class: 'notice notice-warn', role: 'status' }, I('alert'),
        h('span', null, AS.canChange(a) ? t('needs_move') : t('needs_move_call', { phone: AS.CLINIC.phone }))) : null,
      queueLine,
      actions.length ? h('div', { class: 'appt-actions' }, actions) : null,
      active && !AS.canChange(a) && ['booked', 'reminded'].includes(a.status)
        ? h('p', { class: 'hint' }, t('change_closed', { phone: AS.CLINIC.phone })) : null);
  }

  /* ---------- S3 Home ---------- */
  S.home = () => {
    const me = AS.me();
    const up = AS.upcoming(me.phone);
    const again = AS.bookAgain(me.phone);
    return AS.shell({
      title: t('hello', { name: first(me.name) }), nav: 'home',
      body: [
        h('section', { class: 'section', 'aria-labelledby': 'next-h' },
          h('h2', { id: 'next-h', class: 'h2' }, t('next_appt')),
          up.length ? apptCard(up[0]) : h('div', { class: 'empty' }, I('calendar'), h('p', null, t('no_upcoming'))),
          up.length > 1 ? h('a', { class: 'more-link', href: '#/appointments' }, t('see_all'), ` (${up.length})`) : null),
        again.length ? h('section', { class: 'section', 'aria-labelledby': 'again-h' },
          h('h2', { id: 'again-h', class: 'h2' }, t('book_again')),
          h('div', { class: 'shortcut-list' }, again.map((x) => {
            const p = AS.person(me.phone, x.personId);
            return h('a', { class: 'shortcut', href: `#/book?person=${x.personId}&service=${x.serviceId}` },
              I('refresh'), h('span', null, t('book_again_for', { service: svcName(x.serviceId), person: x.personId === 'self' ? t('me') : p.name })), I('next'));
          }))) : null,
        // usability finding (task 4): costs and SHA cover were only reachable through Help
        h('div', { class: 'link-list' },
          h('a', { class: 'link-row', href: '#/services?from=home' }, I('door'), h('span', null, t('services_info')), I('next'))),
      ],
      dock: h('a', { class: 'btn btn-primary', href: '#/book' }, I('plus'), t('book_cta')),
    });
  };

  /* ---------- Appointments list ---------- */
  S.appointments = (p) => {
    const me = AS.me();
    const tab = p.tab === 'past' ? 'past' : 'upcoming';
    const list = tab === 'past' ? AS.past(me.phone) : AS.upcoming(me.phone);
    return AS.shell({
      title: t('appts_title'), nav: 'appointments',
      body: [
        h('div', { class: 'segmented', role: 'navigation', 'aria-label': t('appts_title') },
          h('a', { href: '#/appointments', 'aria-current': tab === 'upcoming' ? 'page' : null }, t('upcoming')),
          h('a', { href: '#/appointments?tab=past', 'aria-current': tab === 'past' ? 'page' : null }, t('past'))),
        list.length ? h('div', { class: 'stack' }, list.map(apptCard))
          : h('div', { class: 'empty' }, I('calendar'), h('p', null, tab === 'past' ? t('no_past') : t('no_upcoming'))),
      ],
      dock: h('a', { class: 'btn btn-primary', href: '#/book' }, I('plus'), t('book_cta')),
    });
  };

  /* ---------- booking entry points ---------- */
  S.book = (p) => {
    const me = AS.me();
    if (p.person && p.service && AS.person(me.phone, p.person) && AS.service(p.service)) {
      AS.resetFlow({ mode: 'new', personId: p.person, serviceId: p.service, again: true });
      AS.go('book/time');
    } else {
      AS.resetFlow({ mode: 'new', personId: 'self' });
      AS.go('book/who');
    }
    return null;
  };
  S.reschedule = (p) => {
    const a = AS.appt(p.id);
    if (!a || !AS.canChange(a)) { AS.go('appointments'); return null; }
    AS.resetFlow({ mode: 'reschedule', apptId: a.id, personId: a.personId, serviceId: a.serviceId, date: a.date, time: null });
    AS.go('book/time');
    return null;
  };
  const isRes = () => AS.flow.mode === 'reschedule';
  const stepOf = (n) => (isRes() ? [n - 2, 2] : [n, 4]);

  /* ---------- S4 Who is it for? ---------- */
  S['book/who'] = () => {
    const me = AS.me();
    const persons = AS.personsFor(me.phone);
    const chosen = AS.flow.personId || 'self';
    return AS.shell({
      back: 'home', step: [1, 4], title: t('who_title'), summary: true,
      body: h('div', { class: 'stack' },
        persons.map((p) => h('button', {
          class: 'choice', type: 'button', 'aria-pressed': String(chosen === p.id), 'data-fk': 'who-' + p.id,
          onclick: () => { AS.setFlow({ personId: p.id }); AS.go('book/service'); },
        },
        I(p.id === 'self' ? 'user' : 'users'),
        h('span', { class: 'choice-text' },
          h('strong', null, p.id === 'self' ? t('me_name', { name: p.name }) : p.name),
          p.id !== 'self' ? h('span', null, relLabel(p) + (p.yob ? ', ' + t('age_years', { n: age(p.yob) }) : '')) : null),
        I('next', 'choice-go'))),
        AS.people(me.phone).length < AS.MAX_FAMILY
          ? h('a', { class: 'choice choice-add', href: '#/family/add?return=book/who' }, I('plus'), h('span', { class: 'choice-text' }, h('strong', null, t('add_family'))))
          : h('p', { class: 'hint' }, t('family_max'))),
    });
  };

  /* ---------- S5 Choose service ---------- */
  function shaBadge(sha) {
    const map = { covered: ['shield', 'sha_covered'], partial: ['shieldHalf', 'sha_partial'], none: ['shieldOff', 'sha_none'] };
    const [ic, key] = map[sha] || map.none;
    return h('span', { class: 'sha sha-' + sha }, I(ic), t(key));
  }
  AS.serviceCard = function (svc, choose) {
    const info = [
      h('span', { class: 'svc-line' }, I('calendar'), AS.vh(t('days_hidden') + ' '), daysText(svc)),
      h('span', { class: 'svc-line' }, I('coin'), AS.vh(t('cost_hidden') + ' '), AS.tx(svc.cost)),
      shaBadge(svc.sha),
    ];
    const head = choose
      ? h('button', { class: 'svc-main', type: 'button', onclick: choose, 'data-fk': 'svc-' + svc.id, 'aria-pressed': String(AS.flow.serviceId === svc.id) },
        h('span', { class: 'svc-name' }, AS.tx(svc.name)), h('span', { class: 'svc-sub' }, AS.tx(svc.sub)), info, I('next', 'svc-go'))
      : h('div', { class: 'svc-main' }, h('h2', { class: 'svc-name' }, AS.tx(svc.name)), h('span', { class: 'svc-sub' }, AS.tx(svc.sub)), info);
    return h('article', { class: 'svc-card' },
      head,
      h('details', { class: 'svc-more' },
        h('summary', null, I('bag'), t('what_to_bring')),
        h('p', null, AS.tx(svc.bring)),
        h('p', { class: 'hint' }, t('sha_note'))));
  };

  S['book/service'] = () => {
    if (!AS.flow.personId) { AS.go('book/who'); return null; }
    return AS.shell({
      back: 'book/who', step: [2, 4], title: t('svc_title'), summary: true,
      body: h('div', { class: 'stack' }, AS.services().map((svc) => AS.serviceCard(svc, () => {
        AS.setFlow({ serviceId: svc.id, date: null, time: null, taken: null });
        AS.go('book/time');
      }))),
    });
  };

  /* ---------- S6 Choose day and time (+ S6-E slot taken) ---------- */
  S['book/time'] = () => {
    const f = AS.flow;
    if (!f.serviceId || !f.personId) { AS.go('book/service'); return null; }
    const svc = AS.service(f.serviceId);
    const except = isRes() ? f.apptId : undefined;
    const days = AS.daysFor(svc, 14, except);
    const back = isRes() ? 'appointments' : f.again ? 'home' : 'book/service';
    if (!days.length) {
      return AS.shell({ back, step: stepOf(3), title: t('time_title'), summary: true,
        body: h('div', { class: 'notice' }, I('info'), h('p', null, t('no_days', { phone: AS.CLINIC.phone }))) });
    }
    let date = f.date && days.some((d) => d.date === f.date) ? f.date : (days.find((d) => d.free > 0) || days[0]).date;
    if (date !== f.date) AS.setFlow({ date });
    const slots = AS.slotsFor(svc, date, except);
    const day = days.find((d) => d.date === date);
    const today = AS.todayISO();

    const pickSlot = (d, tm) => { AS.setFlow({ date: d, time: tm, taken: null }); AS.render(); };

    const strip = h('div', { class: 'daystrip', role: 'group', 'aria-label': t('day_label') },
      days.map((d) => {
        const dt = AS.fromISO(d.date);
        return h('button', {
          type: 'button', class: 'day', 'aria-pressed': String(d.date === date), 'data-fk': 'day-' + d.date,
          'aria-label': `${AS.fmtDate(d.date)}, ${d.free ? t('free_n', { n: d.free }) : t('full')}`,
          onclick: () => { AS.setFlow({ date: d.date, time: null, taken: null }); AS.render(); },
        },
        h('span', { class: 'day-name' }, d.date === today ? t('today') : AS.lang() === 'sw' ? AS.dayFull(dt.getDay()) : AS.dayShort(dt.getDay())),
        h('span', { class: 'day-num' }, AS.fmtDate(d.date).split(' ').slice(1).join(' ')),
        h('span', { class: 'day-free' + (d.free ? '' : ' is-full') }, d.free ? t('free_n', { n: d.free }) : t('full')));
      }));

    const chip = (s) => h('button', {
      type: 'button', class: 'slot', disabled: s.state === 'full', 'aria-pressed': String(f.time === s.time),
      'data-fk': 'slot-' + s.time, 'aria-label': AS.fmtTime(s.time) + (s.state === 'full' ? ', ' + t('full') : ''),
      onclick: () => pickSlot(date, s.time),
    },
    h('span', { class: 'slot-time' }, AS.fmtTime(s.time, null, { bare: true })),
    s.state === 'full' ? h('span', { class: 'slot-state' }, t('full')) : f.time === s.time ? I('check') : null);

    const group = (part, label) => {
      const list = slots.filter((s) => s.part === part);
      if (!list.length) return null;
      return h('section', { class: 'slot-group', 'aria-labelledby': 'grp-' + part },
        h('h2', { class: 'slot-head', id: 'grp-' + part }, label),
        h('div', { class: 'slots' }, list.map(chip)));
    };

    let takenBox = null;
    if (f.taken) {
      const alts = AS.nextFree(svc, f.taken.date, f.taken.time, 3, except);
      takenBox = h('div', { class: 'alert alert-error', role: 'alert', tabindex: '-1', id: 'taken' },
        h('p', { class: 'alert-title' }, I('alert'), t('slot_taken', { time: AS.fmtTime(f.taken.time) })),
        h('div', { class: 'slots' }, alts.map((x) => h('button', {
          type: 'button', class: 'slot slot-wide', 'data-fk': `alt-${x.date}-${x.time}`,
          onclick: () => pickSlot(x.date, x.time),
        }, h('span', { class: 'slot-time' }, x.date === f.taken.date ? AS.fmtTime(x.time) : AS.fmtWhen(x.date, x.time))))));
    }

    let fullBox = null;
    if (!day.free) {
      const nextDay = days.find((d) => d.date > date && d.free > 0);
      fullBox = h('div', { class: 'notice' },
        h('p', null, I('info'), t('day_full_msg', { day: AS.fmtDate(date) })),
        h('div', { class: 'stack-sm' },
          nextDay ? h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { AS.setFlow({ date: nextDay.date, time: null }); AS.render(); } }, t('next_free_day'), ` (${AS.fmtDate(nextDay.date)})`) : null));
    }

    const cont = f.time
      ? h('button', {
        class: 'btn btn-primary', type: 'button', 'data-fk': 'continue',
        onclick: async (ev) => {
          let check = { ok: true };
          if (!AS.isOffline()) {
            ev.currentTarget.setAttribute('aria-busy', 'true');
            try { check = await AS.act('checkSlot', { serviceId: svc.id, date, time: f.time, exceptId: except }); } catch (e) { AS.fail(e); AS.render(); return; }
          }
          if (check.taken) {
            AS.setFlow({ taken: { date, time: f.time }, time: null });
            AS.render();
            const box = document.getElementById('taken');
            if (box) box.focus();
            AS.vibrate(120);
            return;
          }
          AS.go('book/review');
        },
      }, t('continue_with', { when: AS.fmtWhen(date, f.time) }))
      : h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, t('choose_time_first'));

    return AS.shell({
      back, step: stepOf(3), title: t('time_title'), summary: true,
      body: [
        strip,
        takenBox,
        fullBox,
        date === today && slots.length < AS.slotTimes(svc).length ? h('p', { class: 'hint' }, t('past_hidden')) : null,
        day.free ? [group('am', t('morning')), group('pm', t('afternoon'))] : null,
        day.free && !slots.length ? h('p', { class: 'hint' }, t('no_slots')) : null,
      ],
      dock: cont,
    });
  };

  /* ---------- S7 Review and confirm ---------- */
  S['book/review'] = () => {
    const f = AS.flow;
    if (!f.time || !f.date || !f.serviceId) { AS.go('book/time'); return null; }
    const me = AS.me();
    const svc = AS.service(f.serviceId);
    const person = AS.person(me.phone, f.personId);
    const res = isRes();

    const row = (label, value, href, extra) => h('div', { class: 'review-row' },
      h('dt', null, label),
      h('dd', null, h('span', { class: 'review-val' }, value, extra || null),
        href ? h('a', { class: 'change-link', href: '#/' + href, 'aria-label': t('change_x', { what: label.toLowerCase() }) }, t('change')) : null));

    const counter = h('p', { class: 'hint', id: 'reason-count', 'aria-live': 'polite' }, t('chars', { n: (f.reason || '').length }));
    const reason = h('textarea', {
      id: 'reason', class: 'input', rows: 3, maxlength: 200, 'data-fk': 'reason', 'aria-describedby': 'reason-hint reason-count',
      oninput: (e) => { AS.setFlow({ reason: e.target.value }); counter.textContent = t('chars', { n: e.target.value.length }); },
    }, f.reason || '');

    const consentErr = h('p', { class: 'field-msg', id: 'consent-err', 'aria-live': 'assertive' });
    const consent = h('input', {
      type: 'checkbox', id: 'consent', checked: !!f.consent, 'aria-describedby': 'consent-err', 'data-fk': 'consent',
      onchange: (e) => { AS.setFlow({ consent: e.target.checked }); if (e.target.checked) setMsg(consentErr, '', ''); },
    });

    const confirmBtn = h('button', {
      class: 'btn btn-primary', type: 'button',
      onclick: async () => {
        if (!res && !AS.flow.consent) { setMsg(consentErr, 'err', t('consent_err')); consent.focus(); return; }
        const args = { personId: f.personId, serviceId: f.serviceId, date: f.date, time: f.time, reason: f.reason || '', consent: true };
        if (!res && AS.isOffline()) {
          AS.queueBooking(args);
          AS.resetFlow({ doneMode: 'pending', pendingDraft: Object.assign({ personName: f.personId === 'self' ? me.name : person.name }, args) });
          AS.go('book/done');
          return;
        }
        AS.busy(confirmBtn, t('confirming'));
        let a;
        try {
          a = res ? await AS.act('reschedule', { id: f.apptId, date: f.date, time: f.time }) : await AS.act('book', args);
        } catch (e) {
          if (e.code === 'taken') { AS.setFlow({ taken: { date: f.date, time: f.time }, time: null }); AS.go('book/time'); return; }
          AS.fail(e);
          AS.render();
          return;
        }
        AS.resetFlow({ doneId: a.id, doneMode: res ? 'moved' : 'new' });
        AS.go('book/done');
      },
    }, t(res ? 'move_to' : 'confirm_for', { when: AS.fmtWhen(f.date, f.time) }));

    return AS.shell({
      back: 'book/time', step: stepOf(4), title: t('review_title'),
      body: [
        h('dl', { class: 'review' },
          row(t('r_who'), f.personId === 'self' ? t('me_name', { name: me.name }) : person.name, res ? null : 'book/who'),
          row(t('r_service'), AS.tx(svc.name), res ? null : 'book/service'),
          row(t('r_when'), AS.fmtWhen(f.date, f.time), 'book/time',
            AS.lang() === 'sw' ? h('span', { class: 'review-sub' }, AS.swSpoken(f.time)) : null),
          row(t('r_where'), AS.CLINIC.name, null, h('span', { class: 'review-sub' }, AS.tx(AS.CLINIC.address))),
          row(t('r_cost'), AS.tx(svc.cost), null, h('span', { class: 'review-sub' }, t('booking_free')))),
        h('p', { class: 'notice notice-quiet' }, I('clock'), t('arrive_early')),
        res ? null : h('details', { class: 'more', open: !!f.reason },
          h('summary', null, t('more_details')),
          h('div', { class: 'field' },
            h('label', { class: 'label', for: 'reason' }, t('reason_label')),
            h('p', { class: 'hint', id: 'reason-hint' }, t('reason_hint')),
            reason, counter)),
        res ? null : h('div', { class: 'consent' },
          h('div', { class: 'check-row' }, consent, h('label', { for: 'consent' }, t('consent', { clinic: AS.CLINIC.name }))),
          consentErr,
          h('a', { href: '#/help?faq=7', class: 'small-link' }, t('data_link'))),
      ],
      dock: confirmBtn,
    });
  };

  /* ---------- S8 Confirmation ---------- */
  S['book/done'] = () => {
    const draft = AS.flow.doneMode === 'pending' ? AS.flow.pendingDraft : null;
    const a = draft ? Object.assign({ status: 'pending', phone: AS.me().phone }, draft) : AS.appt(AS.flow.doneId);
    if (!a) { AS.go('home'); return null; }
    const pending = a.status === 'pending';
    if (!AS.flow.vibrated) { AS.vibrate(pending ? 80 : [60, 40, 60]); AS.setFlow({ vibrated: true }); }
    const svc = AS.service(a.serviceId);
    return AS.shell({
      tone: pending ? 'pending' : 'success',
      body: [
        h('div', { class: 'done-hero' },
          h('div', { class: 'done-tick' }, I(pending ? 'hourglass' : 'check')),
          h('h1', { class: 'title' }, pending ? t('done_pending') : AS.flow.doneMode === 'moved' ? t('done_moved') : t('done_title')),
          pending ? h('p', { class: 'lead' }, t('done_pending_lead')) : null),
        pending ? null : h('div', { class: 'ref-box' },
          h('span', { class: 'ref-label' }, t('ref_label')),
          h('span', { class: 'ref-big' }, a.ref)),
        h('dl', { class: 'review' },
          h('div', { class: 'review-row' }, h('dt', null, t('r_when')), h('dd', null, h('span', { class: 'review-val' }, AS.fmtWhen(a.date, a.time),
            AS.lang() === 'sw' ? h('span', { class: 'review-sub' }, AS.swSpoken(a.time)) : null))),
          h('div', { class: 'review-row' }, h('dt', null, t('r_service')), h('dd', null, h('span', { class: 'review-val' }, AS.tx(svc.name)))),
          h('div', { class: 'review-row' }, h('dt', null, t('r_who')), h('dd', null, h('span', { class: 'review-val' }, a.personName))),
          h('div', { class: 'review-row' }, h('dt', null, t('r_where')), h('dd', null, h('span', { class: 'review-val' }, AS.CLINIC.name)))),
        h('p', { class: 'notice notice-quiet' }, I('clock'), t('arrive_early')),
        h('p', { class: 'notice notice-quiet' }, I('bag'), h('span', null, h('strong', null, t('what_to_bring') + ': '), AS.tx(svc.bring))),
        pending ? null : h('p', { class: 'notice notice-quiet' }, I('calendar'), h('span', null, t('saved_note'))),
        h('div', { class: 'btn-row' },
          pending ? null : h('button', { class: 'btn btn-secondary', type: 'button', onclick: () => AS.downloadIcs(a) }, I('calplus'), t('add_calendar')),
          h('a', { class: 'btn btn-secondary', href: AS.CLINIC.maps, target: '_blank', rel: 'noopener' }, I('pin'), t('directions'))),
      ],
      dock: h('a', { class: 'btn btn-primary', href: '#/home' }, t('done_btn')),
    });
  };

  /* ---------- S9 On the day: queue status ---------- */
  S.queue = (p) => {
    const me = AS.me();
    const today = AS.todayISO();
    const a = p.id ? AS.appt(p.id) : AS.upcoming(me.phone).find((x) => x.date === today);
    AS.every(15000, AS.render);
    const updated = h('p', { class: 'hint center' }, I('refresh'), t('q_updated', { time: AS.fmtClock(new Date()) }));
    if (!a || a.date !== today || a.ownerPhone !== me.phone) {
      return AS.shell({ back: 'home', title: t('queue_title'), nav: 'home',
        body: h('div', { class: 'empty' }, I('ticket'), h('p', null, t('q_none'))),
        dock: h('a', { class: 'btn btn-primary', href: '#/book' }, I('plus'), t('book_cta')) });
    }
    let body;
    if (a.status === 'checked-in') {
      const pos = AS.position(a);
      const ahead = Math.min(pos - 1, 8);
      body = [
        h('div', { class: 'qticket', role: 'group', 'aria-label': t('q_ticket', { t: a.ticket }) },
          h('span', { class: 'qticket-no' }, t('q_ticket', { t: a.ticket })),
          h('span', { class: 'qticket-pos', 'aria-hidden': 'true' }, AS.lang() === 'sw' ? `wa ${pos}` : AS.ordinal(pos)),
          h('p', { class: 'qticket-text' }, pos === 1 ? t('q_next') : t('queue_in', { pos: AS.ordinal(pos), min: AS.waitMinutes(pos) })),
          h('div', { class: 'qline', 'aria-hidden': 'true' },
            Array.from({ length: ahead }, () => h('span', { class: 'qdot' })),
            h('span', { class: 'qdot is-you' }, t('me')))),
        updated,
      ];
    } else if (a.status === 'in-consultation') {
      body = [h('div', { class: 'qticket is-turn' },
        h('span', { class: 'qticket-no' }, t('q_ticket', { t: a.ticket })),
        h('span', { class: 'qticket-pos' }, String(a.room)),
        h('p', { class: 'qticket-text' }, t('queue_turn', { room: a.room })))];
    } else if (a.status === 'completed') {
      body = [h('div', { class: 'empty' }, I('check'), h('p', null, t('q_done')))];
    } else {
      body = [
        h('p', { class: 'lead' }, t('q_not_in')),
        h('div', { class: 'ref-box' }, h('span', { class: 'ref-label' }, t('ref_label')), h('span', { class: 'ref-big' }, a.ref)),
        h('p', { class: 'notice notice-quiet' }, I('clock'), t('q_your_time', { time: AS.fmtTime(a.time) })),
        h('p', { class: 'notice notice-quiet' }, I('users'), t('q_waiting_now', { n: AS.waiting().length })),
        a.lateBy ? h('p', { class: 'field-msg ok' }, I('check'), t('late_sent')) : null,
        updated,
      ];
    }
    const canLate = ['booked', 'reminded'].includes(a.status);
    return AS.shell({
      back: 'home', title: t('queue_title'), nav: 'home', body,
      dock: canLate ? h('button', { class: 'btn btn-secondary', type: 'button', onclick: () => lateDialog(a) }, I('clock'), t('late_q')) : null,
    });
  };

  function lateDialog(a) {
    const m = AS.modal(t('late_q'), h('div', { class: 'stack' },
      h('p', { class: 'hint' }, t('late_note')),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: async () => { try { await AS.act('markLate', { id: a.id }); m.close(); AS.toast(t('late_sent'), { icon: 'check' }); AS.render(); } catch (e) { AS.fail(e); } } }, t('late_15')),
      AS.canChange(a) ? h('a', { class: 'btn btn-secondary', href: '#/reschedule?id=' + a.id, onclick: () => m.close() }, I('calendar'), t('reschedule')) : null,
      h('button', { class: 'btn btn-ghost btn-danger-text', type: 'button', onclick: () => { m.close(); cancelFlow(a); } }, I('x'), t('cancel_appt'))));
  }

  /* ---------- Family and account ---------- */
  S.family = () => {
    const me = AS.me();
    const people = AS.people(me.phone);
    const seg = (key, options) => h('div', { class: 'segmented', role: 'group', 'aria-label': t(key) },
      options.map(([label, on, fn, lang]) => h('button', { type: 'button', 'aria-pressed': String(on), lang, onclick: fn }, label)));
    return AS.shell({
      title: t('family_title'), lead: t('family_lead'), nav: 'family',
      body: [
        h('ul', { class: 'people' },
          h('li', { class: 'person' }, I('user'), h('span', { class: 'person-text' }, h('strong', null, t('me_name', { name: me.name })), h('span', null, AS.fmtPhone(me.phone)))),
          people.map((p) => h('li', { class: 'person' }, I('users'),
            h('span', { class: 'person-text' }, h('strong', null, p.name), h('span', null, relLabel(p) + (p.yob ? ', ' + t('age_years', { n: age(p.yob) }) : ''))),
            h('button', {
              class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button', 'aria-label': `${t('remove')} ${p.name}`,
              onclick: async () => {
                if (await AS.confirm({ title: t('remove_q', { name: p.name }), ok: t('remove'), cancel: t('close'), danger: true })) {
                  try { await AS.act('removePerson', { id: p.id }); AS.render(); AS.toast(t('removed', { name: p.name })); } catch (e) { AS.fail(e); }
                }
              },
            }, t('remove'))))),
        people.length < AS.MAX_FAMILY
          ? h('a', { class: 'btn btn-secondary', href: '#/family/add' }, I('plus'), t('add_family'))
          : h('p', { class: 'hint' }, t('family_max')),
        h('section', { class: 'section', 'aria-labelledby': 'acct-h' },
          h('h2', { class: 'h2', id: 'acct-h' }, t('account')),
          h('div', { class: 'setting' }, h('p', { class: 'label' }, t('language')),
            seg('language', [
              ['English', AS.lang() === 'en', () => { AS.setPref('lang', 'en'); AS.render(); }, 'en'],
              ['Kiswahili', AS.lang() === 'sw', () => { AS.setPref('lang', 'sw'); AS.render(); }, 'sw']])),
          h('div', { class: 'setting' }, h('p', { class: 'label' }, t('text_size')),
            seg('text_size', [
              [t('text_normal'), !AS.prefs.large, () => { AS.setPref('large', false); AS.render(); }],
              [t('text_large'), !!AS.prefs.large, () => { AS.setPref('large', true); AS.render(); }]])),
          h('div', { class: 'link-list' },
            h('a', { class: 'link-row', href: '#/account/data' }, I('shield'), h('span', null, t('your_data')), I('next')),
            h('button', { class: 'link-row', type: 'button', onclick: () => { AS.resetFlow(); AS.signOut(); } }, I('logout'), h('span', null, t('sign_out'))))),
      ],
    });
  };

  S['family/add'] = (p) => {
    const me = AS.me();
    const ret = p.return || 'family';
    if (AS.people(me.phone).length >= AS.MAX_FAMILY) { AS.go(ret); return null; }
    const year = new Date().getFullYear();
    const name = h('input', { id: 'pname', class: 'input', autocomplete: 'off', 'data-fk': 'pname' });
    const yob = h('input', { id: 'pyob', class: 'input input-short', inputmode: 'numeric', maxlength: 4, 'data-fk': 'pyob', 'aria-describedby': 'pyob-hint pyob-msg' });
    const nameMsg = h('p', { class: 'field-msg', id: 'pname-msg', 'aria-live': 'polite' });
    const yobMsg = h('p', { class: 'field-msg', id: 'pyob-msg', 'aria-live': 'polite' });
    const rels = ['child', 'parent', 'spouse', 'other'];
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const okName = name.value.trim().length >= 2;
        const y = Number(yob.value);
        const okYob = /^\d{4}$/.test(yob.value) && y >= 1900 && y <= year;
        setMsg(nameMsg, okName ? '' : 'err', okName ? '' : t('err_name'));
        setMsg(yobMsg, okYob ? '' : 'err', okYob ? '' : t('err_yob', { y: year }));
        if (!okName) return name.focus();
        if (!okYob) return yob.focus();
        const relation = form.querySelector('input[name=rel]:checked').value;
        let person;
        try { person = await AS.act('addPerson', { name: name.value.trim(), relation, yob: y }); } catch (e) { AS.fail(e); return; }
        AS.toast(t('added', { name: person.name }), { icon: 'check' });
        if (ret === 'book/who') { AS.setFlow({ personId: person.id }); AS.go('book/service'); } else AS.go(ret);
      },
    },
    field({ id: 'pname', label: t('name_label'), input: name, msg: nameMsg }),
    h('fieldset', { class: 'field' }, h('legend', { class: 'label' }, t('rel_label')),
      h('div', { class: 'radio-col' }, rels.map((r, i) => h('label', { class: 'radio' },
        h('input', { type: 'radio', name: 'rel', value: r, checked: i === 0 }), h('span', null, t('rel_' + r)))))),
    field({ id: 'pyob', label: t('yob_label'), hint: t('yob_hint'), input: yob, msg: yobMsg }),
    h('button', { class: 'btn btn-primary', type: 'submit' }, t('add_btn')));
    return AS.shell({ back: ret, title: t('add_title'), body: form });
  };

  S['account/data'] = () => {
    const me = AS.me();
    const people = AS.people(me.phone);
    const appts = AS.state.appts.filter((a) => a.ownerPhone === me.phone);
    const sexLabel = me.sex ? t('sex_' + me.sex) : t('d_none');
    const row = (k, v) => h('div', { class: 'review-row' }, h('dt', null, k), h('dd', null, h('span', { class: 'review-val' }, v)));
    return AS.shell({
      back: 'family', title: t('data_title'), lead: t('data_lead'),
      body: [
        h('dl', { class: 'review' },
          row(t('d_name'), me.name), row(t('d_phone'), AS.fmtPhone(me.phone)), row(t('d_yob'), String(me.yob)), row(t('d_sex'), sexLabel),
          row(t('d_family'), people.length ? people.map((p) => p.name).join(', ') : t('d_none')),
          row(t('d_appts'), String(appts.length))),
        h('button', {
          class: 'btn btn-danger', type: 'button',
          onclick: async () => {
            if (await AS.confirm({ title: t('delete_q'), body: t('delete_body'), ok: t('delete_account'), cancel: t('close'), danger: true })) {
              try { await AS.act('deleteAccount'); } catch (e) { AS.fail(e); return; }
              AS.resetFlow(); AS.toast(t('deleted')); setTimeout(() => { location.href = '/'; }, 1200);
            }
          },
        }, I('trash'), t('delete_account')),
      ],
    });
  };

  /* ---------- S10 Get help ---------- */
  S.help = (p) => {
    const signed = true;
    const faqs = [1, 2, 3, 4, 5, 6, 7];
    return AS.shell({
      back: signed ? null : 'signin', title: t('help_title'), nav: signed ? 'help' : null, hideHelp: true,
      body: [
        h('section', { class: 'help-call' },
          h('a', { class: 'btn btn-primary', href: 'tel:' + AS.CLINIC.tel }, I('phone'), `${t('call_clinic')}: ${AS.CLINIC.phone}`),
          h('p', { class: 'hint' }, t('clinic_hours'))),
        h('div', { class: 'link-list' },
          h('a', { class: 'link-row', href: '#/help/callback' }, I('phone'), h('span', null, t('callback')), I('next')),
          h('a', { class: 'link-row', href: '#/services' }, I('door'), h('span', null, t('services_info')), I('next'))),
        h('section', { class: 'section', 'aria-labelledby': 'faq-h' },
          h('h2', { class: 'h2', id: 'faq-h' }, t('faq')),
          h('div', { class: 'faq' }, faqs.map((n) => h('details', { open: String(n) === p.faq },
            h('summary', null, t(`faq${n}q`)), h('p', null, t(`faq${n}a`)))))),
        h('section', { class: 'alert alert-error', 'aria-labelledby': 'em-h' },
          h('h2', { class: 'alert-title', id: 'em-h' }, I('alert'), t('emergency_title')),
          h('p', null, t('emergency_body')),
          h('a', { class: 'btn btn-danger', href: 'tel:999' }, I('phone'), t('call_999'))),

      ],
    });
  };

  S['help/callback'] = () => {
    const me = AS.me();
    const name = h('input', { id: 'cbname', class: 'input', autocomplete: 'name', value: me ? me.name : '', 'data-fk': 'cbname' });
    const phone = h('input', { id: 'cbphone', class: 'input', type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: me ? AS.fmtPhone(me.phone) : '', 'data-fk': 'cbphone', 'aria-describedby': 'cbphone-msg' });
    const phoneMsg = h('p', { class: 'field-msg', id: 'cbphone-msg', 'aria-live': 'polite' });
    const topics = ['cb_t1', 'cb_t2', 'cb_t3', 'cb_t4'];
    const whens = ['cb_asap', 'cb_morning', 'cb_afternoon'];
    const form = h('form', {
      class: 'stack', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const r = AS.checkPhone(phone.value);
        if (!r.ok) { setMsg(phoneMsg, 'err', r.err); phone.setAttribute('aria-invalid', 'true'); phone.focus(); return; }
        const btn = form.querySelector('[type=submit]');
        const when = form.querySelector('input[name=when]:checked').value;
        AS.busy(btn, t('sending'));
        try { await AS.act('callback', { name: name.value.trim(), phone: r.phone, topic: form.querySelector('select').value, when }); } catch (e) { AS.fail(e); AS.render(); return; }
        AS.go(`help/callback-done?phone=${r.phone}&when=${when}`);
      },
    },
    field({ id: 'cbname', label: t('name_label'), input: name }),
    field({ id: 'cbphone', label: t('phone_label'), input: phone, msg: phoneMsg }),
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'cbtopic' }, t('cb_topic')),
      h('select', { id: 'cbtopic', class: 'input' }, topics.map((k) => h('option', { value: k }, t(k))))),
    h('fieldset', { class: 'field' }, h('legend', { class: 'label' }, t('cb_when')),
      h('div', { class: 'radio-col' }, whens.map((k, i) => h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'when', value: k, checked: i === 0 }), h('span', null, t(k)))))),
    h('button', { class: 'btn btn-primary', type: 'submit' }, I('phone'), t('cb_submit')));
    return AS.shell({ back: 'help', title: t('callback'), lead: t('callback_lead'), body: form, hideHelp: true });
  };

  S['help/callback-done'] = (p) => AS.shell({
    tone: 'success', hideHelp: true,
    body: [
      h('div', { class: 'done-hero' }, h('div', { class: 'done-tick' }, I('phone')), h('h1', { class: 'title' }, t('cb_done_title')),
        h('p', { class: 'lead' }, t('cb_done', { phone: AS.fmtPhone(p.phone), when: t((p.when || 'cb_asap') + '_p') }))),
    ],
    dock: h('a', { class: 'btn btn-primary', href: '#/home' }, t('back_home')),
  });

  S.services = (p) => AS.shell({
    back: p && p.from === 'home' ? 'home' : 'help', title: t('services_info'), hideHelp: true,
    body: h('div', { class: 'stack' }, AS.services().map((svc) => AS.serviceCard(svc, null))),
  });
})();
