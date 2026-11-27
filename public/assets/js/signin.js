/* AfyaSlot sign-in: one form for everyone (phone number or work email, plus password),
   and a short registration form for new patients. The account's role decides what they can use. */
(function () {
  'use strict';
  const AS = window.AS;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  // Language preference is shared with the app (same storage key).
  const PKEY = 'afyaslot.prefs';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch (e) { saved = {}; }
  AS.prefs = Object.assign({ lang: (navigator.language || '').toLowerCase().startsWith('sw') ? 'sw' : 'en' }, saved);
  const MIN = Number(($('#reg-pw-hint') || {}).textContent?.match(/\d+/)?.[0]) || 6;

  // Words only this page uses. Kiswahili is a draft to check with native speakers.
  const WORDS = {
    en: {
      si_home: 'Back to home', si_title: 'Sign in to AfyaSlot', si_lead: 'Patients use their phone number. Clinic staff use their work email.',
      id_label: 'Phone number or work email', sign_in: 'Sign in', new_patient: 'New patient?', create_account: 'Create an account',
      reg_h: 'Create a patient account', pw_new_label: 'Choose a password', pw_hint: `At least ${MIN} characters.`,
      reg_consent: 'I agree that Mwangaza Health Centre can keep my name, phone number and year of birth to manage my appointments.',
      create_btn: 'Create account', have_account: 'Already have an account?', creating: 'Creating your account…',
      err_missing: 'Enter your phone number or email, and your password.', err_pw: `Choose a password of at least ${MIN} characters.`,
      err_consent: 'Tick the box to agree, so we can create your account.',
    },
    sw: {
      si_home: 'Rudi mwanzo', si_title: 'Ingia kwenye AfyaSlot', si_lead: 'Wagonjwa hutumia nambari ya simu. Wafanyakazi wa kliniki hutumia barua pepe ya kazi.',
      id_label: 'Nambari ya simu au barua pepe ya kazi', sign_in: 'Ingia', new_patient: 'Mgonjwa mpya?', create_account: 'Fungua akaunti',
      reg_h: 'Fungua akaunti ya mgonjwa', pw_new_label: 'Chagua nenosiri', pw_hint: `Angalau herufi ${MIN}.`,
      reg_consent: 'Ninakubali Mwangaza Health Centre ihifadhi jina langu, nambari ya simu na mwaka wa kuzaliwa ili kusimamia miadi yangu.',
      create_btn: 'Fungua akaunti', have_account: 'Tayari una akaunti?', creating: 'Inafungua akaunti yako…',
      err_missing: 'Andika nambari yako ya simu au barua pepe, na nenosiri lako.', err_pw: `Chagua nenosiri lenye angalau herufi ${MIN}.`,
      err_consent: 'Weka alama kwenye kisanduku ili tuweze kufungua akaunti yako.',
    },
  };
  const t = (k, v) => (WORDS[AS.lang()] && WORDS[AS.lang()][k]) || AS.t(k, v);

  function applyLang() {
    document.documentElement.lang = AS.lang();
    $$('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    const btn = $('[data-lang]');
    btn.textContent = AS.t('lang_target');
    btn.setAttribute('aria-label', AS.t('lang_aria'));
    btn.lang = AS.lang() === 'en' ? 'sw' : 'en';
  }
  $('[data-lang]').addEventListener('click', () => {
    AS.prefs.lang = AS.lang() === 'en' ? 'sw' : 'en';
    try { localStorage.setItem(PKEY, JSON.stringify(AS.prefs)); } catch (e) { /* private mode */ }
    applyLang();
  });

  async function post(url, body) {
    let res;
    try {
      res = await fetch(url, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'afyaslot' },
        body: JSON.stringify(Object.assign({ lang: AS.lang() }, body)),
      });
    } catch (e) { return { ok: false, error: { message: AS.t('network_err') } }; }
    const data = await res.json().catch(() => ({}));
    return res.ok ? Object.assign({ ok: true }, data) : { ok: false, status: res.status, error: data.error || { message: AS.t('network_err') } };
  }
  const say = (el, text, kind) => { if (!el) return; el.textContent = text || ''; el.className = 'form-msg' + (kind ? ' ' + kind : ''); };
  function busy(btn, on, label) {
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label; btn.setAttribute('aria-busy', 'true'); btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.removeAttribute('aria-busy'); btn.disabled = false; }
  }
  // The sign-in belongs to this tab only, so other tabs can be signed in as someone else.
  const go = (token) => { try { sessionStorage.setItem('afyaslot.token', token); } catch (e) { /* ignore */ } location.href = '/app/'; };

  /* ---------- switch between sign in and create account ---------- */
  function showPanel(name, focus) {
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== name; });
    if (focus !== false) (name === 'login' ? $('#identifier') : $('#reg-name')).focus();
    history.replaceState(null, '', name === 'register' ? '#register' : location.pathname);
  }
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => showPanel(b.dataset.show)));

  /* ---------- sign in ---------- */
  const login = $('[data-login]');
  const loginMsg = $('#login-msg');
  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = $('#identifier').value.trim();
    const password = $('#password').value;
    $$('input', login).forEach((i) => i.removeAttribute('aria-invalid'));
    if (!identifier || !password) {
      say(loginMsg, t('err_missing'), 'err');
      const empty = !identifier ? $('#identifier') : $('#password');
      empty.setAttribute('aria-invalid', 'true');
      empty.focus();
      return;
    }
    if (!identifier.includes('@')) {
      const r = AS.checkPhone(identifier);
      if (!r.ok) { say(loginMsg, r.err, 'err'); $('#identifier').setAttribute('aria-invalid', 'true'); $('#identifier').focus(); return; }
    }
    const btn = $('button[type=submit]', login);
    busy(btn, true, AS.t('signing_in'));
    const res = await post('/api/auth/login', { identifier, password });
    if (res.ok) return go(res.token);
    busy(btn, false);
    say(loginMsg, res.status === 429 ? AS.t('too_many') : res.error.message, 'err');
    $('#password').select();
  });

  /* ---------- create a patient account ---------- */
  const reg = $('[data-register]');
  const fieldMsg = (name) => $(`#reg-${name}-msg`);
  function check(name) {
    const el = $(`#reg-${name}`);
    const v = el.value.trim();
    const year = new Date().getFullYear();
    let err = '';
    if (name === 'name' && v.length < 2) err = AS.t('err_name');
    if (name === 'phone') { const r = AS.checkPhone(v); if (!r.ok) err = r.err; }
    if (name === 'yob' && (!/^\d{4}$/.test(v) || +v < 1900 || +v > year)) err = AS.t('err_yob', { y: year });
    if (name === 'password' && el.value.length < MIN) err = t('err_pw');
    say(fieldMsg(name), err, err ? 'err' : '');
    el.toggleAttribute('aria-invalid', !!err);
    return !err;
  }
  ['name', 'phone', 'yob', 'password'].forEach((n) => {
    const el = $(`#reg-${n}`);
    // Skip when moving straight to the submit button: a new error message would push the button down
    // under the pointer and the press would miss. Submitting checks every field anyway.
    el.addEventListener('blur', (e) => { if (el.value && !(e.relatedTarget && e.relatedTarget.type === 'submit')) check(n); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid')) check(n); });
  });
  reg.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fields = ['name', 'phone', 'yob', 'password'];
    const bad = fields.filter((n) => !check(n));
    const consent = $('#reg-consent').checked;
    say($('#reg-consent-msg'), consent ? '' : t('err_consent'), consent ? '' : 'err');
    if (bad.length) { $(`#reg-${bad[0]}`).focus(); return; }
    if (!consent) { $('#reg-consent').focus(); return; }
    const btn = $('button[type=submit]', reg);
    busy(btn, true, t('creating'));
    const res = await post('/api/auth/register', {
      name: $('#reg-name').value.trim(), phone: $('#reg-phone').value, yob: Number($('#reg-yob').value), password: $('#reg-password').value, consent: true,
    });
    if (res.ok) return go(res.token);
    busy(btn, false);
    const f = res.error.field;
    if (f && $(`#reg-${f}`)) { say(fieldMsg(f) || $('#reg-consent-msg'), res.error.message, 'err'); $(`#reg-${f}`).setAttribute('aria-invalid', 'true'); $(`#reg-${f}`).focus(); }
    else say($('[data-reg-msg]'), res.error.message, 'err');
  });

  /* ---------- demo shortcuts ---------- */
  const demoPassword = ($('[data-demo-password]') || {}).textContent;
  $$('[data-fill]').forEach((b) => b.addEventListener('click', () => {
    showPanel('login', false);
    $('#identifier').value = b.dataset.fill.includes('@') ? b.dataset.fill : AS.fmtPhone(b.dataset.fill);
    if (demoPassword) $('#password').value = demoPassword;
    say(loginMsg, '');
    $('button[type=submit]', login).focus();
  }));

  applyLang();
  showPanel(location.hash === '#register' ? 'register' : 'login', false);
})();
