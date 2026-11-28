/* AfyaSlot: tiny DOM helpers, outline icons, toasts and dialogs. */
(function () {
  'use strict';
  const AS = (window.AS = window.AS || {});

  /** h('button', {class:'btn', onclick}, 'Label', child, [more]) */
  AS.h = function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v; // trusted markup only (icons)
        else if (k === 'value') el.value = v;
        else if (k === 'checked') el.checked = !!v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    add(el, kids);
    return el;
  };
  function add(el, kids) {
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false || c === '') continue;
      el.append(c instanceof Node ? c : String(c));
    }
  }
  const h = AS.h;

  /* Outline icons, 24px grid. Always paired with a visible text label (AR-04). */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    calplus: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M12 12.5v5.5M9.2 15.2h5.6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.1-6.5 8-6.5s7 2.3 8 6.5"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4.1"/><path d="M12 17.6v.1"/>',
    phone: '<path d="M5 3h3.5l1.8 4.6-2.3 1.5a11 11 0 0 0 6 6l1.5-2.3L20 14.5V18a2 2 0 0 1-2.2 2A16 16 0 0 1 3 5.2 2 2 0 0 1 5 3z"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5S9.4 5.2 12 2.5z"/>',
    alert: '<path d="M12 3 2 20.5h20L12 3z"/><path d="M12 10v4.5M12 17.5v.1"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.5v.1"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    msg: '<path d="M4 5h16v11H9l-5 4V5z"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m8.8 12.2 2.2 2.2 4.3-4.4"/>',
    shieldHalf: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3z"/><path d="M12 3v18"/>',
    shieldOff: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3z"/><path d="M9 9l6 6M15 9l-6 6"/>',
    wifiOff: '<path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M14 10.4a10 10 0 0 1 5 2.6M2 9.5a15 15 0 0 1 4.5-2.8M10.5 5.6A15 15 0 0 1 22 9.5"/><path d="M12 20v.1"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    coin: '<circle cx="12" cy="12" r="9.5"/><path d="M14.8 9.2c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.3 0 1.2-1.3 2.1-3 2.1-1.3 0-2.4-.6-3-1.5M12 6v1.8M12 16.3V18"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3.5h3.5"/><path d="M4 13a8 8 0 0 0 14.6 4.5M20 20v-3.5h-3.5"/>',
    logout: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    walk: '<circle cx="13" cy="4.5" r="2"/><path d="M10 21l2-6 3 3v3M8.5 12l1.5-4.5 3.5 1 2 3.5 2.5 1"/>',
    door: '<path d="M5 21V4h11v17"/><path d="M3 21h18M13 12v.1"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.1M10 10h.1M14 10h.1M18 10h.1M7 14h10"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M4 19.5h16"/>',
    printer: '<path d="M7 8V3.5h10V8"/><rect x="3.5" y="8" width="17" height="8.5" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    chart: '<path d="M3.5 20.5h17"/><path d="M7 17v-5M12 17V6.5M17 17v-8"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chevron: '<path d="M6 9.5l6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  };
  AS.icon = (name, cls) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    s.setAttribute('class', 'ic' + (cls ? ' ' + cls : ''));
    s.innerHTML = P[name] || '';
    return s;
  };

  // the build version the server stamped on this script's URL, so app images are never stale
  const VER = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  AS.asset = (url) => (VER ? url + '?' + VER : url);

  AS.vh = (text) => h('span', { class: 'vh' }, text); // visually hidden

  /* ---------- dropdowns ----------
     The native <select> stays in the page: it holds the value and fires 'change', so no screen's code
     changes. Every select gets the same field look and chevron. With a mouse, a styled list replaces the
     operating system's one (keyboard: arrows, Home, End, type to jump, Enter, Esc). Touch screens keep
     the phone's own picker, which is the easiest to use there. */
  const FINE = window.matchMedia('(pointer: fine)');
  let selN = 0;
  AS.enhanceSelects = function (root) {
    root.querySelectorAll('select.input:not([data-enhanced])').forEach((sel) => (FINE.matches ? custom(sel) : wrapNative(sel)));
  };
  function wrapNative(sel) {
    sel.dataset.enhanced = '';
    const box = h('div', { class: 'select select-native' + (sel.classList.contains('input-short') ? ' input-short' : '') });
    sel.replaceWith(box);
    box.append(sel, AS.icon('chevron', 'select-chev'));
  }
  function custom(sel) {
    sel.dataset.enhanced = '';
    const n = ++selN;
    const label = sel.id ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) || (sel.closest('dialog, #app') || document).querySelector(`label[for="${CSS.escape(sel.id)}"]`) : null;
    const valueEl = h('span', { class: 'select-value', id: `selv-${n}` });
    const list = h('ul', { class: 'select-list', role: 'listbox', id: `sell-${n}`, tabindex: '-1', hidden: true });
    const btn = h('button', {
      type: 'button', class: 'input select-btn', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': list.id,
      'data-fk': sel.dataset.fk || null, disabled: sel.disabled,
    }, valueEl, AS.icon('chevron', 'select-chev'));
    if (label) { label.id = label.id || `sell-label-${n}`; btn.setAttribute('aria-labelledby', `${label.id} ${valueEl.id}`); label.addEventListener('click', (e) => { e.preventDefault(); btn.focus(); }); }
    else if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    if (sel.getAttribute('aria-describedby')) btn.setAttribute('aria-describedby', sel.getAttribute('aria-describedby'));
    delete sel.dataset.fk; // focus comes back to the button after a re-render
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    const box = h('div', { class: 'select' + (sel.classList.contains('input-short') ? ' input-short' : '') });
    sel.replaceWith(box);
    box.append(sel, btn, list);

    const options = () => [...sel.options].filter((o) => !o.hidden);
    let active = -1;
    let typed = '';
    let typedAt = 0;
    const sync = () => { const o = sel.selectedOptions[0]; valueEl.textContent = o ? o.textContent : ''; };
    sync();

    function setActive(i) {
      const items = [...list.children];
      if (!items.length) return;
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((li, j) => li.classList.toggle('is-active', j === active));
      btn.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    }
    function open() {
      if (!list.hidden || btn.disabled) return;
      if (document.activeElement !== btn) btn.focus({ preventScroll: true }); // keys (Esc, arrows) belong to the list now
      list.replaceChildren(...options().map((o, i) => h('li', {
        id: `sell-${n}-${i}`, role: 'option', class: 'select-opt', 'aria-selected': String(o.selected), 'aria-disabled': o.disabled ? 'true' : null,
        onclick: (e) => { e.preventDefault(); if (!o.disabled) choose(i); },
        onmousemove: () => { if (active !== i) setActive(i); },
      }, h('span', null, o.textContent), o.selected ? AS.icon('check', 'select-tick') : null)));
      list.hidden = false;
      box.classList.add('is-open');
      // open upwards when there is no room below
      const r = btn.getBoundingClientRect();
      box.classList.toggle('drop-up', window.innerHeight - r.bottom < 260 && r.top > 260);
      btn.setAttribute('aria-expanded', 'true');
      setActive(Math.max(0, options().findIndex((o) => o.selected)));
      document.addEventListener('pointerdown', outside, true);
    }
    function close() {
      if (list.hidden) return;
      list.hidden = true;
      box.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.removeAttribute('aria-activedescendant');
      document.removeEventListener('pointerdown', outside, true);
    }
    function outside(e) { if (!box.contains(e.target)) close(); }
    function choose(i) {
      const o = options()[i];
      close();
      btn.focus();
      if (!o || o.value === sel.value) return;
      sel.value = o.value;
      sync();
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    btn.addEventListener('click', () => (list.hidden ? open() : close()));
    btn.addEventListener('keydown', (e) => {
      const isOpen = !list.hidden;
      const last = options().length - 1;
      if (['ArrowDown', 'ArrowUp'].includes(e.key) && !isOpen) { e.preventDefault(); open(); return; }
      if (!isOpen) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
      else if (e.key === 'End') { e.preventDefault(); setActive(last); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } // don't close the dialog around it
      else if (e.key === 'Tab') close();
      else if (e.key.length === 1) {
        // type the first letters of an option to jump to it
        typed = Date.now() - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
        typedAt = Date.now();
        const i = options().findIndex((o) => o.textContent.trim().toLowerCase().startsWith(typed));
        if (i >= 0) setActive(i);
      }
    });
    sel.addEventListener('change', sync);
  }

  /* ---------- live region + toasts ---------- */
  let toastTimer = null;
  AS.toast = function (msg, opts = {}) {
    let host = document.getElementById('toast');
    if (!host) { host = h('div', { id: 'toast', class: 'toast-host', role: 'status', 'aria-live': 'polite' }); document.body.append(host); }
    host.replaceChildren();
    clearTimeout(toastTimer);
    const t = h('div', { class: 'toast' + (opts.tone ? ' toast-' + opts.tone : '') },
      AS.icon(opts.icon || (opts.tone === 'error' ? 'alert' : 'info')),
      h('span', { class: 'toast-msg' }, msg),
      opts.action ? h('button', { class: 'toast-action', type: 'button', onclick: () => { host.replaceChildren(); clearTimeout(toastTimer); opts.action.fn(); } }, opts.action.label) : null,
    );
    host.append(t);
    const ms = opts.duration || 4000;
    if (opts.countdown) {
      const bar = h('span', { class: 'toast-bar', style: `animation-duration:${ms}ms` });
      t.append(bar);
    }
    toastTimer = setTimeout(() => { host.replaceChildren(); if (opts.onTimeout) opts.onTimeout(); }, ms);
  };

  /** Confirm dialog using the native <dialog> (focus trap + Esc for free). Resolves true/false. */
  AS.confirm = function ({ title, body, ok, cancel, danger }) {
    return new Promise((resolve) => {
      const d = h('dialog', { class: 'dialog', 'aria-labelledby': 'dlg-title' },
        h('h2', { id: 'dlg-title', class: 'dialog-title' }, title),
        body ? h('p', { class: 'dialog-body' }, body) : null,
        h('div', { class: 'dialog-actions' },
          h('button', { class: 'btn btn-secondary', type: 'button', value: 'no', onclick: () => close(false) }, cancel),
          h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), type: 'button', onclick: () => close(true) }, ok),
        ),
      );
      function close(v) { d.close(); d.remove(); resolve(v); }
      d.addEventListener('cancel', (e) => { e.preventDefault(); close(false); });
      document.body.append(d);
      d.showModal();
      d.querySelector('.btn-secondary').focus();
    });
  };

  /** Generic modal with custom content. Returns {el, close}. */
  AS.modal = function (title, content, opts = {}) {
    const d = h('dialog', { class: 'dialog' + (opts.wide ? ' dialog-wide' : ''), 'aria-labelledby': 'mdl-title' },
      h('div', { class: 'dialog-head' },
        h('h2', { id: 'mdl-title', class: 'dialog-title' }, title),
        h('button', { class: 'icon-btn', type: 'button', onclick: () => close() }, AS.icon('x'), AS.vh(AS.t('close'))),
      ),
      content,
    );
    function close() { if (d.open) d.close(); d.remove(); if (opts.onClose) opts.onClose(); }
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    document.body.append(d);
    AS.enhanceSelects(d);
    d.showModal();
    const first = d.querySelector('input, .select-btn, select:not([aria-hidden]), textarea, button.btn');
    if (first) first.focus();
    return { el: d, close };
  };

  /** Pretend network call so feedback states are visible (UR-07). */
  AS.delay = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Button busy state: keeps width, shows spinner and a label. */
  AS.busy = function (btn, label) {
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.dataset.label = btn.textContent;
    btn.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), label);
  };

  AS.vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not supported */ } };

  /** Download an .ics file for the phone calendar (FR-15). */
  AS.downloadIcs = function (a) {
    const svc = AS.service(a.serviceId);
    const start = AS.when(a);
    const end = new Date(start.getTime() + svc.slotMin * 60000);
    const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AfyaSlot//Prototype//EN', 'BEGIN:VEVENT',
      `UID:${a.id}@afyaslot`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
      `SUMMARY:Clinic appointment (${a.ref})`, `LOCATION:${AS.CLINIC.name}`,
      'DESCRIPTION:Arrive 10 minutes early. Show your reference at the front desk.',
      'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Clinic appointment', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const link = h('a', { href: url, download: `afyaslot-${a.ref}.ics` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

})();
