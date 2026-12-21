'use strict';
// Habits with streaks. Each habit can be planned for some days of the week only.

const habitPlanned = (h, date) => !h.days || h.days.length === 0 || h.days.includes(dowIndex(date));
const habitDone = (h, date) => !!(h.log || {})[date];

// Planned days in a row that were done, counting back from today (today not done yet doesn't break it).
function habitStreak(h) {
  let d = today(), n = 0;
  if (!habitDone(h, d)) d = addDays(d, -1);
  for (let i = 0; i < 1000; i++, d = addDays(d, -1)) {
    if (h.created && d < h.created) break;
    if (!habitPlanned(h, d)) continue;
    if (habitDone(h, d)) n++; else break;
  }
  return n;
}
function habitRate(h, days = 30) {
  let planned = 0, done = 0;
  for (let i = 0; i < days; i++) { const d = addDays(today(), -i); if (h.created && d < h.created) break; if (habitPlanned(h, d)) { planned++; if (habitDone(h, d)) done++; } }
  return planned ? done / planned : 0;
}
function toggleHabit(id, date = today()) {
  const h = D.habits.find(x => x.id === id);
  h.log ||= {};
  if (h.log[date]) delete h.log[date]; else h.log[date] = 1;
  commit();
}

function habitsTodayCard() {
  const list = D.habits.filter(h => habitPlanned(h, today()));
  if (!list.length) return '';
  return `<div class="card"><div class="card-head"><h3>${esc(t('mod.habits'))}</h3><button class="link" onclick="go('habits')">${esc(t('common.seeAll'))}</button></div>
    <div class="habit-chips">${list.map(h => `<button class="habit-chip${habitDone(h, today()) ? ' on' : ''}" onclick="toggleHabit('${h.id}')" aria-pressed="${habitDone(h, today())}"><span>${esc(h.icon || '✅')}</span>${esc(h.name)}${habitStreak(h) > 1 ? `<small>🔥 ${habitStreak(h)}</small>` : ''}</button>`).join('')}</div></div>`;
}

function viewHabits() {
  const week = [...Array(7)].map((_, i) => addDays(today(), i - 6));
  const wd = weekdayNames('narrow');
  return `${D.habits.length ? D.habits.map(h => `<div class="card habit">
      <div class="row"><span class="avatar">${esc(h.icon || '✅')}</span><span class="grow" onclick="editHabit('${h.id}')"><b>${esc(h.name)}</b><small class="muted">${esc(t('habit.streak', {n: habitStreak(h)}))} · ${esc(t('habit.rate', {p: pct(habitRate(h))}))}</small></span></div>
      <div class="week">${week.map(d => `<button class="${habitDone(h, d) ? 'on' : ''}${habitPlanned(h, d) ? '' : ' off'}${d === today() ? ' now' : ''}" onclick="toggleHabit('${h.id}','${d}')" aria-label="${esc(fmtDateLong(d))}"><small>${esc(wd[dowIndex(d)])}</small><span>${habitDone(h, d) ? icon('check', 14) : +d.slice(8)}</span></button>`).join('')}</div></div>`).join('') : `<div class="card">${empty(t('habit.none'))}</div>`}
    <button class="btn block" onclick="editHabit()">${icon('plus', 18)} ${esc(t('habit.add'))} ${D.habits.length >= FREE_LIMITS.habits ? proBadge() : ''}</button>`;
}

function editHabit(id) {
  if (!id && !canAdd('habits')) return;
  const h = id ? D.habits.find(x => x.id === id) : {icon: '✅', days: []};
  const wd = weekdayNames('short');
  const el = openSheet(id ? h.name : t('habit.add'), `<form>
    <div class="grid-icon">${field(t('cats.icon'), textInput('icon', h.icon || '', 'maxlength="4" class="emoji"'))}${field(t('common.name'), textInput('name', h.name || '', `required autofocus placeholder="${esc(t('habit.namePh'))}"`))}</div>
    <div class="field"><span class="label">${esc(t('habit.days'))}</span><div class="chips">${wd.map((w, i) => `<label class="chip"><input type="checkbox" name="d${i}"${!h.days.length || h.days.includes(i) ? ' checked' : ''}><span>${esc(w)}</span></label>`).join('')}</div></div>
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('habit.deleteQ'))) { D.habits = D.habits.filter(x => x.id !== id); el.close(); commit(); } };
  bindForm(el, f => {
    if (!f.name.trim()) return false;
    const days = [0, 1, 2, 3, 4, 5, 6].filter(i => f['d' + i]);
    const rec = {name: f.name.trim(), icon: f.icon.trim() || '✅', days: days.length === 7 ? [] : days};
    if (id) Object.assign(h, rec); else D.habits.push({id: uid(), log: {}, created: today(), ...rec});
    commit();
  });
}
