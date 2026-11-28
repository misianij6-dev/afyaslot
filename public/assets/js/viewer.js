/* AfyaSlot preview panel: reports, slides and other sites open inside the page, in a side sheet,
   so nobody is sent off to Word, PowerPoint or another website.
   - Word (.docx) and PowerPoint (.pptx) are drawn in the browser by self-hosted libraries in
     /assets/vendor, loaded only the first time someone opens that kind of file.
   - PDFs use the browser's own viewer inside the panel.
   - Other sites show live when they allow being framed; otherwise our server fetches their title,
     description, picture and first paragraphs (only for links that appear on our pages).
   A native <dialog>: focus stays inside, Esc closes it, and focus goes back to the link. */
(function () {
  'use strict';

  /* ---------- tiny helpers ---------- */
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'html') n.innerHTML = v; // trusted constants only (icons)
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c instanceof Node ? c : String(c));
    return n;
  }
  const PATHS = {
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M4 19.5h16"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    slides: '<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M12 17v3M8 21h8"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5S9.4 5.2 12 2.5z"/>',
    alert: '<path d="M12 3 2 20.5h20L12 3z"/><path d="M12 10v4.5M12 17.5v.1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.1-6.5 8-6.5s7 2.3 8 6.5"/>',
  };
  const svg = (name) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'pv-ic'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.innerHTML = PATHS[name]; // trusted constants
    return s;
  };

  const loaded = {};
  const load = (file) => loaded[file] || (loaded[file] = new Promise((resolve, reject) => {
    const s = el('script', { src: '/assets/vendor/' + file });
    s.onload = resolve;
    s.onerror = () => { delete loaded[file]; s.remove(); reject(new Error('Could not load the viewer.')); };
    document.head.append(s);
  }));

  const size = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const hostOf = (u) => { try { return new URL(u, location.href).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const KINDS = {
    docx: { label: 'Word document', icon: 'doc', loading: 'Opening the document…' },
    pptx: { label: 'PowerPoint slides', icon: 'slides', loading: 'Opening the slides…' },
    pdf: { label: 'PDF', icon: 'doc', loading: 'Opening the PDF…' },
    link: { label: 'Website', icon: 'globe', loading: 'Loading a preview…' },
    person: { label: 'Team member', icon: 'user', loading: 'Opening the profile…' },
  };

  /* ---------- the panel ---------- */
  let dlg, typeEl, titleEl, subEl, actionsEl, body, run = 0, cleanups = [];

  function build() {
    titleEl = el('h2', { id: 'pv-title', class: 'pv-title', tabindex: '-1' });
    subEl = el('p', { class: 'pv-sub' });
    typeEl = el('span', { class: 'pv-type' });
    actionsEl = el('div', { class: 'pv-actions' });
    body = el('div', { class: 'pv-body' });
    dlg = el('dialog', { class: 'pv', 'aria-labelledby': 'pv-title' },
      el('div', { class: 'pv-panel' },
        el('header', { class: 'pv-head' },
          typeEl,
          el('div', { class: 'pv-heading' }, titleEl, subEl),
          actionsEl,
          el('button', { class: 'pv-close', type: 'button', 'aria-label': 'Close preview', onclick: () => dlg.close() }, svg('x'))),
        body));
    dlg.addEventListener('close', () => { run++; cleanups.forEach((f) => f()); cleanups = []; body.replaceChildren(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // click on the dimmed backdrop
    document.body.append(dlg);
  }

  function frame(kind, title, sub) {
    if (!dlg) build();
    run++;
    cleanups.forEach((f) => f()); cleanups = [];
    const k = KINDS[kind];
    typeEl.replaceChildren(svg(k.icon), el('span', null, k.label));
    titleEl.textContent = title;
    subEl.textContent = sub || '';
    actionsEl.replaceChildren();
    body.className = 'pv-body pv-' + kind;
    state(k.loading, true);
    if (!dlg.open) dlg.showModal();
    titleEl.focus({ preventScroll: true });
    return run;
  }

  function state(text, busy, action) {
    body.setAttribute('aria-busy', busy ? 'true' : 'false');
    body.replaceChildren(el('div', { class: 'pv-state' + (busy ? '' : ' pv-error'), role: busy ? 'status' : 'alert' },
      busy ? el('span', { class: 'pv-spin', 'aria-hidden': 'true' }) : svg('alert'),
      el('p', null, text), action || null));
  }

  const download = (href, name) => el('a', { class: 'pv-btn', href, download: name || '' }, svg('download'), el('span', null, 'Download'));

  /* ---------- reports and slides ---------- */
  async function openDoc(href, title) {
    const kind = (href.match(/\.(docx|pptx|pdf)(?:$|[?#])/i) || [])[1].toLowerCase();
    const name = decodeURIComponent(href.split('/').pop().split(/[?#]/)[0]);
    const my = frame(kind, title || name, name);
    actionsEl.append(download(href, name));

    if (kind === 'pdf') {
      body.setAttribute('aria-busy', 'false');
      body.replaceChildren(el('iframe', { class: 'pv-frame', src: href, title }));
      return;
    }
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error('missing');
      const buf = await res.arrayBuffer();
      if (my !== run) return;
      subEl.textContent = `${name} · ${size(buf.byteLength)}`;
      const box = el('div', { class: 'pv-doc' });

      if (kind === 'docx') {
        await load('jszip.min.js');
        await load('docx-preview.min.js');
        if (my !== run) return;
        await window.docx.renderAsync(buf, box, null, { className: 'docx', inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true, renderChanges: false, renderComments: false });
        body.replaceChildren(box);
        // Pages keep their real width (A4 or Letter); on a narrow screen the whole page is scaled down to fit.
        const fit = () => {
          const page = box.querySelector('section.docx');
          if (!page) return;
          box.style.zoom = '';
          const room = body.clientWidth - 32;
          box.style.zoom = String(Math.min(1, room / page.offsetWidth));
        };
        fit();
        window.addEventListener('resize', fit);
        cleanups.push(() => window.removeEventListener('resize', fit));
      } else {
        await load('pptx-preview.min.js');
        if (my !== run) return;
        body.replaceChildren(box);
        // The library scrolls its own box of slides, so that box fills the panel and is the only scroller.
        const width = Math.min(1000, body.clientWidth - 32);
        const viewer = window.pptxPreview.init(box, { width, height: body.clientHeight, mode: 'list' });
        await viewer.preview(buf);
        cleanups.push(() => { try { viewer.destroy(); } catch (e) { /* already gone */ } });
      }
      body.setAttribute('aria-busy', 'false');
    } catch (e) {
      if (my !== run) return;
      state(e.message === 'missing' ? 'This file is not on the site any more.' : 'This file could not be shown here. You can download it instead.', false,
        e.message === 'missing' ? null : download(href, name));
    }
  }

  /* ---------- other sites ---------- */
  async function openLink(href, title) {
    const host = hostOf(href);
    const my = frame('link', title || host, host);
    let data = null;
    try {
      const res = await fetch('/api/link-preview?url=' + encodeURIComponent(href));
      if (res.ok) data = await res.json();
    } catch (e) { /* offline: summary below */ }
    if (my !== run) return;
    body.setAttribute('aria-busy', 'false');

    if (data && data.embeddable) {
      if (data.title) titleEl.textContent = data.title;
      body.classList.add('pv-live');
      body.replaceChildren(
        el('p', { class: 'pv-note' }, svg('globe'), el('span', null, `Live view of ${host}, shown inside AfyaSlot.`)),
        el('iframe', {
          class: 'pv-frame', src: href, title: data.title || host, referrerpolicy: 'no-referrer',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox',
        }));
      return;
    }

    // The site does not let other pages show it (or could not be reached): show what it is about.
    const reached = !!(data && data.reachable !== false);
    const d = reached ? data : { title: title || host, siteName: host, description: '', paragraphs: [], image: null };
    titleEl.textContent = d.title || title || host;
    body.replaceChildren(el('article', { class: 'pv-card' },
      d.image ? el('img', { class: 'pv-card-img', src: d.image, alt: '' }) : null,
      el('div', { class: 'pv-card-body' },
        el('p', { class: 'pv-card-site' }, d.siteName || host),
        el('h3', { class: 'pv-card-title' }, d.title || title || host),
        d.description ? el('p', { class: 'pv-card-desc' }, d.description) : null,
        (d.paragraphs || []).map((p) => el('p', { class: 'pv-card-text' }, p)),
        el('p', { class: 'pv-note pv-note-quiet' }, svg('alert'), el('span', null, reached
          ? `${host} does not allow other websites to show it inside a window, so this is a summary of the page.`
          : `${host} does not allow previews, so we cannot show this page inside AfyaSlot.`)))));
  }

  /* ---------- team members: the profile is already in the page, in a <template> ---------- */
  function openMember(a) {
    const tpl = document.getElementById('member-' + a.dataset.member);
    if (!tpl) { location.href = a.href; return; }
    frame('person', a.dataset.title, a.dataset.sub);
    body.setAttribute('aria-busy', 'false');
    body.replaceChildren(tpl.content.cloneNode(true));
  }

  /* ---------- any link marked data-preview opens here (Ctrl or Cmd-click still opens normally) ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-preview]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const title = a.dataset.title || a.textContent.trim();
    if (a.dataset.preview === 'member') openMember(a);
    else if (a.dataset.preview === 'doc') openDoc(a.getAttribute('href'), title);
    else openLink(a.getAttribute('href'), title); // exactly as written: the server matches it against our own links
  });
})();
