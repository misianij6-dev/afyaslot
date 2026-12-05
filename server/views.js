'use strict';
/* Server-rendered pages: the public home page and the sign-in page. */

// Build version: the deployed commit on Render, else the start time. Added to code URLs to bust old caches.
const BUILD = (process.env.RENDER_GIT_COMMIT || Date.now().toString(36)).slice(0, 10);
const v = (url) => `${url}?v=${BUILD}`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const img = (name, alt, sizes, cls, eager) => `<img class="${cls || ''}" src="/assets/img/${name}-1600.webp"
  srcset="/assets/img/${name}-800.webp 800w, /assets/img/${name}-1600.webp 1600w" sizes="${sizes}"
  alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;

function head(title, description) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#153462">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="/assets/img/ward-1600.webp">
  <link rel="icon" href="${v('/assets/brand/afyaslot-icon.svg')}" type="image/svg+xml">
  <link rel="icon" href="${v('/assets/brand/favicon-32.png')}" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${v('/assets/brand/apple-touch-icon.png')}">
  <link rel="preload" href="/assets/fonts/public-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/source-serif-4-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${v('/shared/tokens.css')}">
  <link rel="stylesheet" href="${v('/assets/css/site.css')}">
</head>`;
}

/* Outline icons, same 24px grid and stroke as the app (public/app/js/ui.js). Always next to words. */
const ICONS = {
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  door: '<path d="M5 21V4h11v17"/><path d="M3 21h18M13 12v.1"/>',
  chart: '<path d="M3.5 20.5h17"/><path d="M7 17v-5M12 17V6.5M17 17v-8"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5S9.4 5.2 12 2.5z"/>',
  text: '<path d="M4 7V5h11v2M9.5 5v14M7 19h5"/><path d="M14 12v-1.5h7V12M17.5 10.5V19M16 19h3"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><path d="M12 19.5v.1"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m8.8 12.2 2.2 2.2 4.3-4.4"/>',
  walk: '<circle cx="13" cy="4.5" r="2"/><path d="M10 21l2-6 3 3v3M8.5 12l1.5-4.5 3.5 1 2 3.5 2.5 1"/>',
  coin: '<circle cx="12" cy="12" r="9.5"/><path d="M14.8 9.2c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.3 0 1.2-1.3 2.1-3 2.1-1.3 0-2.4-.6-3-1.5M12 6v1.8M12 16.3V18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c1.8.8 3 2.6 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.1-6.5 8-6.5s7 2.3 8 6.5"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="13" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2"/>',
};
const ico = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

// The team's logo (public/assets/brand, built by tools/make_logo.py). Versioned URLs, so a new logo is never hidden by a cached old one.
const logo = `<a class="logo" href="/" aria-label="AfyaSlot home"><img src="${v('/assets/brand/afyaslot-lockup.svg')}" alt="" width="148" height="40"></a>`;
const logoReversed = `<a class="logo" href="/" aria-label="AfyaSlot home"><img src="${v('/assets/brand/afyaslot-lockup-reversed.svg')}" alt="" width="148" height="40"></a>`;

/* Links open in the preview panel (assets/js/viewer.js) instead of leaving AfyaSlot:
   our own reports and slides render in the page, other sites show live or as a summary. */
const DOC = /\.(docx|pptx|pdf)$/i;
const docType = (href) => (href.match(DOC) || [])[1].toLowerCase();
const DOC_LABEL = { docx: 'Word', pptx: 'PowerPoint', pdf: 'PDF' };

function previewLink(href, label, cls) {
  const c = cls ? ` class="${cls}"` : '';
  if (DOC.test(href) && href.startsWith('/')) {
    const t = docType(href);
    return `<a${c} href="${esc(href)}" data-preview="doc" data-title="${esc(label)}">${esc(label)} <span class="doc-tag doc-${t}">${DOC_LABEL[t]}</span></a>`;
  }
  if (/^https?:\/\//i.test(href)) return `<a${c} href="${esc(href)}" data-preview="link" data-title="${esc(label)}">${esc(label)}</a>`;
  return `<a${c} href="${esc(href)}">${esc(label)}</a>`;
}

/** Escapes text and turns any web address in it into a preview link (for bios). */
function linkify(text) {
  const URL_RE = /https?:\/\/[^\s<>"')]+[^\s<>"').,;:!?]/g;
  let out = '';
  let last = 0;
  for (const m of String(text).matchAll(URL_RE)) {
    out += esc(text.slice(last, m.index)) + previewLink(m[0], m[0].replace(/^https?:\/\/(www\.)?/, ''));
    last = m.index + m[0].length;
  }
  return out + esc(String(text).slice(last));
}

const initials = (name) => esc((name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase());

/** One header for every public page. On the home page the section links are in-page anchors. */
function siteHeader(page, signedIn) {
  const base = page === 'home' ? '' : '/';
  const item = (href, label, current) => `<li><a href="${href}"${current ? ' aria-current="page"' : ''}>${label}</a></li>`;
  return `<header class="site-head" data-head>
    <div class="wrap head-row">
      ${logo}
      <nav class="site-nav" aria-label="Main">
        <ul>
          ${item('/', 'Home', page === 'home')}
          ${item('/projects', 'Projects', page === 'projects')}
          ${item('/contact', 'Contact', page === 'contact')}
        </ul>
      </nav>
      <div class="head-actions">
        ${signedIn ? '' : '<a class="head-signin" href="/signin">Sign in</a>'}
        ${signedIn ? `<a class="btn btn-sm btn-primary" href="/app/">Open app</a>` : `<a class="btn btn-sm btn-primary" href="/signin" data-book><span>Book<span class="head-long"> an appointment</span></span></a>`}
      </div>
    </div>
  </header>`;
}

/** Live numbers from the demo clinic as one status line (refreshed by home.js). */
function liveLine(st) {
  return `<div class="live" data-live aria-live="polite">
      <p class="live-where"><span class="live-dot" aria-hidden="true"></span>Live at ${esc(st.clinicName)}</p>
      <p class="live-stats"><span><b data-stat="bookedToday">${st.bookedToday}</b> booked today</span><span><b data-stat="freeToday">${st.freeToday}</b> free times left today</span></p>
      <p class="live-next">Next free time: <b data-stat="nextFree">${esc(st.nextFree || '–')}</b></p>
    </div>`;
}

function siteFooter(page, signedIn) {
  const base = page === 'home' ? '' : '/';
  const col = (title, links) => `<div class="foot-col"><p class="foot-h">${title}</p><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></div>`;
  return `<footer class="site-foot">
    <div class="wrap">
      <div class="foot-top">
        <div class="foot-brand">
          ${logoReversed}
          <p>Clinic appointment booking for outpatient clinics, on the web and by USSD, in English and Kiswahili.</p>
          <div class="foot-cta">
            ${signedIn ? '<a class="btn btn-sm btn-primary" href="/app/">Open the app</a>' : '<a class="btn btn-sm btn-primary" href="/signin" data-book>Book an appointment</a>'}
            <a class="btn btn-sm btn-ondark" href="/signin#staff">Staff sign in</a>
          </div>
        </div>
        <nav class="foot-cols" aria-label="Footer">
          ${col('Product', [[base + '#product', 'How it works'], [base + '#roles', 'Roles'], [base + '#inclusion', 'Accessibility']])}
          ${col('Project', [['/projects', 'Milestones'], ['/projects#documents', 'Reports and slides'], ['/contact', 'The developers']])}
          ${col('Get started', [['/signin', 'Sign in'], ['/signin#register', 'Create an account'], ['/contact#message', 'Contact us']])}
        </nav>
      </div>
      <div class="foot-bottom">
        <p>© 2026 AfyaSlot. A BIT 2305 Human-Computer Interaction group project.</p>
        <p>Mwangaza Health Centre and its phone number are fictional. In an emergency, call 999 or 112.</p>
      </div>
    </div>
  </footer>`;
}

const DOC_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/></svg>';
const SLIDES_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="4" width="19" height="13" rx="1.5"/><path d="M12 17v3.5M8 20.5h8M7 13l3-3 2.5 2 4-4"/></svg>';

/** One document or link of a milestone, as a row: icon, name, what it is. All rows look alike;
    the evidence document is first and carries the accent tint. */
function msDoc(href, label, evidence) {
  const isDoc = DOC.test(href) && href.startsWith('/');
  const t = isDoc ? docType(href) : null;
  const icon = t === 'pptx' ? SLIDES_ICON : isDoc ? DOC_ICON : ico('arrow');
  const kind = isDoc ? DOC_LABEL[t] : 'Open';
  const attrs = isDoc ? ` data-preview="doc" data-title="${esc(label)}"` : /^https?:\/\//i.test(href) ? ` data-preview="link" data-title="${esc(label)}"` : '';
  return `<li><a class="ms-doc${evidence ? ' ms-doc-main' : ''}" href="${esc(href)}"${attrs}>${icon}<span class="ms-doc-label">${esc(label)}</span><span class="ms-doc-kind">${kind}</span></a></li>`;
}

function milestone(m, i) {
  const status = { done: 'Done', current: 'In progress', next: 'Coming up' }[m.status] || 'Coming up';
  // the evidence document comes first, named for where the milestone stands
  const proofLabel = { done: 'How this milestone was met', current: 'Progress so far', next: 'What is planned' }[m.status] || 'What is planned';
  const docs = [m.evidence ? msDoc(m.evidence, proofLabel, true) : '', ...(m.links || []).map((l) => msDoc(l.href, l.label))].filter(Boolean);
  return `<li class="ms ms-${esc(m.status || 'next')}">
      <span class="ms-n" aria-hidden="true">${i + 1}</span>
      <div class="ms-body">
        <div class="ms-head"><h3>${esc(m.title)}</h3><span class="ms-status">${status}</span></div>
        <p>${esc(m.summary)}</p>
        ${docs.length ? `<ul class="ms-docs" aria-label="${esc(m.title)}: documents">${docs.join('')}</ul>` : ''}
      </div>
    </li>`;
}

const COURSE_NAME = 'BIT 2305 Human-Computer Interaction';

/* Team: each card opens the member's profile in the preview panel (viewer.js). The card is a real link to
   their section of the Projects page, so it still works without JavaScript. */
function memberProfile(m, list) {
  const links = [
    m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : '',
    m.profileUrl ? previewLink(m.profileUrl, 'Profile') : '',
    ...(m.links || []).filter((l) => !/^\/(projects|contact)/.test(String(l.href))).map((l) => previewLink(l.href, l.label)),
  ].filter(Boolean);
  return `<div class="mp">
      <div class="mp-head">
        ${m.photo ? `<img class="mp-photo" src="${esc(m.photo)}" alt="">` : `<span class="mp-photo" aria-hidden="true">${initials(m.name)}</span>`}
        <div><p class="mp-name">${esc(m.name)}</p><p class="mp-role">${esc(m.role || 'Team member')} · ${esc(COURSE_NAME)}</p></div>
      </div>
      ${m.bio ? `<p class="mp-bio">${linkify(m.bio)}</p>` : ''}
      ${(m.details || []).length ? `<dl class="mp-details">${m.details.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.text)}</dd></div>`).join('')}</dl>` : ''}
      ${links.length ? `<p class="mp-links">${links.join(' ')}</p>` : ''}
      <h3 class="mp-h">Projects</h3>
      ${list.length ? `<ul class="mp-projects">${list.map((p) => `
        <li>
          <div class="proj-top"><strong>${esc(p.title)}</strong>${p.year ? `<span class="proj-year">${esc(p.year)}</span>` : ''}</div>
          ${p.description ? `<p>${esc(p.description)}</p>` : ''}
          ${(p.tags || []).length ? `<ul class="proj-tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${outLink(p.url, 'Visit site', 'btn btn-sm btn-primary')}
        </li>`).join('')}</ul>` : '<p class="mp-none">No projects listed yet.</p>'}
    </div>`;
}

function teamMarkup(team, projectsData) {
  if (!team.members || !team.members.length) {
    return `<div class="team-empty">
        <p class="h3">Profiles are on their way</p>
        <p>The students who designed and built AfyaSlot will introduce themselves here, with their roles and what each of them contributed.</p>
      </div>`;
  }
  const projectsOf = (name) => (((projectsData && projectsData.members) || []).find((p) => p.name === name) || {}).projects || [];
  return `<ul class="team-grid">${team.members.map((m) => {
    const id = slug(m.name);
    const list = projectsOf(m.name);
    return `
      <li class="member">
        <a class="member-open" href="/contact#${id}" data-preview="member" data-member="${id}" data-title="${esc(m.name)}" data-sub="${esc(m.role || 'Team member')}">
          ${m.photo ? `<img class="member-photo" src="${esc(m.photo)}" alt="" loading="lazy">` : `<span class="member-photo member-initials" aria-hidden="true">${initials(m.name)}</span>`}
          <span class="member-name">${esc(m.name)}</span>
          <span class="member-role">${esc(m.role || 'Team member')}</span>
          <span class="member-meta">${list.length} ${list.length === 1 ? 'project' : 'projects'}<span class="member-cue">View profile ${ico('arrow')}</span></span>
        </a>
        <template id="member-${id}">${memberProfile(m, list)}</template>
      </li>`;
  }).join('')}
    </ul>`;
}

/* The product as it looks, drawn in HTML: the front desk's list of today's appointments and a patient's booking
   confirmation. Names here are illustrative; the live numbers on the page come from the demo clinic. */
function heroProduct() {
  const row = (time, name, svc, pill, cls) => `<li class="a-row"><span class="a-time">${time}</span><span class="a-who"><b>${name}</b><span>${svc}</span></span><span class="q-pill ${cls}">${pill}</span></li>`;
  return `<figure class="hero-product">
          <div class="ui-window">
            <div class="ui-bar"><span class="ui-brand"><img src="${v('/assets/brand/afyaslot-icon.svg')}" alt="" width="20" height="20"> Appointments</span><span class="ui-clock">Tue 3 Dec, 10:24</span></div>
            <div class="ui-body">
              <div class="ui-side" aria-hidden="true"><span class="on"></span><span></span><span></span></div>
              <div class="ui-main">
                <div class="ui-days" aria-hidden="true"><span class="on"><b>Today</b>14 booked</span><span><b>Wed</b>11 booked</span><span><b>Thu</b>9 booked</span><span><b>Fri</b>12 booked</span></div>
                <ol class="ui-list">
                  ${row('9:45', 'Amina H.', 'See a doctor', 'Attended', 'p-green')}
                  ${row('10:00', 'Kamau N.', 'Dental', 'Missed', 'p-red')}
                  ${row('10:30', 'Baraka M.', 'Child clinic', 'Booked', 'p-navy')}
                  ${row('10:45', 'Grace W.', 'See a doctor', 'Booked', 'p-navy')}
                  ${row('11:00', 'Otieno J.', 'Blood pressure', 'Booked', 'p-navy')}
                </ol>
              </div>
            </div>
          </div>
          <div class="ui-phone">
            <p class="ph-head">${ico('check')} Appointment booked</p>
            <div class="ph-ticket"><span class="ph-no">Reference</span><span class="ph-pos">AF7Q2</span><span class="ph-text">Wed 4 Dec, 10:30 a.m.</span></div>
            <p class="ph-note">${ico('calendar')} Add to calendar</p>
          </div>
          <figcaption class="vh">AfyaSlot's appointment list for today, with each patient marked attended, missed or booked, and a patient's phone showing a booking confirmation with its reference.</figcaption>
        </figure>`;
}

const STEPS = [
  ['user', 'Choose who it is for', 'Yourself, a child or an older parent. Family members are saved, so the next booking is one tap.'],
  ['door', 'Choose the service', 'Each service shows the days it runs, what it costs and whether SHA covers it.'],
  ['calendar', 'Pick a free time', 'Only free times are shown. If someone takes yours first, AfyaSlot offers the next free ones.'],
  ['check', 'Confirm', 'You get a reference, what to bring, and a calendar entry. Over USSD, an SMS confirms it.'],
  ['clock', 'Change or cancel', 'Reschedule or cancel up to 2 hours before, as easily as you booked. The time goes back to others.'],
];

const ROLES = [
  ['patients', 'Patients', 'user', 'phone-woman', 'A young woman in a yellow raincoat uses her smartphone on a city street',
    'A light web app that works in any browser, on small, low-cost phones and on slow connections. On a basic phone, a USSD menu does the same.',
    ['Book for yourself, a child or an older parent', 'See the days a service runs, what it costs and whether SHA covers it', 'Reschedule or cancel as easily as you booked', 'Your appointments open even with no connection']],
  ['desk', 'Front desk', 'monitor', 'nurses', 'Four nurses in blue uniforms and white hijabs',
    "One list of the day's appointments, for today or any day this week.",
    ['Book on behalf of a patient who phones or comes in', 'Reschedule or cancel for them', 'Mark each appointment attended or missed', 'Close any past appointments left open']],
  ['clinicians', 'Clinicians', 'user', 'clinician', 'A doctor in gloves treats a patient in a hospital chair while a colleague watches',
    'Your booked appointments by day, without paper registers.',
    ['See who is booked for your services', 'Block time for an emergency, ward round or leave', 'Ask affected patients to choose a new time', 'Bookable places per service at a glance']],
  ['admin', 'Administrators', 'sliders', null, null,
    'Set up the clinic so the right times are bookable.',
    ['Services, opening days and slot lengths', 'Places per time slot', 'Places kept free for people who come without booking', 'Staff accounts and what each role can use']],
];

function adminMock() {
  const row = (name, days, len, places) => `<li><b>${name}</b><span>${days}</span><span>${len}</span><span>${places}</span></li>`;
  return `<div class="mock-dash" role="img" aria-label="The administrator's settings: each service with its days, slot length and places per slot.">
          <p class="md-h">Services, days and slots</p>
          <ul class="md-rows">
            ${row('See a doctor', 'Mon to Sat', '15 min', '3 places')}
            ${row('Child clinic', 'Mon, Wed, Fri', '15 min', '2 places')}
            ${row('Pregnancy check-up', 'Tue, Thu', '20 min', '2 places')}
            ${row('Dental', 'Mon, Thu', '30 min', '1 place')}
          </ul>
          <p class="md-note">35% of each day kept free for people who come without booking</p>
        </div>`;
}

function rolePanel([id, label, , photo, alt, lead, points], i) {
  return `<div class="role-panel" id="role-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0"${i ? ' data-hidden' : ''}>
          <div class="role-copy">
            <h3>${esc(label)}</h3>
            <p>${esc(lead)}</p>
            <ul class="checks">${points.map((p) => `<li>${ico('check')}<span>${esc(p)}</span></li>`).join('')}</ul>
          </div>
          <div class="role-media">${photo ? `<figure class="photo">${img(photo, alt, '(max-width: 900px) 100vw, 40vw')}</figure>` : adminMock()}</div>
        </div>`;
}

const INCLUDE = [
  ['globe', 'English and Kiswahili', 'Switchable on every screen, with times the way East Africa tells them.'],
  ['text', 'Large, clear text', 'Big touch targets, readable on a 360-pixel screen.'],
  ['phone', 'Any phone', 'Smartphones use the web app. Basic phones book, check and cancel through a USSD menu.'],
  ['wifi', 'Works on slow connections', 'Saved appointments open with no connection at all.'],
  ['shield', 'Private by design', 'Other patients never see your details, and we keep only what an appointment needs.'],
  ['coin', 'Free to book', 'No deposit, no hidden charges, and cancelling is as easy as booking.'],
];

function home({ stats, project, team, projects: projectsData, me }) {
  const signedIn = !!me;
  return `${head('AfyaSlot: clinic appointment booking', 'Book, reschedule or cancel a clinic appointment on your smartphone, computer or any phone by USSD, in English or Kiswahili.')}
<body class="home">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('home', signedIn)}
  <main id="main">
    <section class="hero" aria-labelledby="hero-h">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <h1 id="hero-h">Book a clinic appointment from any phone, in under a minute.</h1>
          <p class="lede">AfyaSlot lets patients book, reschedule and cancel outpatient appointments in English or Kiswahili, on a smartphone or by USSD. The front desk and clinicians see the same appointments, and mark who came.</p>
          <div class="cta-row">
            <a class="btn btn-primary" href="/signin" data-book>Book an appointment ${ico('arrow')}</a>
            <a class="btn btn-secondary" href="/signin#staff">Staff sign in</a>
          </div>
          ${liveLine(stats)}
        </div>
        ${heroProduct()}
      </div>
    </section>

    <section class="section why" aria-labelledby="problem-h">
      <div class="wrap why-grid">
        <h2 id="problem-h">Booking a clinic visit still means a phone line nobody answers.</h2>
        <div class="why-copy">
          <p>At many outpatient clinics, the only way to get an appointment is to call at opening time or come in person. Lines are busy, nobody confirms the time in writing, and changing or cancelling an appointment means another trip.</p>
          <p>The few booking websites that exist are slow, English-only and hard to read, which leaves out older patients, people with low vision and people with basic phones. Front-desk staff keep appointments in paper registers and cannot tell who is coming.</p>
        </div>
      </div>
    </section>

    <section class="section section-mist" id="product" aria-labelledby="product-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="product-h">Five steps from wanting a visit to a confirmed time.</h2>
          <p>The same free times, whether patients book on the web, by USSD, or the front desk books for them.</p>
        </div>
        <ol class="flow">${STEPS.map(([icon, title, text]) => `
          <li><span class="flow-ic">${ico(icon)}</span><h3>${title}</h3><p>${text}</p></li>`).join('')}
        </ol>
      </div>
    </section>

    <section class="section" id="roles" aria-labelledby="roles-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="roles-h">One set of appointments, seen four ways.</h2>
          <p>Each person signs in to the tools for their job, and sees only the appointments and details their role needs.</p>
        </div>
        <div class="roles" data-tabs>
          <div class="role-tabs" role="tablist" aria-label="Roles">${ROLES.map(([id, label, icon], i) => `
            <button class="role-tab" id="tab-${id}" type="button" role="tab" aria-controls="role-${id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${ico(icon)}<span>${esc(label)}</span></button>`).join('')}
          </div>
          ${ROLES.map(rolePanel).join('')}
        </div>
      </div>
    </section>

    <section class="section section-ink" id="inclusion" aria-labelledby="inclusion-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="inclusion-h">Built to include everyone.</h2>
          <p>Designed with older adults, people with low vision, people on low-cost phones and people who are unwell and anxious in mind.</p>
        </div>
        <ul class="incl">${INCLUDE.map(([icon, title, text]) => `
          <li>${ico(icon)}<div><h3>${title}</h3><p>${text}</p></div></li>`).join('')}
        </ul>
      </div>
    </section>

    <section class="section section-mist" id="team" aria-labelledby="team-h">
      <div class="wrap">
        <div class="section-head section-head-row">
          <div><h2 id="team-h">The team</h2><p>${esc(team.intro || 'Students in BIT 2305 Human-Computer Interaction.')}</p></div>
          <div class="cta-row"><a class="btn btn-secondary btn-sm" href="/projects">Project milestones ${ico('arrow')}</a><a class="btn btn-secondary btn-sm" href="/contact">Contact the developers ${ico('arrow')}</a></div>
        </div>
        ${teamMarkup(team, projectsData)}
      </div>
    </section>

  </main>

  ${siteFooter('home', signedIn)}
  <script src="${v('/assets/js/home.js')}" defer></script>
  <script src="${v('/assets/js/viewer.js')}" defer></script>
</body>
</html>`;
}

function signin({ accounts, password, patients, demoMode, minPassword }) {
  const fmtPhone = (p) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  return `${head('Sign in | AfyaSlot', 'Sign in to AfyaSlot as a patient or a member of clinic staff.')}
<body class="signin-page">
  <a class="skip" href="#signin">Skip to sign in</a>
  <div class="signin">
    <aside class="signin-art">
      ${img('newborn', 'A nurse in a gown tends to a newborn in a hospital nursery', '(max-width: 900px) 100vw, 45vw', 'signin-photo', true)}
      <div class="signin-art-copy">
        ${logoReversed}
        <p class="signin-quote">Book online. Arrive at your time.</p>
      </div>
    </aside>
    <main class="signin-main" id="signin">
      <div class="signin-card">
        <div class="signin-top">
          <a class="back-home" href="/" data-t="si_home">Back to home</a>
          <button class="lang-btn" type="button" data-lang>Kiswahili</button>
        </div>

        <section class="panel" data-panel="login" aria-labelledby="login-h">
          <h1 id="login-h" data-t="si_title">Sign in to AfyaSlot</h1>
          <p class="si-lead" data-t="si_lead">Patients use their phone number. Clinic staff use their work email.</p>
          <form class="step" data-login novalidate>
            <div class="field">
              <label for="identifier" data-t="id_label">Phone number or work email</label>
              <input id="identifier" name="identifier" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="0712 345 678" aria-describedby="login-msg">
            </div>
            <div class="field">
              <label for="password" data-t="password_label">Password</label>
              <input id="password" name="password" type="password" autocomplete="current-password" aria-describedby="login-msg">
            </div>
            <p class="form-msg" id="login-msg" role="alert"></p>
            <button class="btn btn-primary btn-block" type="submit" data-t="sign_in">Sign in</button>
          </form>
          <p class="switch-line"><span data-t="new_patient">New patient?</span> <button class="link-btn" type="button" data-show="register" data-t="create_account">Create an account</button></p>
        </section>

        <section class="panel" data-panel="register" aria-labelledby="reg-h" hidden>
          <h1 id="reg-h" data-t="reg_h">Create a patient account</h1>
          <p class="si-lead" data-t="reg_lead">We only keep your name, phone number and year of birth.</p>
          <form class="step" data-register novalidate>
            <div class="field"><label for="reg-name" data-t="name_label">Full name</label><input id="reg-name" name="name" autocomplete="name" aria-describedby="reg-name-msg"><p class="form-msg" id="reg-name-msg"></p></div>
            <div class="field"><label for="reg-phone" data-t="phone_label">Your phone number</label><input id="reg-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0712 345 678" aria-describedby="reg-phone-msg"><p class="form-msg" id="reg-phone-msg"></p></div>
            <div class="field"><label for="reg-yob" data-t="yob_label">Year of birth</label><input id="reg-yob" name="yob" inputmode="numeric" maxlength="4" autocomplete="bday-year" class="input-short" aria-describedby="reg-yob-msg"><p class="form-msg" id="reg-yob-msg"></p></div>
            <div class="field">
              <label for="reg-password" data-t="pw_new_label">Choose a password</label>
              <p class="hint" id="reg-pw-hint" data-t="pw_hint">At least ${minPassword} characters.</p>
              <input id="reg-password" name="password" type="password" autocomplete="new-password" aria-describedby="reg-pw-hint reg-password-msg"><p class="form-msg" id="reg-password-msg"></p>
            </div>
            <div class="check">
              <input id="reg-consent" name="consent" type="checkbox" aria-describedby="reg-consent-msg">
              <label for="reg-consent" data-t="reg_consent">I agree that Mwangaza Health Centre can keep my name, phone number and year of birth to manage my appointments.</label>
            </div>
            <p class="form-msg" id="reg-consent-msg"></p>
            <p class="form-msg" data-reg-msg role="alert"></p>
            <button class="btn btn-primary btn-block" type="submit" data-t="create_btn">Create account</button>
          </form>
          <p class="switch-line"><span data-t="have_account">Already have an account?</span> <button class="link-btn" type="button" data-show="login" data-t="sign_in">Sign in</button></p>
        </section>


        ${demoMode ? `<details class="demo">
          <summary>Demo accounts for testing</summary>
          <p>This is a prototype with made-up data. Each account shows what that role can see and do. Select an account to fill in the form, then press Sign in.</p>
          <p>Each browser tab keeps its own sign-in, so you can open several tabs and sign in as a different role in each.</p>
          <div class="demo-table-wrap">
          <table class="demo-table">
            <thead><tr><th scope="col">Account</th><th scope="col">Sign in with</th></tr></thead>
            <tbody>
              ${patients.map((p) => `<tr><td>Patient<span class="demo-who">${esc(p.name)}</span></td><td><button class="link-btn" type="button" data-fill="${esc(p.phone)}">${esc(fmtPhone(p.phone))}</button><span class="demo-pw">Password <code>${esc(password)}</code></span></td></tr>`).join('')}
              ${accounts.map((a) => `<tr><td>${esc(a.role)}<span class="demo-who">${esc(a.name)}</span></td><td><button class="link-btn" type="button" data-fill="${esc(a.email)}">${esc(a.email)}</button><span class="demo-pw">Password <code>${esc(password)}</code></span></td></tr>`).join('')}
            </tbody>
          </table>
          </div>
          <p class="small">New patients can also create their own account with any Kenyan mobile number.</p>
        </details>` : ''}
      </div>
    </main>
  </div>
  <script src="${v('/shared/i18n.js')}"></script>
  <script src="${v('/shared/core.js')}"></script>
  <script src="${v('/assets/js/signin.js')}"></script>
</body>
</html>`;
}

const EXT_ICON = '<svg class="ext-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';

/** A project's own site: the one place where we do send visitors elsewhere, in a new tab, said out loud. */
function outLink(href, label, cls) {
  let host;
  try { host = /^https?:\/\//i.test(href || '') && new URL(href).hostname.replace(/^www\./, ''); } catch (e) { host = null; } // a typo in projects.json must not break the page
  return host ? `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${EXT_ICON}<span class="vh"> (opens ${esc(host)} in a new tab)</span></a>` : '';
}

function projectCard(p) {
  return `<li class="proj">
          <div class="proj-top"><h3>${esc(p.title)}</h3>${p.year ? `<span class="proj-year">${esc(p.year)}</span>` : ''}</div>
          ${p.description ? `<p class="proj-desc">${esc(p.description)}</p>` : ''}
          ${(p.tags || []).length ? `<ul class="proj-tags" aria-label="Built with">${p.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          <p class="proj-links">${outLink(p.url, 'Visit site', 'btn btn-sm btn-primary')}${outLink(p.repo, 'Source code', 'btn btn-sm btn-secondary')}</p>
        </li>`;
}

/** Every Word report and PowerPoint deck across the milestones, gathered in one place. */
function documentIndex(milestones) {
  const reports = [];
  const slides = [];
  milestones.forEach((m, i) => {
    const all = [...(m.links || []), ...(m.evidence ? [{ href: m.evidence, label: `Milestone ${i + 1}: how it was met` }] : [])];
    all.filter((l) => DOC.test(l.href) && l.href.startsWith('/')).forEach((l) => (docType(l.href) === 'pptx' ? slides : reports).push(l));
  });
  const group = (id, title, icon, list) => list.length ? `<section class="docs-group" aria-labelledby="${id}">
          <h3 id="${id}">${icon}${title} <span>${list.length}</span></h3>
          <ul class="ms-docs">${list.map((l) => msDoc(l.href, l.label)).join('')}</ul>
        </section>` : '';
  return group('docs-slides', 'PowerPoint presentations', SLIDES_ICON, slides) + group('docs-reports', 'Word reports', DOC_ICON, reports);
}

/** Projects: the AfyaSlot milestones, each with its Word reports and PowerPoint slides. */
function projects({ project }) {
  const list = (project && project.milestones) || [];
  const done = list.filter((m) => m.status === 'done').length;
  return `${head('Projects | AfyaSlot', 'The AfyaSlot project milestones, with every Word report and PowerPoint presentation.')}
<body class="projects-page">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('projects', false)}
  <main id="main">
    <section class="page-hero">
      <div class="wrap">
        <h1>Projects</h1>
        <p class="lede">${esc((project && project.intro) || 'AfyaSlot, our BIT 2305 Human-Computer Interaction group project.')}</p>
        ${list.length ? `<p class="small">${done} of ${list.length} milestones done. Reports and slides open here, in the page.</p>` : ''}
      </div>
    </section>
    <div class="wrap pm-wrap">
      <section class="pg-sec" aria-labelledby="milestones-h">
        <h2 id="milestones-h" class="pg-h">Project milestones</h2>
        <ol class="milestones">${list.map(milestone).join('')}</ol>
      </section>
      <section class="pg-sec" id="documents" aria-labelledby="documents-h">
        <h2 id="documents-h" class="pg-h">Reports and slides</h2>
        <p class="pg-sub">Every PowerPoint presentation and Word report from the milestones above.</p>
        ${documentIndex(list)}
      </section>
    </div>
  </main>
  ${siteFooter('projects', false)}
  <script src="${v('/assets/js/home.js')}" defer></script>
  <script src="${v('/assets/js/viewer.js')}" defer></script>
</body>
</html>`;
}

/** Contact: one developer page per team member (profile, contact, projects), then the message form. */
function contact({ projects: data, team }) {
  const people = (team && team.members) || [];
  const projectsOf = (name) => (((data && data.members) || []).find((p) => p.name === name) || {}).projects || [];
  const devs = people.map((m) => {
    const id = slug(m.name);
    const list = projectsOf(m.name);
    const links = (m.links || []).filter((l) => !/^\/(projects|contact)/.test(String(l.href))).map((l) => previewLink(l.href, l.label));
    return `
      <section class="pm dev" id="${id}" aria-labelledby="${id}-h">
        <div class="pm-head">
          ${m.photo ? `<img class="pm-photo" src="${esc(m.photo)}" alt="" loading="lazy">` : `<span class="pm-photo" aria-hidden="true">${initials(m.name)}</span>`}
          <div><h2 id="${id}-h">${esc(m.name)}</h2><p>${esc(m.role || 'Team member')} · ${esc(COURSE_NAME)}</p></div>
        </div>
        <div class="dev-grid">
          <div>
            ${m.bio ? `<p class="dev-bio">${linkify(m.bio)}</p>` : ''}
            ${m.email ? `<p class="dev-contact"><a class="btn btn-sm btn-primary" href="mailto:${esc(m.email)}">Email ${esc(m.name.split(' ')[0])}</a><span class="dev-email">${esc(m.email)}</span></p>` : ''}
            ${links.length ? `<p class="mp-links">${links.join(' ')}</p>` : ''}
          </div>
          ${(m.details || []).length ? `<dl class="mp-details">${m.details.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.text)}</dd></div>`).join('')}</dl>` : ''}
        </div>
        <h3 class="dev-h">Projects <span>${list.length}</span></h3>
        ${list.length ? `<ul class="proj-grid">${list.map(projectCard).join('')}</ul>` : '<p class="pm-none">No projects listed yet.</p>'}
      </section>`;
  }).join('');

  return `${head('Contact | AfyaSlot', 'The developers behind AfyaSlot: profiles, contact details and the projects each has built.')}
<body class="projects-page">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('contact', false)}
  <main id="main">
    <section class="page-hero">
      <div class="wrap">
        <h1>Contact</h1>
        <p class="lede">The developers behind AfyaSlot. Write to any of us directly, or send the team a message.</p>
      </div>
    </section>
    <div class="wrap pm-wrap">
      ${people.length ? `<nav class="pm-jump" aria-label="Developers">
        <ul>${people.map((m) => `<li><a href="#${slug(m.name)}">${esc(m.name)}</a></li>`).join('')}<li><a href="#message">Send a message</a></li></ul>
      </nav>` : ''}${devs}
    </div>

    <section class="section section-mist" id="message" aria-labelledby="contact-h">
      <div class="wrap contact-grid">
        <div class="section-head">
          <h2 id="contact-h">Get in touch</h2>
          <p>Questions about AfyaSlot, or would you like to take part in a usability test? Patients, caregivers and clinic staff are all welcome.</p>
          <p class="small">AfyaSlot is a student prototype. Please don't use it to book real appointments. In an emergency, call 999 or 112, or go to the nearest hospital.</p>
        </div>
        <form class="contact-form" data-contact novalidate>
          <div class="field"><label for="c-name">Your name</label><input id="c-name" name="name" autocomplete="name" required maxlength="80"></div>
          <div class="field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required maxlength="120"></div>
          <div class="field"><label for="c-msg">Message</label><textarea id="c-msg" name="message" rows="5" required maxlength="2000"></textarea></div>
          <p class="form-msg" role="status" aria-live="polite"></p>
          <button class="btn btn-primary" type="submit">Send message</button>
        </form>
      </div>
    </section>
  </main>
  ${siteFooter('contact', false)}
  <script src="${v('/assets/js/home.js')}" defer></script>
  <script src="${v('/assets/js/viewer.js')}" defer></script>
</body>
</html>`;
}

function notFound() {
  return `${head('Page not found | AfyaSlot', 'This page does not exist.')}
<body class="simple-page"><main class="wrap simple"><h1>This page does not exist</h1><p>The link may be old or mistyped.</p><p><a class="btn btn-primary" href="/">Go to the home page</a></p></main></body></html>`;
}

module.exports = { home, signin, projects, contact, notFound, esc, BUILD };
