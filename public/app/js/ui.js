/* AfyaSlot — tiny DOM helpers, outline icons, toasts, dialogs, SMS banner. */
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
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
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

  AS.vh = (text) => h('span', { class: 'vh' }, text); // visually hidden

  /* ---------- live region + toasts ---------- */
  let toastTimer = null;
  AS.toast = function (msg, opts = {}) {
    let host = document.getElementById('toast');
    if (!host) { host = h('div', { id: 'toast', class: 'toast-host', role: 'status', 'aria-live': 'polite' }); document.body.append(host); }
    host.replaceChildren();
    clearTimeout(toastTimer);
    const t = h('div', { class: 'toast' + (opts.tone ? ' toast-' + opts.tone : '') },
      opts.icon ? AS.icon(opts.icon) : null,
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
    d.showModal();
    const first = d.querySelector('input, select, textarea, button.btn');
    if (first) first.focus();
    return { el: d, close };
  };

  /* ---------- simulated phone notification for outgoing SMS ---------- */
  let smsTimer = null;
  AS.showSmsBanner = function (m) {
    if (AS.noSmsBanner) return;
    let host = document.getElementById('sms-banner');
    if (!host) { host = h('div', { id: 'sms-banner', class: 'sms-host', 'aria-live': 'polite' }); document.body.append(host); }
    clearTimeout(smsTimer);
    host.replaceChildren(
      h('a', { class: 'sms-banner', href: `#/sms?to=${m.to}` },
        h('span', { class: 'sms-banner-top' }, AS.icon('msg'), h('strong', null, AS.t('sms_sim')), h('span', null, AS.fmtPhone(m.to))),
        h('span', { class: 'sms-banner-body' }, m.body),
      ),
      h('button', { class: 'icon-btn sms-close', type: 'button', onclick: () => host.replaceChildren() }, AS.icon('x'), AS.vh(AS.t('close'))),
    );
    smsTimer = setTimeout(() => host.replaceChildren(), 7000);
  };
  document.addEventListener('as:sms', (e) => AS.showSmsBanner(e.detail));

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
