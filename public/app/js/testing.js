/* AfyaSlot: testing tools for usability-test facilitators (administrators only).
   Laid out in the order a session runs: prepare, sign in, give the tasks, trigger situations, check the
   USSD and SMS channel. Each section says when to use it and what it changes. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});
  const DEMO_PASSWORD = 'afyaslot-demo';

  const TASKS = [
    ['Book', 'Your child needs a check-up. Book the earliest morning slot at the Child Clinic next week.', 'Unaided, under 3 min, at most 1 error', 'Patient'],
    ['Recover', 'The slot you want gets taken. Pick another time.', 'Picks an alternative within 30 s', 'Patient', 'Turn on "Next time is just taken" below first.'],
    ['Reschedule', 'Something came up. Move your appointment to the next day.', 'Unaided, under 90 s', 'Patient'],
    ['Find information', 'Does SHA cover the dental clinic, and what should you bring?', 'Correct answer within 60 s', 'Patient'],
    ['Get help', 'You are confused and want to talk to someone at the clinic.', 'Finds help within 20 s', 'Patient'],
    ['Receptionist', 'A patient phones to book a check-up for tomorrow. Book it for them, then mark Mr Otieno as attended today.', 'Both done in under 60 s', 'Receptionist'],
  ];

  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); AS.toast(`${what} copied.`, { icon: 'check' }); }
    catch (e) { AS.toast(text, { duration: 8000 }); }
  }
  const copyBtn = (text, what) => h('button', { class: 'btn btn-ghost btn-sm tt-copy', type: 'button', 'aria-label': `Copy ${what}`, onclick: () => copy(text, what) }, 'Copy');

  /** A numbered section with a plain "use this when" line. */
  function section(n, id, title, when, ...body) {
    return h('section', { class: 'card tt-section', id: 'tt-' + id, 'aria-labelledby': 'tth-' + id },
      h('header', { class: 'tt-head' },
        h('span', { class: 'tt-num', 'aria-hidden': 'true' }, String(n)),
        h('div', null, h('h2', { class: 'h3', id: 'tth-' + id }, title), h('p', { class: 'tt-when' }, when))),
      h('div', { class: 'tt-body' }, body));
  }

  /** On/off switch with what it does and what it is now. */
  function toggle(id, label, help, on, onChange, scope) {
    return h('div', { class: 'tt-toggle' + (on ? ' is-on' : '') },
      h('div', { class: 'tt-toggle-text' },
        h('label', { for: id, class: 'tt-toggle-label' }, label),
        h('p', { class: 'hint' }, help),
        h('span', { class: 'tag' }, scope)),
      h('div', { class: 'tt-switch-wrap' },
        h('input', { type: 'checkbox', role: 'switch', class: 'tt-switch', id, checked: on, onchange: (e) => onChange(e.target.checked) }),
        h('span', { class: 'tt-state', 'aria-hidden': 'true' }, on ? 'On' : 'Off')));
  }

  /* Design alternative B (USSD and SMS): where to point Africa's Talking, and what came in. */
  function channelsBody() {
    const body = h('div', { class: 'stack-sm', 'aria-live': 'polite' }, h('p', { class: 'hint' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Loading channel status…'));
    const origin = location.origin;
    const row = (label, url, on, onText, offText) => h('div', { class: 'chan-row' },
      h('div', null, h('strong', null, label), h('code', { class: 'chan-url' }, origin + url)),
      h('span', { class: 'pill ' + (on ? 'pill-completed' : 'pill-pending') }, on ? onText : offText));
    AS.http('GET', '/api/channels').then((s) => {
      body.replaceChildren(
        row('USSD callback URL', s.ussd.url, true, 'Ready', 'Ready'),
        row('SMS inbound URL', s.sms.inbound, s.sms.sending, `Sending via ${s.sms.username}`, 'Logged only: add AT keys'),
        h('h3', { class: 'tt-sub' }, 'Recent activity'),
        s.log.length
          ? h('ul', { class: 'plain-list chan-log' }, s.log.slice(0, 12).map((l) => h('li', null,
            h('span', { class: 'tag' }, l.kind), ' ', h('span', { class: 'hint' }, new Date(l.at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })), h('div', { class: 'chan-detail' }, l.detail))))
          : h('p', { class: 'hint' }, 'Nothing yet. Dial the USSD code in the Africa\'s Talking simulator and it shows up here.'));
    }).catch((e) => body.replaceChildren(h('p', { class: 'field-msg err' }, I('alert'), h('span', null, e.message))));
    return [
      h('ol', { class: 'tt-steps' },
        h('li', null, 'Open the Africa\'s Talking simulator: ', h('code', null, 'developers.africastalking.com/simulator'), '.'),
        h('li', null, 'Dial ', h('code', null, '*384*0086#'), ' and book an appointment by pressing numbers.'),
        h('li', null, 'The booking appears in Appointments marked "USSD", and the SMS confirmation in the activity below.')),
      body,
      h('p', { class: 'hint' }, 'Full set-up steps: docs/channels-setup.md in the project repository.'),
    ];
  }

  S.facilitator = () => {
    const staff = (AS.state.accounts || []).filter((a) => !a.id.startsWith('acc-s-'));
    const ROLE = { receptionist: 'Receptionist', clinician: 'Clinician', admin: 'Administrator' };
    const slotTaken = !!(AS.state.sim && AS.state.sim.slotTaken);
    const offline = !!AS.prefs.offline;

    const jump = [['prepare', 'Reset', 'trash'], ['accounts', 'Sign in', 'user'], ['tasks', 'Tasks', 'check'], ['simulate', 'Simulate', 'sliders'], ['channels', 'USSD & SMS', 'phone']];

    return h('div', { class: 'staff tt' },
      AS.staffHeader('Testing tools'),
      h('div', { class: 'card tt-intro' },
        h('div', null,
          h('h2', { class: 'h3' }, 'For running usability tests'),
          h('p', null, 'This page helps a facilitator run a think-aloud session with a participant. Work through it from top to bottom: reset the data, sign the participant in, read out the tasks, and use the switches to create the situations a task needs. Participants never need to see this page.'),
          (slotTaken || offline) ? h('p', { class: 'tt-live' }, I('alert'), `Active now: ${[slotTaken && '"Next time is just taken"', offline && '"No internet on this device"'].filter(Boolean).join(' and ')}. Turn ${slotTaken && offline ? 'them' : 'it'} off when you are done.`) : null),
        h('nav', { class: 'tt-jump', 'aria-label': 'Sections' }, jump.map(([id, label, ic], i) => h('a', { href: '#tt-' + id, onclick: (e) => { e.preventDefault(); document.getElementById('tt-' + id).scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
          h('span', { class: 'tt-jump-num' }, String(i + 1)), I(ic), label)))),

      section(1, 'prepare', 'Reset the demo data', 'Before each participant, so everyone starts from the same clinic.',
        h('ul', { class: 'tt-list' },
          h('li', null, I('check'), 'Removes every patient account, appointment, message and call-back request.'),
          h('li', null, I('check'), 'Puts back the demo patients and staff, and fills today with sample appointments.'),
          h('li', null, I('check'), 'Keeps staff you registered under Users and roles.')),
        h('button', { class: 'btn btn-danger tt-btn', type: 'button', onclick: async () => {
          if (await AS.confirm({ title: 'Reset all demo data?', body: 'Everyone using the demo sees the fresh data straight away. This cannot be undone.', ok: 'Reset', cancel: 'Keep data', danger: true })) {
            try { await AS.act('resetDemo'); AS.resetFlow(); AS.toast('Demo data reset. Ready for the next participant.', { icon: 'check' }); } catch (e) { AS.fail(e); }
          }
        } }, I('refresh'), 'Reset all demo data')),

      section(2, 'accounts', 'Sign the participant in', 'Open a new browser tab, go to the sign-in page and use one of these. Every demo account has the same password.',
        h('div', { class: 'tt-pass' }, h('span', null, 'Password for all demo accounts'), h('code', null, DEMO_PASSWORD), copyBtn(DEMO_PASSWORD, 'Password')),
        h('div', { class: 'tt-accounts' },
          h('div', null,
            h('h3', { class: 'tt-sub' }, 'Patients (sign in with phone number)'),
            h('ul', { class: 'tt-acc-list' }, AS.DEMO_PATIENTS.map((x) => h('li', null,
              h('div', null, h('strong', null, x.name), h('span', { class: 'hint' }, x.note)),
              h('code', null, AS.fmtPhone(x.phone)), copyBtn(x.phone, 'Phone number'))))),
          h('div', null,
            h('h3', { class: 'tt-sub' }, 'Staff (sign in with email)'),
            h('ul', { class: 'tt-acc-list' }, staff.map((a) => h('li', null,
              h('div', null, h('strong', null, a.name), h('span', { class: 'hint' }, ROLE[a.role] || a.role)),
              h('code', null, a.email), copyBtn(a.email, 'Email'))))))),

      section(3, 'tasks', 'Give the test tasks', 'Read each scenario aloud, then watch without helping. Note whether the participant meets the success target.',
        h('ol', { class: 'tt-tasks' }, TASKS.map(([name, scenario, success, who, setup], i) => h('li', { class: 'tt-task' },
          h('div', { class: 'tt-task-head' }, h('span', { class: 'tt-task-n' }, `Task ${i + 1}`), h('strong', null, name), h('span', { class: 'tag' }, 'As ' + who.toLowerCase())),
          h('p', { class: 'tt-quote' }, `"${scenario}"`),
          setup ? h('p', { class: 'tt-setup' }, I('sliders'), 'Set-up: ', setup) : null,
          h('p', { class: 'tt-target' }, I('check'), h('span', null, 'Success: ', success)))))),

      section(4, 'simulate', 'Simulate a problem', 'Only when a task needs it. Turn the switch off again afterwards.',
        toggle('sim-taken', 'Next time is "just taken"', 'The next time anyone taps Continue on a time, it fails as if another patient took it first, and they see the "choose another time" screen. Use it for task 2.',
          slotTaken, async (v) => { try { await AS.act('setSim', { slotTaken: v }); AS.toast(v ? 'On: the next chosen time will be taken.' : 'Off.', { icon: 'check' }); } catch (err) { AS.fail(err); } }, 'Whole clinic, once'),
        toggle('sim-offline', 'No internet on this device', 'Shows the offline banner on this device only. New appointments are kept and sent when you turn it off.',
          offline, (v) => { AS.setPref('offline', v); AS.render(); }, 'This device only')),

      section(5, 'channels', 'Try the USSD and SMS channel', 'Design alternative B: booking from any phone by pressing numbers. It runs on the same clinic data as this app.',
        channelsBody()));
  };
})();
