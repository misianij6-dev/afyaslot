'use strict';
/* Server-rendered pages: the public home page and the sign-in page. */

// Build version: the deployed commit on Render, else the start time. Added to code URLs to bust old caches.
const BUILD = (process.env.RENDER_GIT_COMMIT || Date.now().toString(36)).slice(0, 10);
const v = (url) => `${url}?v=${BUILD}`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const img = (name, alt, sizes, cls, eager) => `<img class="${cls || ''}" src="/assets/img/${name}-1600.webp"
  srcset="/assets/img/${name}-800.webp 800w, /assets/img/${name}-1600.webp 1600w" sizes="${sizes}"
  alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;

const CREDITS = [
  ['Children\'s ward and newborn nursery', 'Speak Media Uganda', 'Pexels', 'https://www.pexels.com/photo/nurse-caring-for-child-in-hospital-setting-34185202/'],
  ['Nurses', 'Abdulkadir Muhammad Sani', 'Pexels', 'https://www.pexels.com/photo/group-of-african-nurses-in-uniform-and-hijab-34605560/'],
  ['Woman with a smartphone', 'Vitaly Gariev', 'Unsplash', 'https://unsplash.com/photos/q3FhJGKvRqM'],
  ['Nairobi', 'Michael Njoroge', 'Unsplash', 'https://unsplash.com/photos/H1Z6DxyVYbE'],
  ['Clinician with a patient', 'National Cancer Institute', 'Unsplash', 'https://unsplash.com/photos/bM4MXYPY61U'],
];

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
  <link rel="icon" href="/assets/img/logo.svg" type="image/svg+xml">
  <link rel="icon" href="/assets/brand/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="/assets/brand/apple-touch-icon.png">
  <link rel="preload" href="/assets/fonts/source-sans-3-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${v('/shared/tokens.css')}">
  <link rel="stylesheet" href="${v('/assets/css/site.css')}">
</head>`;
}

const logo = `<a class="logo" href="/" aria-label="AfyaSlot home"><img src="/assets/img/logo.svg" alt="" width="34" height="34"><span>AfyaSlot</span></a>`;
// White version for dark backgrounds (footer, sign-in photo)
const logoReversed = `<a class="logo" href="/" aria-label="AfyaSlot home"><img src="/assets/brand/afyaslot-mark-reversed.svg" alt="" width="34" height="34"><span>AfyaSlot</span></a>`;

function statsMarkup(st) {
  return `<dl class="live" data-live aria-live="polite">
      <div><dt>waiting at the clinic now</dt><dd data-stat="waiting">${st.waiting}</dd></div>
      <div><dt>average wait today</dt><dd><span data-stat="avgWait">${st.avgWait == null ? '–' : st.avgWait}</span><small> min</small></dd></div>
      <div><dt>appointments booked for today</dt><dd data-stat="bookedToday">${st.bookedToday}</dd></div>
    </dl>
    <p class="live-note">Live from ${esc(st.clinicName)}, our demo clinic.</p>`;
}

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
          ${item(base + '#how', 'How it works')}
          ${item(base + '#project', 'Milestones')}
          ${item(base + '#team', 'Team')}
          ${item('/projects', 'Projects', page === 'projects')}
          ${item(base + '#contact', 'Contact')}
        </ul>
      </nav>
      <a class="head-projects" href="/projects"${page === 'projects' ? ' aria-current="page"' : ''}>Projects</a>
      ${signedIn ? `<a class="btn btn-sm btn-primary" href="/app/">Open app</a>` : `<a class="btn btn-sm btn-primary" href="/signin">Sign in</a>`}
    </div>
  </header>`;
}

function siteFooter(page, signedIn) {
  const base = page === 'home' ? '' : '/';
  return `<footer class="site-foot">
    <div class="wrap foot-grid">
      <div>
        ${logoReversed}
        <p>Clinic appointments from any phone. A BIT 2305 Human-Computer Interaction group project, 2026.</p>
        <p class="small">Mwangaza Health Centre and its phone number are fictional.</p>
      </div>
      <div>
        <p class="foot-h">Explore</p>
        <ul class="foot-links"><li><a href="${base}#product">Product</a></li><li><a href="${base}#how">How it works</a></li><li><a href="${base}#clinics">For clinics</a></li><li><a href="${base}#project">Milestones</a></li><li><a href="/projects">Projects</a></li><li><a href="${base}#contact">Contact</a></li><li>${signedIn ? '<a href="/app/">Open the app</a>' : '<a href="/signin">Sign in</a>'}</li></ul>
      </div>
      <div>
        <p class="foot-h">Photographs</p>
        <ul class="foot-links credits">${CREDITS.map(([what, who, site, href]) => `<li>${previewLink(href, what)}: ${esc(who)}, ${site}</li>`).join('')}</ul>
      </div>
    </div>
  </footer>`;
}

function milestone(m, i) {
  const status = { done: 'Done', current: 'In progress', next: 'Coming up' }[m.status] || 'Coming up';
  const links = (m.links || []).map((l) => previewLink(l.href, l.label)).join(' ');
  return `<li class="ms ms-${esc(m.status || 'next')}">
      <span class="ms-n" aria-hidden="true">${i + 1}</span>
      <div><h3>${esc(m.title)}</h3><p>${esc(m.summary)}</p>${links ? `<p class="ms-links">${links}</p>` : ''}</div>
      <span class="ms-status">${status}</span>
    </li>`;
}

function teamMarkup(team) {
  if (!team.members || !team.members.length) {
    return `<div class="team-empty" data-reveal>
        <p class="h3">Profiles are on their way</p>
        <p>The students who designed and built AfyaSlot will introduce themselves here, with their roles and what each of them contributed.</p>
      </div>`;
  }
  return `<ul class="team-grid">${team.members.map((m) => `
      <li class="member" data-reveal>
        ${m.photo ? `<img class="member-photo" src="${esc(m.photo)}" alt="Portrait of ${esc(m.name)}" loading="lazy">` : `<span class="member-photo member-initials" aria-hidden="true">${initials(m.name)}</span>`}
        <h3>${esc(m.name)}</h3>
        <p class="member-role">${esc(m.role)}</p>
        ${m.bio ? `<p class="member-bio">${linkify(m.bio)}</p>` : ''}
        <p class="member-links">${[
          m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : '',
          m.profileUrl ? previewLink(m.profileUrl, 'Profile') : '',
          ...(m.links || []).map((l) => previewLink(l.href, l.label)),
        ].filter(Boolean).join(' ')}</p>
      </li>`).join('')}
    </ul>`;
}

function home({ stats, project, team, me }) {
  const signedIn = !!me;
  const cta = signedIn ? `<a class="btn btn-primary" href="/app/">Open AfyaSlot</a>` : `<a class="btn btn-primary" href="/signin">Sign in</a>`;
  return `${head('AfyaSlot: book your clinic appointment online', 'Book a clinic appointment on your smartphone or computer, in English or Kiswahili, and follow your place in the queue on the day.')}
<body class="home">
  <a class="skip" href="#main">Skip to content</a>
  ${siteHeader('home', signedIn)}

  <main id="main">
    <section class="hero">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <h1>Know when you'll be seen.</h1>
          <p class="lede">AfyaSlot books outpatient clinic appointments on your smartphone or computer, in English or Kiswahili. Pick a free time in under a minute, and on the day see your place in the queue, so you arrive close to your turn instead of at dawn.</p>
          <div class="cta-row">
            ${signedIn ? `<a class="btn btn-primary" href="/app/">Open AfyaSlot</a>` : `<a class="btn btn-primary" href="/signin">Book an appointment</a>`}
            <a class="btn btn-ghost" href="#how">See how it works</a>
          </div>
          ${statsMarkup(stats)}
        </div>
        <div class="hero-media">
          <figure class="photo photo-hero">${img('ward', "A nurse checks a young boy's temperature on a children's ward while his father watches", '(max-width: 900px) 100vw, 46vw', '', true)}</figure>
          <div class="float-ticket" aria-hidden="true">
            <span class="ft-no">Ticket 014</span>
            <span class="ft-pos">4th</span>
            <span class="ft-text">in the queue, about 20 min</span>
          </div>
          <div class="float-card" aria-hidden="true">
            <strong>Appointment booked</strong>
            Tue 3 Dec, 10:30 a.m., Child clinic. Ref AF7K2. Arrive 10 minutes early.
          </div>
        </div>
      </div>
    </section>

    <section class="band" aria-labelledby="problem-h">
      <div class="wrap band-grid">
        <figure class="photo photo-band" data-reveal>${img('nairobi', 'Matatus and buses on a busy Nairobi road below the city skyline', '(max-width: 900px) 100vw, 50vw')}</figure>
        <div class="band-copy" data-reveal>
          <h2 id="problem-h">Hours in a queue, with no idea when your turn will come.</h2>
          <p>At many outpatient clinics, patients arrive early in the morning and wait without knowing when they will be seen. Phone lines are busy at opening time, nobody sends reminders, and changing an appointment means another trip.</p>
          <p>The few booking websites that exist are slow, English-only and hard to read, which leaves out older patients and people with low vision. Front-desk staff juggle paper registers, walk-ins and calls at once.</p>
        </div>
      </div>
    </section>

    <section class="section" id="product" aria-labelledby="product-h">
      <div class="wrap">
        <div class="section-head" data-reveal>
          <h2 id="product-h">Book online, or with help at the clinic.</h2>
          <p>The same times and the same fair queue, whether you book yourself or someone books for you.</p>
        </div>
        <div class="ways ways-2">
          <article class="way" data-reveal>
            <figure class="photo">${img('phone-woman', 'A young woman in a yellow raincoat uses her smartphone on a city street', '(max-width: 900px) 100vw, 50vw')}</figure>
            <h3>On your smartphone or computer</h3>
            <p>A light web app that works in any browser, on small, low-cost phones and on slow connections. Choose who it's for, the service and a free time, then follow the queue on the day. Nothing to install.</p>
          </article>
          <article class="way" data-reveal>
            <figure class="photo">${img('nurses', 'Four nurses in blue uniforms and white hijabs', '(max-width: 900px) 100vw, 50vw')}</figure>
            <h3>With help at the clinic</h3>
            <p>Receptionists and community health promoters book for people who cannot book themselves, with their consent, and everyone joins the same fair queue.</p>
          </article>
        </div>
      </div>
    </section>

    <section class="section section-mist" id="how" aria-labelledby="how-h">
      <div class="wrap how-grid">
        <div>
          <div class="section-head" data-reveal>
            <h2 id="how-h">Booked in under a minute.</h2>
            <p>Four steps, with your choices shown at every step so you never have to remember them.</p>
          </div>
          <ol class="steps">
            <li data-reveal><h3>Choose who it's for</h3><p>Yourself, a child or an older parent. Family members are saved, so next time it's one tap.</p></li>
            <li data-reveal><h3>Pick a service</h3><p>See the days it runs, what it costs, whether SHA covers it and what to bring, before you book.</p></li>
            <li data-reveal><h3>Pick a free time</h3><p>Only free times are shown, grouped into morning and afternoon. Full times are clearly marked.</p></li>
            <li data-reveal><h3>Save it and follow the queue</h3><p>Add it to your phone's calendar with a reminder. On the day, AfyaSlot shows your place in the queue and roughly how long you'll wait.</p></li>
          </ol>
        </div>
        <div class="device" aria-hidden="true" data-reveal>
          <div class="device-screen">
            <p class="d-step">Step 3 of 4</p>
            <div class="d-bar"><span class="on"></span><span class="on"></span><span class="on"></span><span></span></div>
            <p class="d-summary">Baraka <span></span> Child clinic</p>
            <p class="d-title">Choose a day and time</p>
            <div class="d-days"><span class="on">Mon<b>30 Nov</b></span><span>Wed<b>2 Dec</b></span><span>Fri<b>4 Dec</b></span></div>
            <p class="d-group">Morning</p>
            <div class="d-slots"><span class="full">8:00<small>Full</small></span><span class="on">8:15</span><span>8:30</span><span>8:45</span><span class="full">9:00<small>Full</small></span><span>9:15</span></div>
            <span class="d-btn">Continue with Mon 30 Nov, 8:15 a.m.</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="clinics" aria-labelledby="clinics-h">
      <div class="wrap clinics-grid">
        <figure class="photo photo-tall" data-reveal>${img('clinician', 'A doctor in gloves treats a patient in a hospital chair while a colleague watches', '(max-width: 900px) 100vw, 40vw')}</figure>
        <div>
          <div class="section-head" data-reveal>
            <h2 id="clinics-h">Calmer days for the clinic team.</h2>
            <p>Each person signs in to the tools for their job, and sees only the information their role needs.</p>
          </div>
          <ul class="roles">
            <li data-reveal><h3>Receptionists</h3><p>One screen for the day: who is arriving, who is waiting, who is with a clinician. Check in with Enter, add a walk-in in seconds.</p></li>
            <li data-reveal><h3>Clinicians</h3><p>See your schedule and your next patient, call them to your room, and block time for an emergency. AfyaSlot shows who needs a new time.</p></li>
            <li data-reveal><h3>Community health promoters</h3><p>Book for neighbours with no phone or who cannot read, with their consent recorded.</p></li>
            <li data-reveal><h3>Administrators</h3><p>Set services, opening days, slot lengths and how many places stay free for walk-ins. Reports show counts, never names.</p></li>
          </ul>
          ${signedIn ? '' : `<p class="clinics-cta" data-reveal><a class="btn btn-secondary" href="/signin#staff">Staff sign in</a></p>`}
        </div>
      </div>
    </section>

    <section class="section section-ink" id="inclusion" aria-labelledby="inclusion-h">
      <div class="wrap incl-grid">
        <div>
          <div class="section-head" data-reveal>
            <h2 id="inclusion-h">Built to include everyone.</h2>
            <p>Designed with older adults, people with low vision, people on low-cost phones and people who are unwell and anxious in mind.</p>
          </div>
          <ul class="ticks">
            <li data-reveal><strong>English and Kiswahili</strong>, switchable on every screen, with times the way East Africa tells them.</li>
            <li data-reveal><strong>Large, clear text</strong> and big touch targets, readable on a 360-pixel screen.</li>
            <li data-reveal><strong>Works on slow connections</strong>, and saved appointments open with no connection at all.</li>
            <li data-reveal><strong>Private by design.</strong> Other patients never see your details, and the waiting-room screen shows ticket numbers only.</li>
            <li data-reveal><strong>Fair to walk-in patients.</strong> Part of every day is always kept for people who arrive without booking.</li>
            <li data-reveal><strong>Free to book.</strong> No deposit, no hidden charges, and cancelling is as easy as booking.</li>
          </ul>
        </div>
        <figure class="photo photo-incl" data-reveal>${img('newborn', 'A nurse in a gown tends to a newborn in a hospital nursery', '(max-width: 900px) 100vw, 40vw')}</figure>
      </div>
    </section>

    <section class="section" id="project" aria-labelledby="project-h">
      <div class="wrap">
        <div class="section-head" data-reveal>
          <h2 id="project-h">The project</h2>
          <p>${esc(project.intro)}</p>
        </div>
        <ol class="milestones" data-reveal>${(project.milestones || []).map(milestone).join('')}</ol>
      </div>
    </section>

    <section class="section section-mist" id="team" aria-labelledby="team-h">
      <div class="wrap">
        <div class="section-head" data-reveal>
          <h2 id="team-h">The team</h2>
          <p>${esc(team.intro || 'Students in BIT 2305 Human-Computer Interaction.')}</p>
        </div>
        ${teamMarkup(team)}
      </div>
    </section>

    <section class="section" id="contact" aria-labelledby="contact-h">
      <div class="wrap contact-grid">
        <div class="section-head" data-reveal>
          <h2 id="contact-h">Get in touch</h2>
          <p>Questions about AfyaSlot, or would you like to take part in a usability test? Patients, caregivers and clinic staff are all welcome.</p>
          <p class="small">AfyaSlot is a student prototype. Please don't use it to book real appointments. In an emergency, call 999 or 112, or go to the nearest hospital.</p>
        </div>
        <form class="contact-form" data-contact novalidate data-reveal>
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
  return `<li class="proj" data-reveal>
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
        <div class="pm-head" data-reveal>
          ${photo ? `<img class="pm-photo" src="${esc(photo)}" alt="" loading="lazy">` : `<span class="pm-photo" aria-hidden="true">${initials(m.name)}</span>`}
          <div><h2 id="${slug(m.name)}-h">${esc(m.name)}</h2><p>${esc(m.role || t.role || '')}${m.role || t.role ? ' · ' : ''}${list.length} ${list.length === 1 ? 'project' : 'projects'}</p></div>
        </div>
        ${list.length ? `<ul class="proj-grid">${list.map(projectCard).join('')}</ul>` : '<p class="pm-none">No projects listed yet.</p>'}
      </section>`;
        }).join('')}` : `
        <div class="team-empty" data-reveal>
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
        <p class="eyebrow">The team's work</p>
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

function notFound() {
  return `${head('Page not found | AfyaSlot', 'This page does not exist.')}
<body class="simple-page"><main class="wrap simple"><h1>This page does not exist</h1><p>The link may be old or mistyped.</p><p><a class="btn btn-primary" href="/">Go to the home page</a></p></main></body></html>`;
}

module.exports = { home, signin, projects, notFound, esc, BUILD, CREDITS };
