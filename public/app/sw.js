/* AfyaSlot service worker: caches the app shell so saved appointments open without a connection (DR-05, 9.6).
   API responses are never cached here; the app keeps its own copy of the patient's data. */
const CACHE = 'afyaslot-v13';
const SHELL = ['/app/', '/shared/tokens.css', '/assets/fonts/public-sans-latin.woff2', '/assets/fonts/source-serif-4-latin.woff2', '/assets/fonts/source-serif-4-latin-italic.woff2', '/app/css/app.css', '/app/icon.svg', '/app/manifest.webmanifest',
  '/shared/i18n.js', '/shared/core.js', '/app/js/api.js', '/app/js/ui.js', '/app/js/frame.js', '/app/js/patient.js', '/app/js/testing.js',
  '/app/js/desk.js', '/app/js/clinician.js', '/app/js/chp.js', '/app/js/reports.js', '/app/js/research.js', '/app/js/history.js', '/app/js/main.js', '/assets/brand/afyaslot-lockup.svg', '/assets/brand/afyaslot-lockup-reversed.svg', '/assets/brand/afyaslot-icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (fresh code when online), cached shell as fallback (works offline).
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (!/^\/(app|shared|assets\/fonts|assets\/brand)\//.test(url.pathname)) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('/app/')))
  );
});
