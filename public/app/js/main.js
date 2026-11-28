/* AfyaSlot: hash router with role-based access.
   Moves focus to the page heading on navigation (screen readers), keeps focus and scroll on
   in-place updates, and re-renders live screens when the server says clinic data changed.
   The server enforces the same rules; this only decides what to show. */
(function () {
  'use strict';
  const AS = window.AS;
  const app = document.getElementById('app');

  // route -> service it belongs to (see server/roles.js), layout, and whether it updates live
  const PATIENT = { svc: 'book', live: true };
  const META = {
    home: PATIENT, appointments: PATIENT, queue: PATIENT, book: { svc: 'book' }, reschedule: { svc: 'book' },
    'book/who': { svc: 'book' }, 'book/service': { svc: 'book' }, 'book/time': { svc: 'book' }, 'book/review': { svc: 'book' }, 'book/done': { svc: 'book' },
    family: { svc: 'book' }, 'family/add': { svc: 'book' }, 'account/data': { svc: 'book' },
    help: { svc: 'book' }, 'help/callback': { svc: 'book' }, 'help/callback-done': { svc: 'book' }, services: { svc: 'book' },
    facilitator: { svc: 'testing', layout: 'wide', live: true },
    desk: { svc: 'desk', layout: 'staff', live: true }, clinician: { svc: 'clinician', layout: 'staff', live: true },
    chp: { svc: 'chp', layout: 'staff', live: true }, admin: { svc: 'admin', layout: 'staff', live: true },
    reports: { svc: 'reports', layout: 'staff', live: true },
    research: { svc: 'research', layout: 'staff' },
    history: { svc: 'history', layout: 'staff', live: true },
    display: { svc: 'display', layout: 'tv', live: true },
  };

  let cleanups = [];
  AS.every = (ms, fn) => { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); };
  AS.onLeave = (fn) => cleanups.push(fn);

  function parse() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    return { path: path || AS.session.home, params: Object.fromEntries(new URLSearchParams(qs || '')) };
  }

  /** Shown when a role opens a page it may not use (e.g. a patient typing #/desk). */
  function forbidden() {
    const h = AS.h, I = AS.icon;
    return h('div', { class: 'channel-page' },
      h('h1', { class: 'title' }, AS.t('no_access')),
      h('p', { class: 'lead' }, AS.t('no_access_lead')),
      h('div', { class: 'link-list' }, AS.session.services.map((s) => h('a', { class: 'link-row', href: '#/' + s.route }, I(s.icon), h('span', null, s.label), I('next')))));
  }

  function render(isNav) {
    const { path, params } = parse();
    const meta = META[path];
    const fn = AS.screens[path];
    if (!fn || !meta) { AS.go(AS.session.home); return; }

    const active = document.activeElement;
    const fk = active && active.dataset ? active.dataset.fk : null;
    const scrollY = window.scrollY;

    cleanups.forEach((f) => f());
    cleanups = [];
    AS.route = path;
    document.documentElement.lang = AS.lang();
    document.documentElement.classList.toggle('large', !!AS.prefs.large);

    const allowed = AS.can(meta.svc);
    document.body.dataset.layout = allowed ? (meta.layout || 'app') : 'wide';

    let node;
    try { node = allowed ? fn(params) : forbidden(); } catch (e) {
      console.error(e);
      node = AS.h('div', { class: 'channel-page' },
        AS.h('h1', { class: 'title' }, 'Something went wrong'),
        AS.h('p', null, 'This screen could not load. Your appointments are safe.'),
        AS.h('a', { class: 'btn btn-primary', href: '#/' + AS.session.home }, AS.t('back_home')));
    }
    if (!node) return; // the screen redirected

    app.replaceChildren(AS.frame(node, document.body.dataset.layout));
    AS.enhanceSelects(app);
    const h1 = app.querySelector('h1');
    if (isNav) {
      window.scrollTo(0, 0);
      // a short settle-in on page changes only; live refreshes of the same page never move
      const main = app.querySelector('.frame-main > :last-child');
      if (main) main.classList.add('page-in');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    } else {
      window.scrollTo(0, scrollY);
      if (fk) {
        const el = app.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
        if (el) {
          el.focus({ preventScroll: true });
          if (el.setSelectionRange && /text|search|tel/.test(el.type || 'text')) { try { const n = el.value.length; el.setSelectionRange(n, n); } catch (e) { /* not a text input */ } }
        }
      }
    }
    document.title = (h1 ? h1.textContent.trim() + ' | ' : '') + 'AfyaSlot';
  }

  AS.render = () => render(false);
  AS.go = (path) => {
    const target = '#/' + path;
    if (location.hash === target) render(true); else location.hash = target;
  };

  async function start() {
    try {
      await AS.boot();
    } catch (e) {
      if (e.code === 'signed_out') return;
      app.replaceChildren(AS.h('div', { class: 'channel-page' },
        AS.h('h1', { class: 'title' }, 'AfyaSlot could not start'),
        AS.h('p', null, AS.t('network_err')),
        AS.h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, 'Try again')));
      return;
    }
    window.addEventListener('hashchange', () => render(true));
    AS.subscribe(() => { const m = META[parse().path] || {}; if (m.live) render(false); });
    if (!location.hash || location.hash === '#/' || location.hash === '#/signin') location.replace('#/' + AS.session.home);
    render(true);
  }
  start();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => { /* offline cache is optional */ }));
  }
})();
