'use strict';
// Fitness (Pro): workouts, body weight and waist. Imports .csv and .txt from most workout apps
// (Hevy, Strong, FitNotes, Jefit and similar) by recognising their column names.

const LB = 0.45359237;
const unitW = () => D.settings.fitUnit || 'kg';
const showW = kg => num(unitW() === 'lb' ? kg / LB : kg, 1) + ' ' + unitW();
const toKg = (v, unit) => (/lb/i.test(unit || '') ? v * LB : v);

// ---- dates in the formats workout apps export
const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseAnyDate(s) {
  s = String(s || '').trim();
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (m && EN_MONTHS.includes(m[2].toLowerCase())) return `${m[3]}-${pad(EN_MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`;
  m = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && EN_MONTHS.includes(m[1].toLowerCase())) return `${m[3]}-${pad(EN_MONTHS.indexOf(m[1].toLowerCase()) + 1)}-${pad(m[2])}`;
  m = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (m) { let [d, mo] = [+m[1], +m[2]]; if (mo > 12) [d, mo] = [mo, d]; return `${m[3]}-${pad(mo)}-${pad(d)}`; }
  return null;
}

// ---- CSV import: find the columns by name
const COLS = {
  date: ['start_time', 'date', 'workout date', 'datetime', 'start time', 'time'],
  workout: ['title', 'workout name', 'workout', 'routine', 'routine name'],
  exercise: ['exercise_title', 'exercise name', 'exercise', 'exercise_name', 'movement'],
  weight: ['weight_kg', 'weight (kg)', 'weight (kgs)', 'weight_lbs', 'weight (lbs)', 'weight (lb)', 'weight', 'load'],
  reps: ['reps', 'repetitions', 'rep'],
};
function importCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim().toLowerCase().replace(/^"|"$/g, ''));
  const col = k => { for (const n of COLS[k]) { const i = head.indexOf(n); if (i > -1) return i; } return -1; };
  const c = {date: col('date'), workout: col('workout'), exercise: col('exercise'), weight: col('weight'), reps: col('reps')};
  if (c.date < 0 || c.exercise < 0) return [];
  const lbs = c.weight > -1 && /lb/.test(head[c.weight]);
  const byKey = new Map();
  for (const r of rows.slice(1)) {
    const date = parseAnyDate(r[c.date]);
    const ex = (r[c.exercise] || '').trim();
    if (!date || !ex) continue;
    const name = c.workout > -1 ? (r[c.workout] || '').trim() : '';
    const key = date + '|' + name + '|' + (c.date > -1 ? r[c.date].trim() : '');
    if (!byKey.has(key)) byKey.set(key, {date, name, exercises: []});
    const w = byKey.get(key);
    let e = w.exercises.find(x => x.name === ex);
    if (!e) w.exercises.push(e = {name: ex, sets: []});
    const kg = c.weight > -1 ? parseAmount(r[c.weight]) : 0, reps = c.reps > -1 ? parseInt(r[c.reps], 10) : 0;
    if (kg || reps) e.sets.push({kg: r2(lbs ? kg * LB : kg || 0), reps: reps || 0});
  }
  return [...byKey.values()];
}

// ---- plain-text import (what apps share as text, or what you type yourself)
//   15 Nov 2026 Push day          ← a date starts a workout, the rest of the line is its name
//   Bench Press                   ← a line without sets is an exercise
//   Set 1: 60 kg x 8   |  60x8  |  3x8 @ 60kg
function importText(text, fallbackDate = today()) {
  const out = []; let w = null, e = null;
  const ensureW = () => { if (!w) out.push(w = {date: fallbackDate, name: '', exercises: []}); };
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || /^(https?:|@)/.test(line)) continue;
    const date = parseAnyDate(line);
    if (date && !/[x×]\s*\d/.test(line)) { out.push(w = {date, name: line.replace(/\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s+[A-Za-z]{3}[a-z]*\.?,?\s+\d{4}|\d{1,2}[./]\d{1,2}[./]\d{4}|,?\s*\d{1,2}:\d{2}(\s*[ap]m)?/gi, '').replace(/^[\s,·–-]+|[\s,·–-]+$/g, ''), exercises: []}); e = null; continue; }
    let m = line.match(/(\d+)\s*[x×]\s*(\d+)\s*(?:@|at)\s*(\d+(?:[.,]\d+)?)\s*(kg|lbs?)?/i);
    if (m) { ensureW(); if (!e) w.exercises.push(e = {name: t('fit.exercise'), sets: []}); for (let i = 0; i < +m[1]; i++) e.sets.push({kg: r2(toKg(parseAmount(m[3]), m[4])), reps: +m[2]}); continue; }
    m = line.match(/(\d+(?:[.,]\d+)?)\s*(kg|lbs?)?\s*[x×]\s*(\d+)/i);
    if (m) { ensureW(); if (!e) w.exercises.push(e = {name: t('fit.exercise'), sets: []}); e.sets.push({kg: r2(toKg(parseAmount(m[1]), m[2])), reps: +m[3]}); continue; }
    m = line.match(/^(\d+)\s*reps?$/i);
    if (m) { ensureW(); if (!e) w.exercises.push(e = {name: t('fit.exercise'), sets: []}); e.sets.push({kg: 0, reps: +m[1]}); continue; }
    if (/^set\s*\d/i.test(line)) continue;
    ensureW();
    w.exercises.push(e = {name: line.replace(/\s*\(.*?\)\s*$/, ''), sets: []});
  }
  return out.filter(x => x.exercises.some(y => y.sets.length));
}

function addWorkouts(list) {
  let added = 0;
  for (const w of list) {
    const sig = w.date + '|' + w.exercises.map(e => e.name + e.sets.length).join(',');
    if (D.workouts.some(x => x.sig === sig)) continue;
    D.workouts.push({id: uid(), sig, ...w}); added++;
  }
  commit();
  return added;
}

// ---- stats
const volume = w => sum(w.exercises, e => sum(e.sets, s => s.kg * s.reps));
const setCount = w => sum(w.exercises, e => e.sets.length);
const est1RM = s => (s.reps > 0 ? s.kg * (1 + s.reps / 30) : 0);
function exerciseNames() { const m = new Map(); for (const w of D.workouts) for (const e of w.exercises) m.set(e.name, (m.get(e.name) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); }

// ---------------------------------------------------------------- screen
function viewFitness() {
  if (!isPro()) return `<div class="card locked" onclick="requirePro('fitness')">${icon('lock')}<div><b>${esc(t('pro.f.fitness'))}</b><small class="muted">${esc(t('pro.f.fitness.d'))}</small></div>${proBadge()}</div>`;
  const ws = [...D.workouts].sort((a, b) => (a.date < b.date ? 1 : -1));
  const month = today().slice(0, 7), thisMonth = ws.filter(w => w.date.startsWith(month)).length;
  const body = [...D.body].sort((a, b) => (a.date < b.date ? -1 : 1));
  const weeks = [...Array(8)].map((_, i) => addDays(mondayOf(today()), (i - 7) * 7));
  const ex = UI.fitExercise || exerciseNames()[0];
  const exPts = ex ? ws.filter(w => w.exercises.some(e => e.name === ex)).reverse().map(w => ({label: fmtDate(w.date), y: Math.max(...w.exercises.find(e => e.name === ex).sets.map(est1RM))})) : [];
  return `<div class="btn-row wrap"><button class="btn primary" onclick="logWorkout()">${icon('plus', 18)} ${esc(t('fit.logWorkout'))}</button><button class="btn" onclick="logBody()">${esc(t('fit.logBody'))}</button><button class="btn" onclick="importWorkouts()">${icon('upload', 18)} ${esc(t('fit.import'))}</button></div>
    <div class="card stats"><div><small class="muted">${esc(t('fit.thisMonth'))}</small><b>${thisMonth}</b></div><div><small class="muted">${esc(t('fit.last'))}</small><b>${ws[0] ? esc(relDays(ws[0].date)) : '—'}</b></div><div><small class="muted">${esc(t('fit.weight'))}</small><b>${body.length && body[body.length - 1].weight ? esc(showW(body[body.length - 1].weight)) : '—'}</b></div></div>
    <div class="card"><div class="card-head"><h3>${esc(t('fit.perWeek'))}</h3></div>${barChart(weeks.map(w => ({label: fmtDate(w), value: D.workouts.filter(x => x.date >= w && x.date <= addDays(w, 6)).length})), {fmt: v => String(v), height: 120})}</div>
    <div class="card"><div class="card-head"><h3>${esc(t('fit.weightTrend'))}</h3></div>${lineChart(body.filter(b => b.weight).map(b => ({label: fmtDate(b.date), y: unitW() === 'lb' ? b.weight / LB : b.weight})))}
      ${body.some(b => b.waist) ? `<h4 class="group">${esc(t('fit.waist'))}</h4>${lineChart(body.filter(b => b.waist).map(b => ({label: fmtDate(b.date), y: b.waist})))}` : ''}</div>
    ${ex ? `<div class="card"><div class="card-head"><h3>${esc(t('fit.strength'))}</h3>${selectInput('fitEx', exerciseNames().slice(0, 40).map(n => [n, n]), ex).replace('<select', '<select class="compact" onchange="UI.fitExercise=this.value;render()"')}</div>${lineChart(exPts, {fmt: v => showW(v)})}<p class="muted small">${esc(t('fit.1rmNote'))}</p></div>` : ''}
    <div class="card"><div class="card-head"><h3>${esc(t('fit.workouts'))}</h3><button class="link" onclick="exportWorkouts()">${icon('download', 16)} ${esc(t('fit.export'))}</button></div>
    ${ws.length ? `<ul class="list">${ws.slice(0, 30).map(w => `<li class="item" onclick="workoutDetail('${w.id}')"><span class="avatar">${icon('dumbbell', 18)}</span><span class="grow"><b>${esc(w.name || t('fit.workout'))}</b><small class="muted">${esc(fmtDateLong(w.date))} · ${esc(t('fit.summary', {ex: w.exercises.length, sets: setCount(w)}))}</small></span></li>`).join('')}</ul>` : empty(t('fit.none'))}</div>`;
}

function workoutDetail(id) {
  const w = D.workouts.find(x => x.id === id);
  const el = openSheet(w.name || t('fit.workout'), `<p class="muted">${esc(fmtDateFull(w.date))} · ${esc(t('fit.volume', {v: showW(volume(w))}))}</p>
    ${w.exercises.map(e => `<div class="ex"><b>${esc(e.name)}</b><ol>${e.sets.map(s => `<li>${s.kg ? esc(showW(s.kg)) + ' × ' : ''}${s.reps}</li>`).join('')}</ol></div>`).join('')}
    <button class="btn danger block" data-del>${icon('trash', 18)} ${esc(t('common.delete'))}</button>`);
  el.querySelector('[data-del]').onclick = async () => { if (await confirmSheet(t('fit.deleteQ'))) { D.workouts = D.workouts.filter(x => x.id !== id); closeAllSheets(); commit(); } };
}

function logWorkout() {
  const el = openSheet(t('fit.logWorkout'), `<form>
    <div class="grid2">${field(t('money.date'), `<input type="date" name="date" value="${today()}">`)}${field(t('common.name'), textInput('name', '', `placeholder="${esc(t('fit.namePh'))}"`))}</div>
    ${field(t('fit.exercises'), `<textarea name="text" rows="8" required placeholder="${esc(t('fit.textPh'))}"></textarea>`, t('fit.textHint'))}
    <button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  bindForm(el, f => {
    const list = importText(f.text, f.date);
    if (!list.length) { toast(t('fit.nothingFound')); return false; }
    list.forEach(w => { w.date = f.date; if (f.name.trim()) w.name = f.name.trim(); });
    addWorkouts(list); toast(t('common.saved'));
  });
}
function logBody() {
  const el = openSheet(t('fit.logBody'), `<form>
    ${field(t('money.date'), `<input type="date" name="date" value="${today()}">`)}
    <div class="grid2">${field(t('fit.weightUnit', {u: unitW()}), `<input name="weight" inputmode="decimal">`)}${field(t('fit.waistCm'), `<input name="waist" inputmode="decimal">`)}</div>
    <button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  bindForm(el, f => {
    const w = parseAmount(f.weight), waist = parseAmount(f.waist);
    if (isNaN(w) && isNaN(waist)) return false;
    D.body = D.body.filter(b => b.date !== f.date);
    D.body.push({date: f.date, weight: isNaN(w) ? null : r2(toKg(w, unitW())), waist: isNaN(waist) ? null : waist});
    commit(); toast(t('common.saved'));
  });
}
async function importWorkouts() {
  const file = await pickFile('.csv,.txt,text/csv,text/plain');
  if (!file) return;
  const text = await file.text();
  let list = /\.csv$/i.test(file.name) || text.split('\n')[0].split(/[,;\t]/).length > 3 ? importCSV(text) : [];
  if (!list.length) list = importText(text);
  if (!list.length) return toast(t('fit.nothingFound'));
  toast(t('fit.imported', {n: addWorkouts(list)}));
}
function exportWorkouts() {
  const rows = [['date', 'workout', 'exercise', 'set', 'weight_kg', 'reps']];
  for (const w of [...D.workouts].sort((a, b) => (a.date < b.date ? -1 : 1))) for (const e of w.exercises) e.sets.forEach((s, i) => rows.push([w.date, w.name || '', e.name, i + 1, s.kg, s.reps]));
  download(`ravenkeep-workouts-${today()}.csv`, toCSV(rows), 'text/csv');
}
