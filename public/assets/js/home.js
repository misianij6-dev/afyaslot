/* AfyaSlot home page: header shadow on scroll, one-time reveals, live clinic numbers, contact form. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A tab that is already signed in goes straight to the app.
  let signedIn = false;
  try { signedIn = !!sessionStorage.getItem('afyaslot.token'); } catch (e) { /* ignore */ }
  if (signedIn) {
    document.querySelectorAll('a[href="/signin"], a[href="/signin#staff"]').forEach((a) => {
      a.href = '/app/';
      if (/^(Sign in|Book an appointment)$/.test(a.textContent.trim())) a.textContent = 'Open AfyaSlot';
    });
  }

  // Header gains a hairline shadow once the page scrolls.
  const head = document.querySelector('[data-head]');
  const onScroll = () => head.toggleAttribute('data-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal each block once as it enters the viewport; siblings stagger by 60 ms.
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    items.forEach((el) => {
      const siblings = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
      el.style.setProperty('--d', `${Math.min(siblings.indexOf(el), 5) * 60}ms`);
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  }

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
