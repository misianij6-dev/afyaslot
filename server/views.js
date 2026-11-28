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
          ${item(base + '#product', 'Product')}
          ${item(base + '#roles', 'Roles')}
          ${item(base + '#project', 'Milestones')}
          ${item(base + '#team', 'Team')}
          ${item('/projects', 'Projects', page === 'projects')}
          ${item(base + '#contact', 'Contact')}
        </ul>
      </nav>
      <div class="head-actions">
        <a class="head-projects" href="/projects"${page === 'projects' ? ' aria-current="page"' : ''}>Projects</a>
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
      <p class="live-stats"><span><b data-stat="waiting">${st.waiting}</b> waiting now</span><span>average wait <b data-stat="avgWait">${st.avgWait == null ? '–' : st.avgWait}</b> min</span><span><b data-stat="bookedToday">${st.bookedToday}</b> booked today</span></p>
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
          <p>Clinic appointment booking and one fair queue for outpatient clinics, in English and Kiswahili.</p>
          <div class="foot-cta">
            ${signedIn ? '<a class="btn btn-sm btn-primary" href="/app/">Open the app</a>' : '<a class="btn btn-sm btn-primary" href="/signin" data-book>Book an appointment</a>'}
            <a class="btn btn-sm btn-ondark" href="/signin#staff">Staff sign in</a>
          </div>
        </div>
        <nav class="foot-cols" aria-label="Footer">
          ${col('Product', [[base + '#product', 'How it works'], [base + '#roles', 'Roles'], [base + '#inclusion', 'Accessibility']])}
          ${col('Project', [[base + '#project', 'Milestones'], [base + '#team', 'Team'], ['/projects', 'Projects']])}
          ${col('Get started', [['/signin', 'Sign in'], ['/signin#register', 'Create an account'], [base + '#contact', 'Contact us']])}
        </nav>
      </div>
      <div class="foot-bottom">
        <p>© 2026 AfyaSlot. A BIT 2305 Human-Computer Interaction group project.</p>
        <p>Mwangaza Health Centre and its phone number are fictional. In an emergency, call 999 or 112.</p>
      </div>
    </div>
  </footer>`;
}

function milestone(m, i) {
  const status = { done: 'Done', current: 'In progress', next: 'Coming up' }[m.status] || 'Coming up';
  // the evidence document comes first, named for where the milestone stands
  const proof = m.evidence ? previewLink(m.evidence, { done: 'How this milestone was met', current: 'Progress so far', next: 'What is planned' }[m.status] || 'What is planned', 'ms-evidence') : '';
  const links = [proof, ...(m.links || []).map((l) => previewLink(l.href, l.label))].filter(Boolean).join(' ');
  return `<li class="ms ms-${esc(m.status || 'next')}">
      <span class="ms-n" aria-hidden="true">${i + 1}</span>
      <div><h3>${esc(m.title)}</h3><p>${esc(m.summary)}</p>${links ? `<p class="ms-links">${links}</p>` : ''}</div>
      <span class="ms-status">${status}</span>
    </li>`;
}

const SITE_URL = 'https://afyaslot.onrender.com';
const COURSE_NAME = 'BIT 2305 Human-Computer Interaction';

/* Team: each card opens the member's profile in the preview panel (viewer.js). The card is a real link to
   their section of the Projects page, so it still works without JavaScript. */
function memberProfile(m, list) {
  const links = [
    m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : '',
    m.profileUrl ? previewLink(m.profileUrl, 'Profile') : '',
    ...(m.links || []).filter((l) => !String(l.href).startsWith('/projects')).map((l) => previewLink(l.href, l.label)),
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
        <a class="member-open" href="/projects#${id}" data-preview="member" data-member="${id}" data-title="${esc(m.name)}" data-sub="${esc(m.role || 'Team member')}">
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

/* The product as it looks, drawn in HTML: the front desk's queue and a patient's queue ticket.
   Names and tickets here are illustrative; the live numbers on the page come from the demo clinic. */
function heroProduct() {
  const row = (ticket, name, meta, pill, cls) => `<li class="q-row"><span class="q-ticket">${ticket}</span><span class="q-who"><b>${name}</b><span>${meta}</span></span><span class="q-pill ${cls}">${pill}</span></li>`;
  return `<figure class="hero-product">
          <div class="ui-window">
            <div class="ui-bar"><span class="ui-brand"><img src="${v('/assets/brand/afyaslot-icon.svg')}" alt="" width="20" height="20"> Front desk</span><span class="ui-clock">Tue 3 Dec, 10:24</span></div>
            <div class="ui-body">
              <div class="ui-side" aria-hidden="true"><span class="on"></span><span></span><span></span><span></span></div>
              <div class="ui-cols">
                <section class="ui-col"><h3>Arriving <span>6</span></h3><ol>
                  ${row('10:30', 'Baraka M.', 'Child clinic', 'Booked', 'p-navy')}
                  ${row('10:45', 'Grace W.', 'See a doctor', 'Booked', 'p-navy')}
                  ${row('11:00', 'Otieno J.', 'Blood pressure', 'Booked', 'p-navy')}
                </ol></section>
                <section class="ui-col"><h3>Waiting <span>4</span></h3><ol>
                  ${row('012', 'Amina H.', 'Waiting 9 min', 'Walk-in', 'p-grey')}
                  ${row('013', 'Kamau N.', 'Waiting 6 min', 'Booked', 'p-navy')}
                  ${row('014', 'Wanjiru K.', 'Waiting 2 min', 'Booked', 'p-navy')}
                </ol></section>
                <section class="ui-col ui-col-3"><h3>With clinician <span>2</span></h3><ol>
                  ${row('R1', 'Ticket 010', 'In for 12 min', 'Room 1', 'p-green')}
                  ${row('R2', 'Ticket 011', 'In for 4 min', 'Room 2', 'p-green')}
                </ol></section>
              </div>
            </div>
          </div>
          <div class="ui-phone">
            <p class="ph-head">Your place in the queue</p>
            <div class="ph-ticket"><span class="ph-no">Ticket 014</span><span class="ph-pos">4th</span><span class="ph-text">about 20 minutes</span></div>
            <p class="ph-note">${ico('clock')} Arrive by 10:40</p>
          </div>
          <figcaption class="vh">AfyaSlot's front desk screen with patients arriving, waiting and with a clinician, and a patient's phone showing they are fourth in the queue.</figcaption>
        </figure>`;
}

const STEPS = [
  ['calendar', 'Book', 'Patients choose who it is for, the service and a free time. The front desk or a community health promoter can book for them.'],
  ['check', 'Check in', 'Reception checks patients in with one key press. Walk-ins join the same queue.'],
  ['ticket', 'Wait anywhere', 'Patients see their place and expected wait on their phone. The waiting-room screen shows ticket numbers only.'],
  ['door', 'Consult', 'Clinicians call the next patient to their room and block time for emergencies.'],
  ['chart', 'Report', 'Administrators see visits, waits and missed appointments: counts only, never names.'],
];

const ROLES = [
  ['patients', 'Patients', 'user', 'phone-woman', 'A young woman in a yellow raincoat uses her smartphone on a city street',
    'A light web app that works in any browser, on small, low-cost phones and on slow connections. Nothing to install.',
    ['Book for yourself, a child or an older parent', 'See the days a service runs, what it costs and whether SHA covers it', 'Follow your place in the queue on the day', 'Reschedule or cancel as easily as you booked']],
  ['desk', 'Front desk', 'monitor', 'nurses', 'Four nurses in blue uniforms and white hijabs',
    'One screen for the day: who is arriving, who is waiting, who is with a clinician.',
    ['Check in with Enter, add a walk-in in seconds', 'Book on behalf of a patient', 'Urgent patients first, then one fair order', 'Waiting-room display with ticket numbers only']],
  ['clinicians', 'Clinicians', 'user', 'clinician', 'A doctor in gloves treats a patient in a hospital chair while a colleague watches',
    'Your schedule and your next patient, without paper registers.',
    ['Call the next patient to your room', 'Block time for an emergency, ward round or leave', 'See which booked patients need a new time', 'Capacity per service at a glance']],
  ['chp', 'Community health promoters', 'users', 'ward', "A nurse checks a young boy's temperature on a children's ward while his father watches",
    'Book for neighbours with no phone or who cannot read, with their consent recorded.',
    ['Book into the same fair queue as everyone else', 'Consent recorded with every booking', 'See only the bookings you made']],
  ['admin', 'Administrators', 'sliders', null, null,
    'Set up the clinic and see how it is running. Reports show counts, never names or phone numbers.',
    ['Services, opening days and slot lengths', 'Places kept free for walk-ins', 'Live dashboard with CSV and PDF export', 'Staff accounts and what each role can use']],
];

function adminMock() {
  const bars = [38, 52, 44, 61, 72, 48, 66];
  return `<div class="mock-dash" role="img" aria-label="The administrator's dashboard: visits per day, average wait and patients seen.">
          <div class="md-tiles"><div><span>Visits</span><b>412</b></div><div><span>Average wait</span><b>18 min</b></div><div><span>Missed</span><b>4%</b></div></div>
          <div class="md-chart">${bars.map((v) => `<span style="height:${v}%"></span>`).join('')}</div>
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
  ['wifi', 'Works on slow connections', 'Saved appointments open with no connection at all.'],
  ['shield', 'Private by design', 'Other patients never see your details, and the waiting-room screen shows ticket numbers only.'],
  ['walk', 'Fair to walk-in patients', 'Part of every day is always kept for people who arrive without booking.'],
  ['coin', 'Free to book', 'No deposit, no hidden charges, and cancelling is as easy as booking.'],
];

function home({ stats, project, team, projects: projectsData, me }) {
  const signedIn = !!me;
  return `${head('AfyaSlot: clinic booking and queue management', 'Book a clinic appointment on your smartphone or computer, in English or Kiswahili, and follow your place in the queue on the day.')}
<body class="home">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('home', signedIn)}
  <main id="main">
    <section class="hero" aria-labelledby="hero-h">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <h1 id="hero-h">Outpatient booking and one fair queue, in a single system.</h1>
          <p class="lede">AfyaSlot lets patients book clinic appointments from any phone, in English or Kiswahili, and see their place in the queue on the day. The front desk, clinicians and administrators work from the same live queue.</p>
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
        <h2 id="problem-h">Hours in a queue, with no idea when your turn will come.</h2>
        <div class="why-copy">
          <p>At many outpatient clinics, patients arrive early in the morning and wait without knowing when they will be seen. Phone lines are busy at opening time, nobody sends reminders, and changing an appointment means another trip.</p>
          <p>The few booking websites that exist are slow, English-only and hard to read, which leaves out older patients and people with low vision. Front-desk staff juggle paper registers, walk-ins and calls at once.</p>
        </div>
      </div>
    </section>

    <section class="section section-mist" id="product" aria-labelledby="product-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="product-h">One system, from booking to consultation.</h2>
          <p>The same times and the same fair queue, whether patients book themselves or someone books for them.</p>
        </div>
        <ol class="flow">${STEPS.map(([icon, title, text]) => `
          <li><span class="flow-ic">${ico(icon)}</span><h3>${title}</h3><p>${text}</p></li>`).join('')}
        </ol>
      </div>
    </section>

    <section class="section" id="roles" aria-labelledby="roles-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="roles-h">Built for everyone in the clinic.</h2>
          <p>Each person signs in to the tools for their job, and sees only the information their role needs.</p>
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

    <section class="section" id="project" aria-labelledby="project-h">
      <div class="wrap">
        <div class="section-head">
          <h2 id="project-h">Project milestones</h2>
          <p>${esc(project.intro)}</p>
        </div>
        <ol class="milestones">${(project.milestones || []).map(milestone).join('')}</ol>
      </div>
    </section>

    <section class="section section-mist" id="team" aria-labelledby="team-h">
      <div class="wrap">
        <div class="section-head section-head-row">
          <div><h2 id="team-h">The team</h2><p>${esc(team.intro || 'Students in BIT 2305 Human-Computer Interaction.')}</p></div>
          <a class="btn btn-secondary btn-sm" href="/projects">See our projects ${ico('arrow')}</a>
        </div>
        ${teamMarkup(team, projectsData)}
      </div>
    </section>

    <section class="section" id="contact" aria-labelledby="contact-h">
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
        <p class="signin-quote">Book online. Arrive close to your turn.</p>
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

function projects({ projects: data, team }) {
  const people = (data && data.members) || [];
  const fromTeam = (name) => ((team && team.members) || []).find((t) => t.name === name) || {};
  const total = people.reduce((n, m) => n + (m.projects || []).length, 0);
  const body = people.length ? `
        <nav class="pm-jump" aria-label="Team members">
          <ul>${people.map((m) => `<li><a href="#${slug(m.name)}">${esc(m.name)} <span>${(m.projects || []).length}</span></a></li>`).join('')}</ul>
        </nav>
        ${people.map((m) => {
          const t = fromTeam(m.name);
          const photo = m.photo || t.photo;
          const list = m.projects || [];
          return `<section class="pm" id="${slug(m.name)}" aria-labelledby="${slug(m.name)}-h">
        <div class="pm-head">
          ${photo ? `<img class="pm-photo" src="${esc(photo)}" alt="" loading="lazy">` : `<span class="pm-photo" aria-hidden="true">${initials(m.name)}</span>`}
          <div><h2 id="${slug(m.name)}-h">${esc(m.name)}</h2><p>${esc(m.role || t.role || '')}${m.role || t.role ? ' · ' : ''}${list.length} ${list.length === 1 ? 'project' : 'projects'}</p></div>
        </div>
        ${list.length ? `<ul class="proj-grid">${list.map(projectCard).join('')}</ul>` : '<p class="pm-none">No projects listed yet.</p>'}
      </section>`;
        }).join('')}` : `
        <div class="team-empty">
          <p class="h3">Projects are on their way</p>
          <p>Each member of the AfyaSlot team will list the projects they have built, with a short description and a link to each one.</p>
        </div>`;

  return `${head('Projects | AfyaSlot', 'Projects built by the students behind AfyaSlot, with descriptions and links.')}
<body class="projects-page">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('projects', false)}
  <main id="main">
    <section class="page-hero">
      <div class="wrap">
        <h1>Projects</h1>
        <p class="lede">${esc((data && data.intro) || 'Projects each member of the AfyaSlot team has built, in this course and beyond.')}</p>
        ${total ? `<p class="small">${total} ${total === 1 ? 'project' : 'projects'} by ${people.length} ${people.length === 1 ? 'person' : 'people'}. Links open each project's own site in a new tab.</p>` : ''}
      </div>
    </section>
    <div class="wrap pm-wrap">${body}
    </div>
  </main>
  ${siteFooter('projects', false)}
  <script src="${v('/assets/js/home.js')}" defer></script>
  <script src="${v('/assets/js/viewer.js')}" defer></script>
</body>
</html>`;
}

/* ---------- research: pages people reach only through a private link ---------- */
function studyPage(title, body) {
  return `${head(`${title} | AfyaSlot`, 'AfyaSlot usability study.').replace('<meta name="description"', '<meta name="robots" content="noindex">\n  <meta name="description"')}
<body class="study-page">
  <header class="site-head"><div class="wrap head-row">${logo}</div></header>
  <main class="wrap study" id="main">${body}</main>
  <script src="${v('/assets/js/study.js')}" defer></script>
</body>
</html>`;
}

/** The System Usability Scale, filled in by the participant on their own phone or the test device. */
function studySus({ token, code, done, items }) {
  const scale = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
  return studyPage('Questionnaire', `
    <h1>About AfyaSlot</h1>
    <p class="lede">Participant ${esc(code)}. Thank you for testing AfyaSlot. For each statement, choose how much you agree. There are no right or wrong answers, and we are testing the design, not you.</p>
    ${done ? '<p class="study-note">Your answers are already saved. You can send them again if you want to change them.</p>' : ''}
    <form class="study-form" data-study="sus" data-token="${esc(token)}" novalidate>
      <ol class="sus">${items.map((q, i) => `
        <li><fieldset>
          <legend>${i + 1}. ${esc(q)}</legend>
          <div class="sus-scale">${scale.map((label, j) => `
            <label><input type="radio" name="q${i}" value="${j + 1}" required><span class="sus-n">${j + 1}</span><span class="sus-l">${label}</span></label>`).join('')}
          </div>
        </fieldset></li>`).join('')}
      </ol>
      <p class="form-msg" role="alert"></p>
      <button class="btn btn-primary" type="submit">Send my answers</button>
    </form>
    <div class="study-done" hidden><h2>Thank you</h2><p>Your answers are saved. You can hand the phone back to the facilitator.</p></div>`);
}

/** Heuristic evaluation by evaluators from other groups. */
function studyReview({ token, code, findings, heuristics, alternatives }) {
  return studyPage('Heuristic evaluation', `
    <h1>Heuristic evaluation of AfyaSlot</h1>
    <p class="lede">Evaluator ${esc(code)}. Work on your own. Try each design, then record every problem you find against Nielsen's ten heuristics, with a severity from 0 to 4. Add as many findings as you like.</p>
    <ul class="study-links">
      <li><strong>A. Guided web app:</strong> <a href="/signin" target="_blank" rel="noopener">${SITE_URL}/signin</a> (patient 0722 000 111, password afyaslot-demo)</li>
      <li><strong>B. USSD and SMS menu:</strong> in the Africa's Talking sandbox simulator (developers.africastalking.com/simulator), dial *384*0086#. It runs in the simulator, not from a real phone.</li>
    </ul>
    <form class="study-form" data-study="review" data-token="${esc(token)}" novalidate>
      <div class="field"><label for="r-alt">Design</label>
        <select id="r-alt" name="alternative">${Object.entries(alternatives).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></div>
      <div class="field"><label for="r-h">Heuristic broken</label>
        <select id="r-h" name="heuristic">${heuristics.map((h, i) => `<option value="${i + 1}">${i + 1}. ${esc(h)}</option>`).join('')}</select></div>
      <div class="field"><label for="r-p">The problem</label><textarea id="r-p" name="problem" rows="3" maxlength="1000" required></textarea></div>
      <div class="field"><label for="r-w">Where (screen or step)</label><input id="r-w" name="where" maxlength="200"></div>
      <div class="field"><label for="r-s">Severity</label>
        <select id="r-s" name="severity"><option value="0">0 Not a usability problem</option><option value="1">1 Cosmetic</option><option value="2" selected>2 Minor</option><option value="3">3 Major</option><option value="4">4 Catastrophe</option></select></div>
      <p class="form-msg" role="alert"></p>
      <button class="btn btn-primary" type="submit">Add this finding</button>
    </form>
    <h2>Your findings (<span data-count>${findings.length}</span>)</h2>
    <ol class="study-findings" data-findings>${findings.map((f) => `<li><strong>${esc(alternatives[f.alternative] || f.alternative)} · ${esc(heuristics[f.heuristic - 1])} · severity ${f.severity}</strong><span>${esc(f.problem)}${f.where ? ` (${esc(f.where)})` : ''}</span></li>`).join('')}</ol>`);
}

function notFound() {
  return `${head('Page not found | AfyaSlot', 'This page does not exist.')}
<body class="simple-page"><main class="wrap simple"><h1>This page does not exist</h1><p>The link may be old or mistyped.</p><p><a class="btn btn-primary" href="/">Go to the home page</a></p></main></body></html>`;
}

module.exports = { home, signin, projects, studySus, studyReview, notFound, esc, BUILD };
