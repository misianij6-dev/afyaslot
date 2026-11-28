/* AfyaSlot: testing tools for usability-test facilitators (administrators only). */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, t = AS.t, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  /* Design alternatives B (USSD and SMS) and C (WhatsApp): where to point the providers, and what came in. */
  function channelsCard() {
    const body = h('div', { class: 'stack-sm', 'aria-live': 'polite' }, h('p', { class: 'hint' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Loading channel status…'));
    const origin = location.origin;
    const row = (label, url, on, onText, offText) => h('div', { class: 'chan-row' },
      h('div', null, h('strong', null, label), h('code', { class: 'chan-url' }, origin + url)),
      h('span', { class: 'pill ' + (on ? 'pill-completed' : 'pill-pending') }, on ? onText : offText));
    AS.http('GET', '/api/channels').then((s) => {
      body.replaceChildren(
        row('USSD callback (Africa\'s Talking)', s.ussd.url + (s.ussd.protected ? '?key=…' : ''), true, 'Ready', 'Ready'),
        row('SMS inbound (Africa\'s Talking)', s.sms.inbound + (s.ussd.protected ? '?key=…' : ''), s.sms.sending, `Sending via ${s.sms.username}`, 'Logged only: add AT keys'),
        row('WhatsApp webhook (Meta)', s.whatsapp.webhook, s.whatsapp.sending, 'Replying', 'Logged only: add WhatsApp keys'),
        h('p', { class: 'hint' }, 'Set-up steps for free test accounts: docs/channels-setup.md in the project repository.'),
        h('h3', { class: 'h3' }, 'Recent activity'),
        s.log.length
          ? h('ul', { class: 'plain-list chan-log' }, s.log.slice(0, 12).map((l) => h('li', null,
            h('span', { class: 'tag' }, l.kind), ' ', h('span', { class: 'hint' }, new Date(l.at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })), h('div', { class: 'chan-detail' }, l.detail))))
          : h('p', { class: 'hint' }, 'Nothing yet. Dial the USSD code in the Africa\'s Talking simulator, or message the WhatsApp test number.'));
    }).catch((e) => body.replaceChildren(h('p', { class: 'field-msg err' }, AS.icon('alert'), h('span', null, e.message))));
    return h('section', { class: 'card stack' },
      h('h2', { class: 'h3' }, 'Other channels: USSD, SMS and WhatsApp'),
      h('p', { class: 'hint' }, 'Design alternatives B and C, working on the same clinic data as this app. Bookings from them appear at the front desk with a USSD or WhatsApp tag.'),
      body);
  }

  S.facilitator = () => {
    const tasks = [
      ['Book', 'Your child needs a check-up. Book the earliest morning slot at the Child Clinic next week.', 'Unaided, under 3 min, at most 1 error'],
      ['Recover', 'The slot you want gets taken. Pick another time. (Tick "Next time is just taken" first.)', 'Picks an alternative within 30 s'],
      ['Reschedule', 'Something came up. Move your appointment to the next day.', 'Unaided, under 90 s'],
      ['Find information', 'Does SHA cover the dental clinic, and what should you bring?', 'Correct answer within 60 s'],
      ['Get help', 'You are confused and want to talk to someone at the clinic.', 'Finds help within 20 s'],
      ['Receptionist', 'A walk-in patient arrives. Add them to the queue and check in Mr Otieno.', 'Both done in under 45 s'],
    ];
    const run = (name, args, ok) => async () => { try { const r = await AS.act(name, args); AS.toast(ok(r), { icon: 'check' }); } catch (e) { AS.fail(e); } };
    return h('div', { class: 'channel-page' },
      h('header', { class: 'channel-head' },
        h('a', { class: 'back-btn', href: '#/' + ((AS.session && AS.session.home) || 'admin') }, I('back'), t('back')),
        h('h1', { class: 'title' }, 'Testing tools'),
        h('p', { class: 'lead' }, 'For facilitators running think-aloud sessions. Participants should not need this page.')),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Trigger situations'),
        h('div', { class: 'check-row' },
          h('input', { type: 'checkbox', id: 'sim-taken', checked: !!(AS.state.sim && AS.state.sim.slotTaken), onchange: async (e) => { try { await AS.act('setSim', { slotTaken: e.target.checked }); } catch (err) { AS.fail(err); } } }),
          h('label', { for: 'sim-taken' }, h('strong', null, 'Next time is "just taken"'), h('span', { class: 'hint' }, 'The next time anyone taps Continue on a time, it fails and they see the recovery screen (S6-E). Applies to the whole clinic.'))),
        h('div', { class: 'check-row' },
          h('input', { type: 'checkbox', id: 'sim-offline', checked: !!AS.prefs.offline, onchange: (e) => { AS.setPref('offline', e.target.checked); AS.render(); } }),
          h('label', { for: 'sim-offline' }, h('strong', null, 'No internet on this device'), h('span', { class: 'hint' }, 'Shows the offline banner here. New appointments are saved and sent when you untick this.'))),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-secondary', type: 'button', onclick: run('callIn', {}, (r) => (r && r.ticket ? `Ticket ${r.ticket} called to Room ${r.room}.` : 'Nobody is waiting.')) }, I('door'), 'Call the next patient'))),
      channelsCard(),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Demo patients'),
        h('p', { class: 'hint' }, 'Open a new tab, go to the sign-in page and use one of these phone numbers with the demo password.'),
        h('ul', { class: 'plain-list' }, AS.DEMO_PATIENTS.map((x) => h('li', null, h('strong', null, `${x.name}, ${AS.fmtPhone(x.phone)}`), h('span', { class: 'hint' }, ` ${x.note}`))))),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Test tasks (section 11.4)'),
        h('ol', { class: 'tasks' }, tasks.map(([name, scenario, success]) => h('li', null,
          h('strong', null, name), h('p', null, `"${scenario}"`), h('p', { class: 'hint' }, 'Success: ' + success))))),
      h('section', { class: 'card stack' },
        h('h2', { class: 'h3' }, 'Reset'),
        h('p', { class: 'hint' }, 'Clears every patient account, appointment and message, restores the demo accounts and refills today\'s queue. Do this between participants.'),
        h('button', { class: 'btn btn-danger', type: 'button', onclick: async () => {
          if (await AS.confirm({ title: 'Reset all demo data?', body: 'Everyone using the demo will see the fresh data. This cannot be undone.', ok: 'Reset', cancel: 'Keep data', danger: true })) {
            try { await AS.act('resetDemo'); AS.resetFlow(); AS.toast('Demo data reset.', { icon: 'check' }); } catch (e) { AS.fail(e); }
          }
        } }, I('trash'), 'Reset all demo data')));
  };
})();
