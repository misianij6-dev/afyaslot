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

  /* ---------- this tab's sign-in ----------
     The token lives in sessionStorage, which belongs to one tab. So each tab can be signed in as a
     different person (a patient here, the front desk there). Tabs the app opens itself inherit it. */
  const TOKEN = 'afyaslot.token';
  AS.token = () => { try { return sessionStorage.getItem(TOKEN); } catch (e) { return null; } };
  const toSignin = () => { try { sessionStorage.removeItem(TOKEN); } catch (e) { /* ignore */ } location.replace('/signin'); };

  /* ---------- HTTP ---------- */
  /* Feedback for every request: a thin bar at the top of the window while anything is in flight.
     It appears only after 150 ms, so quick requests don't flicker. */
  let active = 0;
  let showTimer = null;
  function activity(delta) {
    active = Math.max(0, active + delta);
    let bar = document.getElementById('activity');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'activity'; bar.className = 'activity'; bar.hidden = true;
      bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Working');
      document.body.append(bar);
    }
    clearTimeout(showTimer);
    if (active) showTimer = setTimeout(() => { bar.hidden = false; }, 150);
    else bar.hidden = true;
  }

  async function http(method, url, body) {
    activity(1);
    try { return await send(method, url, body); } finally { activity(-1); }
  }

  async function send(method, url, body) {
    let res;
    try {
      res = await fetch(url, {
        method, cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'afyaslot', Authorization: 'Bearer ' + (AS.token() || '') },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      const err = new Error(AS.t('network_err')); err.code = 'network'; throw err;
    }
    if (res.status === 401) {
      toSignin();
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
  const cacheKey = () => 'afyaslot.cache.' + (AS.session ? (AS.session.phone || AS.session.accountId) : 'none');
  function applyState(st) {
    if (!st) return;
    AS.state = st;
    if (AS.session && AS.session.role === 'patient') {
      try { localStorage.setItem(cacheKey(), JSON.stringify({ me: AS.session, state: st, token: AS.token() })); } catch (e) { /* quota */ }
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

  /** Sign out of this tab only. Other tabs keep their own sign-in. */
  AS.signOut = async function () {
    try { await http('POST', '/api/auth/signout'); } catch (e) { /* signing out anyway */ }
    try { localStorage.removeItem(cacheKey()); sessionStorage.clear(); } catch (e) { /* ignore */ }
    location.href = '/';
  };

  /** Open another part of the app in a new tab that keeps this tab's sign-in (e.g. the waiting-room TV). */
  AS.openTab = function (route) {
    const w = window.open('/app/#/' + route, '_blank'); // sessionStorage is copied to tabs opened this way
    if (w) w.focus();
  };

  /* ---------- offline booking outbox (DR-05, 9.4 "No connection" microcopy) ---------- */
  const OUTBOX = 'afyaslot.outbox'; // shared by this device's tabs; each entry remembers whose it is
  const readOutbox = () => { try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); } catch (e) { return []; } };
  AS.queueBooking = function (args) {
    const list = readOutbox();
    list.push(Object.assign({ queuedAt: Date.now(), owner: AS.session && AS.session.phone }, args));
    localStorage.setItem(OUTBOX, JSON.stringify(list));
  };
  AS.outbox = readOutbox;
  async function flushOutbox() {
    if (AS.isOffline()) return;
    const all = readOutbox();
    const me = AS.session && AS.session.phone;
    const list = all.filter((x) => x.owner === me); // only this tab's patient sends their own bookings
    if (!list.length) return;
    localStorage.setItem(OUTBOX, JSON.stringify(all.filter((x) => x.owner !== me)));
    for (const item of list) {
      const { owner, queuedAt, ...args } = item;
      try {
        const a = await AS.act('book', args);
        AS.toast(AS.t('outbox_sent', { ref: a.ref }), { icon: 'check', duration: 8000 });
      } catch (e) {
        if (e.code === 'network' || e.code === 'offline') { AS.queueBooking(args); return; }
        if (e.code === 'signed_out') return;
        AS.toast(AS.t('outbox_failed'), { tone: 'error', icon: 'alert', duration: 8000 });
      }
    }
  }
  window.addEventListener('online', () => { AS.netDown = false; flushOutbox(); AS.refresh().catch(() => {}); AS.emit(); });
  window.addEventListener('offline', () => AS.emit());

  /* ---------- live updates ----------
     A server-sent event stream read with fetch, so this tab's token goes in a header, not the URL. */
  function listen() {
    let timer = null;
    let wait = 1000;
    const onChange = () => { clearTimeout(timer); timer = setTimeout(() => AS.refresh().catch(() => {}), 120); };
    async function connect() {
      try {
        const res = await fetch('/api/events', { headers: { Authorization: 'Bearer ' + (AS.token() || ''), Accept: 'text/event-stream' }, cache: 'no-store' });
        if (res.status === 401) return toSignin();
        if (!res.ok || !res.body) throw new Error('stream');
        wait = 1000;
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            if (/^event: change/m.test(block)) onChange();
          }
        }
      } catch (e) { /* network hiccup: try again */ }
      setTimeout(connect, wait);
      wait = Math.min(wait * 2, 30000);
    }
    connect();
  }

  /** Who is signed in and what they may use; then the first snapshot. Falls back to the cache offline. */
  AS.boot = async function () {
    if (!AS.token()) { toSignin(); const e = new Error('Signed out'); e.code = 'signed_out'; throw e; }
    try {
      AS.session = await http('GET', '/api/me');
      applyState(await http('GET', '/api/state'));
      listen();
      flushOutbox();
    } catch (e) {
      if (e.code !== 'network') throw e;
      // Offline: open this tab's saved copy (matched by token) so saved appointments still show.
      let cached = null;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k.startsWith('afyaslot.cache.')) continue;
        try { const c = JSON.parse(localStorage.getItem(k)); if (c && c.token === AS.token()) cached = c; } catch (err) { /* skip */ }
      }
      if (!cached) throw e;
      AS.session = cached.me;
      applyState(cached.state);
      AS.netDown = true; // show the offline banner until the connection returns
    }
  };

  AS.can = (serviceKey) => !!(AS.session && AS.session.services.some((s) => s.key === serviceKey));
})();
