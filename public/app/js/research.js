/* AfyaSlot: research and evaluation (milestones 2, 3 and 5), for the team running the study.
   Every number here comes from records the team or the participants enter; nothing is generated. */
(function () {
  'use strict';
  const AS = window.AS;
  const h = AS.h, I = AS.icon;
  const S = (AS.screens = AS.screens || {});

  let data = null;
  let loading = false;
  let error = '';
  let open = null;           // participant id being worked on
  const timers = {};          // task -> { start, seconds }
  const OUTCOMES = [['unaided', 'Unaided'], ['help', 'With help'], ['failed', 'Not completed']];

  async function refresh() {
    loading = true;
    try { data = await AS.http('GET', '/api/research'); error = ''; } catch (e) { error = e.message; }
    loading = false;
    AS.render();
  }
  async function call(method, url, body, ok) {
    try { await AS.http(method, url, body); if (ok) AS.toast(ok, { icon: 'check' }); await refresh(); } catch (e) { AS.fail(e); }
  }
  const linkFor = (path) => location.origin + path;
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); AS.toast('Link copied.', { icon: 'check' }); } catch (e) { AS.toast(text); }
  }

  function tiles(sm) {
    const success = sm.tasks.reduce((a, t) => a + t.tested, 0);
    const unaided = sm.tasks.reduce((a, t) => a + t.unaided, 0);
    const tile = (label, value, sub) => h('div', { class: 'rp-tile' }, h('p', { class: 'rp-tile-label' }, label), h('p', { class: 'rp-tile-value' }, value), h('p', { class: 'rp-tile-sub' }, sub));
    return h('div', { class: 'rp-tiles' },
      tile('Participants', String(sm.participants), `${sm.consented} with consent recorded`),
      tile('Interviews', String(sm.interviews), 'with notes'),
      tile('SUS score', sm.sus.mean == null ? '–' : String(sm.sus.mean), sm.sus.n ? `${sm.sus.n} answered, range ${sm.sus.min}–${sm.sus.max}, target 70` : 'target 70'),
      tile('Tasks unaided', success ? `${Math.round((unaided / success) * 100)}%` : '–', `${success} task attempts recorded`),
      tile('Heuristic findings', String(sm.findings), `${sm.evaluators} evaluators, ${sm.severe} severe (3–4)`));
  }

  function addParticipant() {
    const group = h('select', { class: 'input', id: 'rs-group' }, data.groups.map((g) => h('option', { value: g }, g)));
    const consent = h('input', { type: 'checkbox', id: 'rs-consent' });
    return h('form', {
      class: 'rs-add', onsubmit: (e) => {
        e.preventDefault();
        if (!consent.checked) { AS.toast('Read the consent form with the participant and tick that they agreed.', { tone: 'error' }); consent.focus(); return; }
        call('POST', '/api/research/participants', { group: group.value, consent: true }, 'Participant added.');
      },
    },
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'rs-group' }, 'Who they are'), group),
    h('div', { class: 'check-row' }, consent, h('label', { for: 'rs-consent' }, h('strong', null, 'They agreed to take part'), h('span', { class: 'hint' }, 'After reading the consent form in the Part 4 test kit together. No names are stored.'))),
    h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, I('plus'), 'Add participant'));
  }

  function taskRow(p, t, i) {
    const n = i + 1;
    const saved = (p.tasks || {})[n];
    const timer = timers[n] || (timers[n] = { start: null, seconds: saved && saved.seconds != null ? saved.seconds : '' });
    let outcome = saved ? saved.outcome : '';
    const secs = h('input', { class: 'input input-short', type: 'number', min: 0, inputmode: 'numeric', value: timer.seconds, 'aria-label': `Task ${n} time in seconds` });
    const errs = h('input', { class: 'input input-short', type: 'number', min: 0, inputmode: 'numeric', value: saved ? saved.errors : 0, 'aria-label': `Task ${n} errors` });
    const notes = h('input', { class: 'input', value: saved ? saved.notes : '', placeholder: 'What happened, and what they said', 'aria-label': `Task ${n} notes` });
    const startBtn = h('button', {
      class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => {
        if (timer.start) { timer.seconds = Math.round((Date.now() - timer.start) / 1000); timer.start = null; secs.value = timer.seconds; startBtn.replaceChildren(I('clock'), 'Start timer'); }
        else { timer.start = Date.now(); startBtn.replaceChildren(I('clock'), 'Stop timer'); }
      },
    }, I('clock'), timer.start ? 'Stop timer' : 'Start timer');
    const seg = h('div', { class: 'segmented', role: 'group', 'aria-label': `Task ${n} outcome` }, OUTCOMES.map(([v, label]) => h('button', {
      type: 'button', 'aria-pressed': String(outcome === v), onclick: (e) => { outcome = v; [...seg.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
    }, label)));
    return h('li', { class: 'rs-task' },
      h('div', { class: 'rs-task-head' }, h('strong', null, `${n}. ${t.name}`), saved ? h('span', { class: 'pill pill-completed' }, I('check'), 'Recorded') : null),
      h('p', { class: 'hint' }, `"${t.scenario}" Success: ${t.criterion}.`),
      seg,
      h('div', { class: 'rs-task-fields' },
        h('div', { class: 'rs-inline' }, startBtn, secs, h('span', { class: 'hint' }, 'seconds')),
        h('div', { class: 'rs-inline' }, errs, h('span', { class: 'hint' }, 'errors')),
        notes),
      h('button', {
        class: 'btn btn-primary btn-sm', type: 'button', onclick: () => {
          if (!outcome) { AS.toast('Choose how the task ended.', { tone: 'error' }); return; }
          call('POST', `/api/research/participants/${p.id}/task`, { task: n, outcome, seconds: secs.value, errors: errs.value, notes: notes.value }, `Task ${n} saved for ${p.code}.`);
        },
      }, 'Save task ' + n));
  }

  function participantPanel(p) {
    const susUrl = linkFor('/study/sus/' + p.token);
    const notes = h('textarea', { class: 'input', rows: 6, placeholder: 'Answers to the interview guide (Part 2), in the participant\'s words where possible' }, (p.interview && p.interview.notes) || '');
    const quotes = h('textarea', { class: 'input', rows: 3, placeholder: 'Quotes worth keeping, one per line' }, (p.interview && p.interview.quotes) || '');
    return h('section', { class: 'card stack rs-panel', 'aria-labelledby': 'rs-p-h' },
      h('div', { class: 'rp-card-head' },
        h('h2', { class: 'h2', id: 'rs-p-h' }, `${p.code} · ${p.group}`),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { open = null; AS.render(); } }, I('x'), 'Close')),
      h('div', { class: 'rs-sus' },
        h('div', null, h('strong', null, 'SUS questionnaire'), h('p', { class: 'hint' }, p.sus ? `Answered: score ${p.sus.score}` : 'Not answered yet. Give this link to the participant right after the tasks.'),
          h('code', { class: 'chan-url' }, susUrl)),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => copy(susUrl) }, 'Copy link'),
          h('a', { class: 'btn btn-secondary btn-sm', href: susUrl, target: '_blank', rel: 'noopener' }, I('external'), 'Open'))),
      h('h3', { class: 'h3' }, 'Interview (Part 2)'),
      notes, quotes,
      h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => call('POST', `/api/research/participants/${p.id}/interview`, { notes: notes.value, quotes: quotes.value }, 'Interview notes saved.') }, 'Save interview notes'),
      h('h3', { class: 'h3' }, 'Usability tasks (Part 5)'),
      h('ol', { class: 'rs-tasks' }, data.tasks.map((t, i) => taskRow(p, t, i))));
  }

  function participantsCard() {
    const rows = data.participants.map((p) => h('tr', null,
      h('th', { scope: 'row' }, p.code), h('td', null, p.group),
      h('td', null, p.interview && p.interview.notes ? 'Yes' : '–'),
      h('td', null, `${Object.keys(p.tasks || {}).length} of ${data.tasks.length}`),
      h('td', null, p.sus ? String(p.sus.score) : '–'),
      h('td', null, h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => { open = p.id; Object.keys(timers).forEach((k) => delete timers[k]); AS.render(); } }, 'Open'),
        h('button', { class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button', 'aria-label': `Delete ${p.code}`, onclick: async () => {
          if (await AS.confirm({ title: `Delete ${p.code}?`, body: 'Their interview notes, task results and SUS answers are deleted too.', ok: 'Delete', cancel: 'Keep', danger: true })) call('DELETE', `/api/research/participants/${p.id}`, null, `${p.code} deleted.`);
        } }, I('trash'))))));
    return h('section', { class: 'card stack' },
      h('h2', { class: 'h2' }, 'Participants'),
      h('p', { class: 'hint' }, 'Aim for 6–8 people who match the personas: at least 2 students, 2 parents or caregivers, 1–2 adults over 60, 1 clinic staff member, and if possible 1 person with a visual impairment.'),
      addParticipant(),
      data.participants.length
        ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
          h('thead', null, h('tr', null, ['Code', 'Group', 'Interview', 'Tasks', 'SUS', ''].map((c) => h('th', { scope: 'col' }, c)))), h('tbody', null, rows)))
        : h('p', { class: 'hint' }, 'No participants yet.'));
  }

  function evaluatorsCard() {
    const group = h('input', { class: 'input', id: 'rs-eg', placeholder: 'Their group, e.g. Group 4' });
    const findings = data.evaluators.flatMap((e) => (e.findings || []).map((f) => Object.assign({ code: e.code }, f))).sort((a, b) => b.severity - a.severity || a.heuristic - b.heuristic);
    return h('section', { class: 'card stack' },
      h('h2', { class: 'h2' }, 'Heuristic evaluation (Part 3)'),
      h('p', { class: 'hint' }, 'Give each evaluator from another group their own link. They try both designs and record problems against Nielsen\'s heuristics with a severity.'),
      h('form', { class: 'rs-add', onsubmit: (e) => { e.preventDefault(); call('POST', '/api/research/evaluators', { group: group.value }, 'Evaluator link created.'); } },
        h('div', { class: 'field' }, h('label', { class: 'label', for: 'rs-eg' }, 'Evaluator\'s group'), group),
        h('button', { class: 'btn btn-primary btn-sm', type: 'submit' }, I('plus'), 'Create evaluator link')),
      data.evaluators.length ? h('ul', { class: 'plain-list' }, data.evaluators.map((e) => {
        const url = linkFor('/study/review/' + e.token);
        return h('li', { class: 'chan-row' },
          h('div', null, h('strong', null, `${e.code}${e.group ? ' · ' + e.group : ''} · ${(e.findings || []).length} findings`), h('code', { class: 'chan-url' }, url)),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => copy(url) }, 'Copy link'),
            h('button', { class: 'btn btn-ghost btn-sm btn-danger-text', type: 'button', 'aria-label': `Delete ${e.code}`, onclick: async () => {
              if (await AS.confirm({ title: `Delete ${e.code}?`, body: 'Their findings are deleted too.', ok: 'Delete', cancel: 'Keep', danger: true })) call('DELETE', `/api/research/evaluators/${e.id}`, null, `${e.code} deleted.`);
            } }, I('trash'))));
      })) : null,
      findings.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Severity', 'Design', 'Heuristic', 'Problem', 'Where', 'By'].map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', null, findings.map((f) => h('tr', null, h('th', { scope: 'row' }, String(f.severity)), h('td', null, f.alternative), h('td', null, data.heuristics[f.heuristic - 1]), h('td', null, f.problem), h('td', null, f.where || '–'), h('td', null, f.code))))))
        : h('p', { class: 'hint' }, 'No findings yet.'));
  }

  function resultsCard(sm) {
    return h('section', { class: 'card stack' },
      h('div', { class: 'rp-card-head' }, h('h2', { class: 'h2' }, 'Task results (Part 5)'),
        h('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: exportCsv }, I('download'), 'Download all data (CSV)')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Task', 'Tested', 'Unaided', 'With help', 'Not completed', 'Mean time (s)', 'Mean errors', 'Success criterion'].map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', null, sm.tasks.map((t) => h('tr', null, h('th', { scope: 'row' }, `${t.task}. ${t.name}`), [t.tested, t.unaided, t.withHelp, t.failed, t.meanSeconds == null ? '–' : t.meanSeconds, t.meanErrors == null ? '–' : t.meanErrors, t.criterion].map((v) => h('td', null, String(v)))))))));
  }

  function exportCsv() {
    const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v == null ? '' : v));
    const lines = [['record', 'code', 'group', 'item', 'value', 'detail'].join(',')];
    data.participants.forEach((p) => {
      if (p.sus) lines.push(['sus', p.code, p.group, 'score', p.sus.score, p.sus.answers.join(' ')].map(esc).join(','));
      Object.entries(p.tasks || {}).forEach(([n, t]) => lines.push(['task', p.code, p.group, `task ${n}`, t.outcome, `${t.seconds == null ? '' : t.seconds}s, ${t.errors} errors. ${t.notes}`].map(esc).join(',')));
      if (p.interview) lines.push(['interview', p.code, p.group, 'notes', p.interview.notes, p.interview.quotes].map(esc).join(','));
    });
    data.evaluators.forEach((e) => (e.findings || []).forEach((f) => lines.push(['heuristic', e.code, e.group, `${f.alternative} H${f.heuristic}`, f.severity, `${f.problem} (${f.where || ''})`].map(esc).join(','))));
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
    const a = h('a', { href: url, download: `afyaslot-research-${AS.todayISO()}.csv` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  S.research = () => {
    if (!data && !loading && !error) refresh();
    const body = !data
      ? (error ? h('p', { class: 'field-msg err' }, I('alert'), h('span', null, error)) : h('p', { class: 'hint' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), ' Loading the study…'))
      : h('div', { class: 'rs-body' }, tiles(data.summary),
        open && data.participants.find((p) => p.id === open) ? participantPanel(data.participants.find((p) => p.id === open)) : null,
        h('div', { class: 'admin-grid' }, participantsCard(), evaluatorsCard()),
        resultsCard(data.summary));
    return h('div', { class: 'staff' }, AS.staffHeader('Research and evaluation'),
      h('p', { class: 'hint rs-lead' }, 'For milestones 2, 3 and 5. Everything here is entered by the team, the participants and the evaluators; results update as records come in.'),
      body);
  };
})();
