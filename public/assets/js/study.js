/* AfyaSlot study pages: the SUS questionnaire and the heuristic-evaluation form (reached through private links). */
(function () {
  'use strict';
  const form = document.querySelector('[data-study]');
  if (!form) return;
  const msg = form.querySelector('.form-msg');
  const btn = form.querySelector('button[type=submit]');
  const say = (text, kind) => { msg.textContent = text || ''; msg.className = 'form-msg' + (kind ? ' ' + kind : ''); };

  async function send(url, body) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'afyaslot' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data.error && data.error.message) || 'Could not save. Check the connection and try again.');
    return data;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('');
    const label = btn.textContent;
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      if (form.dataset.study === 'sus') {
        const answers = [];
        for (let i = 0; i < 10; i++) {
          const picked = form.querySelector(`input[name="q${i}"]:checked`);
          if (!picked) { say(`Answer statement ${i + 1}, then send.`, 'err'); form.querySelector(`input[name="q${i}"]`).focus(); return; }
          answers.push(Number(picked.value));
        }
        await send('/api/study/sus', { token: form.dataset.token, answers });
        form.hidden = true;
        const done = document.querySelector('.study-done');
        done.hidden = false;
        done.querySelector('h2').setAttribute('tabindex', '-1');
        done.querySelector('h2').focus();
      } else {
        const f = await send('/api/study/review', {
          token: form.dataset.token, alternative: form.alternative.value, heuristic: form.heuristic.value,
          severity: form.severity.value, problem: form.problem.value, where: form.where.value,
        });
        const li = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = `${form.alternative.selectedOptions[0].text} · ${form.heuristic.selectedOptions[0].text.replace(/^\d+\.\s*/, '')} · severity ${f.severity}`;
        const span = document.createElement('span');
        span.textContent = f.problem + (f.where ? ` (${f.where})` : '');
        li.append(strong, span);
        document.querySelector('[data-findings]').append(li);
        const count = document.querySelector('[data-count]');
        count.textContent = String(Number(count.textContent) + 1);
        form.problem.value = ''; form.where.value = '';
        say('Saved. Add the next finding.', 'ok');
        form.problem.focus();
      }
    } catch (err) {
      say(err.message, 'err');
    } finally {
      btn.removeAttribute('aria-busy'); btn.disabled = false; btn.textContent = label;
    }
  });
})();
