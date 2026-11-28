/* AfyaSlot: the sidebar that frames every signed-in screen.
   960 px and wider: a fixed navy sidebar on the left (the 30% navy, emerald marks where you are).
   Narrower: the same panel opens as a drawer from a Menu button. It is a native <dialog>, so focus is
   trapped inside, Esc closes it and focus goes back to the button. The waiting-room TV has no sidebar. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const WIDE = window.matchMedia('(min-width: 960px)');

  // patient sidebar: [route, icon, label key, routes that count as "here"]
  const PATIENT_ITEMS = [
    ['home', 'home', 'nav_home', ['home', 'queue']],
    ['book', 'calplus', 'book_cta', ['book', 'book/who', 'book/service', 'book/time', 'book/review', 'book/done']],
    ['appointments', 'calendar', 'nav_appts', ['appointments', 'reschedule']],
    ['family', 'users', 'nav_family', ['family', 'family/add', 'account/data']],
    ['services', 'door', 'nav_services', ['services']],
    ['help', 'help', 'nav_help', ['help', 'help/callback', 'help/callback-done']],
  ];

  const isPatient = () => AS.can('book');

  function items() {
    if (isPatient()) {
      return PATIENT_ITEMS.map(([r, icon, key, owns]) => ({ route: r, icon, label: AS.t(key), current: owns.includes(AS.route) }));
    }
    return AS.session.services.map((sv) => ({ route: sv.route, icon: sv.icon, label: sv.label, current: AS.route === sv.route, newTab: sv.route === 'display' }));
  }

  /** The sidebar's contents. `close` is set when it is shown as the phone drawer. */
  function panel(close) {
    const s = AS.session;
    const me = isPatient() ? AS.me() : null;
    const name = (me && me.name) || s.name || '';
    const sub = me ? AS.fmtPhone(me.phone) : s.roleLabel;
    const initials = name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
    const done = () => { if (close) close(); };

    return [
      h('div', { class: 'sb-head' },
        h('a', { class: 'sb-brand', href: '#/' + s.home, onclick: done },
          h('img', { src: '/assets/brand/afyaslot-mark-reversed.svg', alt: '', width: 32, height: 32 }),
          h('span', { class: 'sb-brand-text' }, h('strong', null, 'Afya ', h('i', null, 'Slot')), h('span', null, AS.CLINIC.name))),
        close ? h('button', { class: 'sb-close', type: 'button', 'aria-label': AS.t('close_menu'), onclick: close }, I('x')) : null),
      h('nav', { class: 'sb-nav', 'aria-label': isPatient() ? AS.t('menu') : 'Your services' },
        h('ul', null, items().map((it) => h('li', null, h('a', {
          class: 'sb-link', href: '#/' + it.route, 'aria-current': it.current ? 'page' : null,
          // The TV display opens in its own tab and keeps this tab's sign-in.
          onclick: (e) => { if (it.newTab) { e.preventDefault(); AS.openTab('display'); } done(); },
        }, I(it.icon), h('span', { class: 'sb-text' }, it.label),
        it.newTab ? [I('external', 'sb-ext'), AS.vh(' (opens in a new tab)')] : null))))),
      h('div', { class: 'sb-foot' },
        h('div', { class: 'sb-user' },
          h('span', { class: 'sb-avatar', 'aria-hidden': 'true' }, initials),
          h('span', { class: 'sb-who' }, h('strong', null, name), h('span', null, sub))),
        h('button', {
          class: 'sb-signout', type: 'button',
          onclick: () => { if (isPatient()) AS.resetFlow(); AS.signOut(); },
        }, I('logout'), h('span', null, isPatient() ? AS.t('sign_out') : 'Sign out'))),
    ];
  }

  /* ---------- phone drawer ---------- */
  let drawer = null;
  function closeMenu() { if (drawer && drawer.open) drawer.close(); }

  AS.openMenu = function () {
    if (drawer) return;
    const d = h('dialog', { class: 'drawer', 'aria-label': AS.t('menu') }, h('div', { class: 'drawer-panel' }, panel(closeMenu)));
    d.addEventListener('close', () => { d.remove(); if (drawer === d) drawer = null; });
    d.addEventListener('click', (e) => { if (e.target === d) closeMenu(); }); // a click on the dimmed backdrop
    drawer = d;
    document.body.append(d);
    d.showModal();
    const current = d.querySelector('[aria-current="page"]') || d.querySelector('.sb-link');
    if (current) current.focus();
  };
  WIDE.addEventListener('change', (e) => { if (e.matches) closeMenu(); });

  /** Menu button with a visible label (AR-04: icons always come with words). */
  AS.menuButton = (cls) => h('button', {
    class: cls || 'menu-btn', type: 'button', 'aria-haspopup': 'dialog', onclick: () => AS.openMenu(),
  }, I('menu'), h('span', null, AS.t('menu')));

  /** Wraps a rendered screen in the sidebar layout. */
  AS.frame = function (node, layout) {
    if (layout === 'tv') return node;
    // Patient screens have their own top bar with the Menu button; staff and wide pages get a slim navy one.
    const bar = layout === 'app' ? null : h('div', { class: 'mbar' },
      h('a', { class: 'mbar-brand', href: '#/' + AS.session.home },
        h('img', { src: '/assets/brand/afyaslot-mark-reversed.svg', alt: '', width: 28, height: 28 }), h('span', null, 'Afya ', h('i', null, 'Slot'))),
      AS.menuButton());
    return h('div', { class: 'frame frame-' + layout },
      h('div', { class: 'sidebar' }, panel(null)),
      h('div', { class: 'frame-main' }, bar, node));
  };
})();
