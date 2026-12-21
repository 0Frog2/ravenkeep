'use strict';
// No-spend days: days without any "Wants" spending. Plus an optional monthly challenge.

const isNoSpend = d => !D.tx.some(x => x.type === 'expense' && x.date === d && bucketOf(x) === 'wants');
function noSpendStats() {
  const tdy = today(), first = monthStart(tdy);
  const startedAt = D.tx.length ? D.tx.reduce((m, x) => (x.date < m ? x.date : m), tdy) : tdy;
  let count = 0, streak = 0;
  for (let d = maxDate(first, startedAt); d < tdy; d = addDays(d, 1)) if (isNoSpend(d)) count++;
  // a streak counts finished days only; today still counts if nothing was spent yet
  for (let d = isNoSpend(tdy) ? tdy : addDays(tdy, -1), i = 0; i < 366 && d >= startedAt && isNoSpend(d); d = addDays(d, -1), i++) streak++;
  const todayClean = isNoSpend(tdy);
  return {count: count + (todayClean ? 1 : 0), streak, todayClean, goal: +D.settings.noSpendGoal || 0};
}

function noSpendCard() {
  if (!D.tx.length) return '';
  const s = noSpendStats();
  return `<div class="card nospend"><div class="card-head"><h3>${esc(t('ns.title'))}</h3><button class="link" onclick="editNoSpendGoal()">${esc(s.goal ? t('ns.changeGoal') : t('ns.setGoal'))}</button></div>
    <div class="stats"><div><small class="muted">${esc(t('ns.thisMonth'))}</small><b>${s.count}${s.goal ? ' / ' + s.goal : ''}</b></div><div><small class="muted">${esc(t('ns.streak'))}</small><b>🔥 ${s.streak}</b></div><div><small class="muted">${esc(t('date.today'))}</small><b>${s.todayClean ? '✅' : '—'}</b></div></div>
    ${s.goal ? progressBar(s.count / s.goal, s.count >= s.goal ? 'done' : '') : ''}
    <p class="muted small">${esc(s.goal && s.count >= s.goal ? t('ns.won') : t('ns.explain'))}</p></div>`;
}
function editNoSpendGoal() {
  const el = openSheet(t('ns.challenge'), `<p class="muted">${esc(t('ns.challengeText'))}</p><form>
    ${field(t('ns.goal'), `<input type="number" name="goal" min="0" max="31" value="${D.settings.noSpendGoal || 10}">`, t('ns.goalHint'))}
    <button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  bindForm(el, f => { D.settings.noSpendGoal = clamp(+f.goal || 0, 0, 31); commit(); });
}
