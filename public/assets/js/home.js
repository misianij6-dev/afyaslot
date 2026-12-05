/* AfyaSlot home page: header shadow on scroll, one-time reveals, live clinic numbers, contact form. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Developer pages moved from /projects to /contact: old links such as /projects#joshua-ogote still find the person.
  if (location.pathname === '/projects' && location.hash.length > 1 && !document.getElementById(location.hash.slice(1))) {
    location.replace('/contact' + location.hash);
  }

  // A tab that is already signed in goes straight to the app.
  let signedIn = false;
  try { signedIn = !!sessionStorage.getItem('afyaslot.token'); } catch (e) { /* ignore */ }
  if (signedIn) {
    document.querySelectorAll('a[href="/signin"], a[href="/signin#staff"]').forEach((a) => {
      a.href = '/app/';
      if (/^(Sign in|Book an appointment)$/.test(a.textContent.trim())) a.textContent = 'Open AfyaSlot';
    });
    document.querySelectorAll('.head-signin').forEach((a) => a.remove());
    document.querySelectorAll('[data-book]').forEach((a) => { a.firstChild.textContent = 'Open AfyaSlot '; });
  }

  // Header gains a hairline shadow once the page scrolls.
  const head = document.querySelector('[data-head]');
  const onScroll = () => head.toggleAttribute('data-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Roles: a tab list (arrow keys, Home and End move between tabs). Without JavaScript every panel shows.
  document.querySelectorAll('[data-tabs]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).toggleAttribute('data-hidden', !on);
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (next == null) return;
        e.preventDefault();
        select(tabs[(next + tabs.length) % tabs.length], true);
      });
    });
    box.classList.add('js-tabs');
  });
  void reduce;

  // Live numbers from the demo clinic, refreshed every 30 seconds while the tab is visible.
  const live = document.querySelector('[data-live]');
  async function refresh() {
    if (document.hidden || !live) return;
    try {
      const res = await fetch('/api/stats', { cache: 'no-store' });
      if (!res.ok) return;
      const st = await res.json();
      live.querySelectorAll('[data-stat]').forEach((el) => {
        const v = st[el.dataset.stat];
        const text = v == null ? '–' : String(v);
        if (el.textContent !== text) el.textContent = text;
      });
    } catch (e) { /* keep the last numbers */ }
  }
  setInterval(refresh, 30000);
  document.addEventListener('visibilitychange', refresh);

  // Contact form: sends to the server, keeps what was typed if something goes wrong.
  const form = document.querySelector('[data-contact]');
  if (form) {
    const msg = form.querySelector('.form-msg');
    const btn = form.querySelector('button[type=submit]');
    const say = (text, kind) => { msg.textContent = text; msg.className = 'form-msg ' + (kind || ''); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      const body = Object.fromEntries(new FormData(form));
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = 'Sending…';
      try {
        const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'afyaslot' }, body: JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const fields = (data.error && data.error.fields) || {};
          Object.keys(fields).forEach((k) => { const el = form.elements[k]; if (el) el.setAttribute('aria-invalid', 'true'); });
          const first = Object.keys(fields)[0];
          if (first && form.elements[first]) form.elements[first].focus();
          say((data.error && data.error.message) || 'Your message could not be sent. Please try again.', 'err');
        } else {
          form.reset();
          say('Thank you. Your message reached the team, and we will reply by email.', 'ok');
        }
      } catch (err) {
        say('We could not reach AfyaSlot. Check your connection and try again.', 'err');
      }
      btn.removeAttribute('aria-busy');
      btn.textContent = 'Send message';
    });
  }
})();
