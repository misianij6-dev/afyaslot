/* AfyaSlot client data layer.
   - AS.state is the role-filtered snapshot from the server; read helpers in core.js work on it.
   - Every change goes through AS.act(name, args); the server checks the role and runs it.
   - The server pushes a "change" event (SSE) when clinic data changes, and the app refreshes.
   - Device preferences (language, text size, simulated offline) stay on this device. */
(function () {
  'use strict';
  const AS = window.AS;

  /* ---------- device preferences ---------- */
  const PKEY = 'afyaslot.prefs';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { saved = {}; }
  AS.prefs = Object.assign({ lang: (navigator.language || '').toLowerCase().startsWith('sw') ? 'sw' : 'en', large: false, offline: false }, saved);
  AS.setPref = function (key, value) {
    AS.prefs[key] = value;
    try { localStorage.setItem(PKEY, JSON.stringify(AS.prefs)); } catch (e) { /* private mode */ }
    if (key === 'offline' && !value) flushOutbox();
    AS.emit();
  };
  AS.netDown = false; // the server could not be reached at start-up
  AS.isOffline = () => !!AS.prefs.offline || AS.netDown || navigator.onLine === false;

  /* ---------- HTTP ---------- */
  async function http(method, url, body) {
    let res;
    try {
      res = await fetch(url, {
        method, credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'afyaslot' },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      const err = new Error(AS.t('network_err')); err.code = 'network'; throw err;
    }
    if (res.status === 401) {
      location.href = '/signin';
      const err = new Error('Signed out'); err.code = 'signed_out'; throw err;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error((data.error && data.error.message) || AS.t('network_err'));
      err.code = data.error && data.error.code; err.status = res.status; throw err;
    }
    return data;
  }
  AS.http = http;

  /* ---------- snapshot handling ---------- */
  let knownSms = null;
  const CACHE = 'afyaslot.cache';
  function applyState(st) {
    if (!st) return;
    AS.state = st;
    const ids = new Set((st.sms || []).map((m) => m.id));
    if (knownSms && AS.session && AS.session.role === 'patient') {
      (st.sms || []).filter((m) => !knownSms.has(m.id) && m.dir === 'out')
        .forEach((m) => document.dispatchEvent(new CustomEvent('as:sms', { detail: m })));
    }
    knownSms = ids;
    if (AS.session && AS.session.role === 'patient') {
      try { localStorage.setItem(CACHE, JSON.stringify({ me: AS.session, state: st })); } catch (e) { /* quota */ }
    }
  }

  AS.refresh = async function () {
    applyState(await http('GET', '/api/state'));
    AS.emit();
  };

  /** Run a server action. Resolves with its result; rejects with {code, message}. */
  AS.act = async function (name, args) {
    if (AS.isOffline()) { const e = new Error(AS.t('network_err')); e.code = 'offline'; throw e; }
    const data = await http('POST', '/api/action', { name, args: args || {}, lang: AS.lang() });
    applyState(data.state);
    AS.emit();
    return data.result;
  };

  /** Show a failed action to the user in plain words. */
  AS.fail = (e) => AS.toast(e && e.message ? e.message : AS.t('network_err'), { tone: 'error', icon: 'alert', duration: 6000 });

  AS.signOut = async function () {
    try { await http('POST', '/api/auth/signout'); } catch (e) { /* signing out anyway */ }
    try { localStorage.removeItem(CACHE); localStorage.removeItem(OUTBOX); sessionStorage.clear(); } catch (e) { /* ignore */ }
    location.href = '/';
  };

  /* ---------- offline booking outbox (DR-05, 9.4 "No connection" microcopy) ---------- */
  const OUTBOX = 'afyaslot.outbox';
  const readOutbox = () => { try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); } catch (e) { return []; } };
  AS.queueBooking = function (args) {
    const list = readOutbox();
    list.push(Object.assign({ queuedAt: Date.now() }, args));
    localStorage.setItem(OUTBOX, JSON.stringify(list));
  };
  AS.outbox = readOutbox;
  async function flushOutbox() {
    if (AS.isOffline()) return;
    const list = readOutbox();
    if (!list.length) return;
    localStorage.setItem(OUTBOX, '[]');
    for (const args of list) {
      try {
        const a = await AS.act('book', args);
        AS.toast(AS.t('outbox_sent', { ref: a.ref }), { icon: 'check', duration: 8000 });
      } catch (e) {
        if (e.code === 'network' || e.code === 'offline') { AS.queueBooking(args); return; }
        AS.toast(AS.t('outbox_failed'), { tone: 'error', icon: 'alert', duration: 8000 });
      }
    }
  }
  window.addEventListener('online', () => { AS.netDown = false; flushOutbox(); AS.refresh().catch(() => {}); AS.emit(); });
  window.addEventListener('offline', () => AS.emit());

  /* ---------- live updates ---------- */
  function listen() {
    if (!window.EventSource) return;
    let timer = null;
    const es = new EventSource('/api/events');
    es.addEventListener('change', () => {
      clearTimeout(timer);
      timer = setTimeout(() => AS.refresh().catch(() => {}), 120);
    });
  }

  /** Who is signed in and what they may use; then the first snapshot. Falls back to the cache offline. */
  AS.boot = async function () {
    try {
      AS.session = await http('GET', '/api/me');
      applyState(await http('GET', '/api/state'));
      listen();
      flushOutbox();
    } catch (e) {
      if (e.code !== 'network') throw e;
      const cached = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (!cached) throw e;
      AS.session = cached.me;
      applyState(cached.state);
      AS.netDown = true; // show the offline banner until the connection returns
    }
  };

  AS.can = (serviceKey) => !!(AS.session && AS.session.services.some((s) => s.key === serviceKey));
})();
