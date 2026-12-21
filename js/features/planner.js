'use strict';
// Tasks, people & birthdays, personal goals and the wishlist.

// ---------------------------------------------------------------- tasks
const REPEATS = ['none', 'daily', 'weekly', 'monthly'];
function nextDue(due, repeat) { return repeat === 'daily' ? addDays(due, 1) : repeat === 'weekly' ? addDays(due, 7) : repeat === 'monthly' ? addMonths(due, 1) : due; }
const openTasks = () => D.tasks.filter(x => !x.done).sort((a, b) => ((a.due || '9999') < (b.due || '9999') ? -1 : 1));

function taskRow(x) {
  const late = x.due && x.due < today();
  return `<li class="item task"><button class="check" onclick="event.stopPropagation();toggleTask('${x.id}')" aria-label="${esc(t('tasks.complete'))}">${x.done ? icon('check', 16) : ''}</button>
    <span class="grow" onclick="editTask('${x.id}')"><b class="${x.done ? 'strike' : ''}">${esc(x.title)}</b>${x.due ? `<small class="${late && !x.done ? 'neg' : 'muted'}">${esc(fmtDateLong(x.due))} · ${esc(relDays(x.due))}${x.repeat && x.repeat !== 'none' ? ' · ' + esc(t('repeat.' + x.repeat)) : ''}</small>` : ''}</span></li>`;
}
function toggleTask(id) {
  const x = D.tasks.find(y => y.id === id);
  if (!x.done && x.repeat && x.repeat !== 'none' && x.due) { x.due = nextDue(x.due, x.repeat); toast(t('tasks.nextOn', {date: fmtDateLong(x.due)})); }
  else { x.done = !x.done; x.doneAt = x.done ? today() : null; }
  commit();
}
function viewTasks() {
  const open = openTasks(), done = D.tasks.filter(x => x.done).sort((a, b) => ((a.doneAt || '') < (b.doneAt || '') ? 1 : -1)).slice(0, 20);
  return `<form class="inline-add" onsubmit="event.preventDefault();addTaskQuick(this)"><input name="title" placeholder="${esc(t('tasks.addPh'))}" aria-label="${esc(t('tasks.add'))}"><button class="btn primary" aria-label="${esc(t('tasks.add'))}">${icon('plus', 18)}</button></form>
    <div class="card">${open.length ? `<ul class="list">${open.map(taskRow).join('')}</ul>` : empty(t('tasks.none'))}</div>
    ${done.length ? `<details class="card"><summary>${esc(t('tasks.done', {n: done.length}))}</summary><ul class="list">${done.map(taskRow).join('')}</ul></details>` : ''}`;
}
function addTaskQuick(form) { const v = form.title.value.trim(); if (!v) return; D.tasks.push({id: uid(), title: v, due: '', repeat: 'none', done: false}); form.title.value = ''; commit(); }

function editTask(id, preset = {}) {
  const x = id ? D.tasks.find(y => y.id === id) : {repeat: 'none', ...preset};
  const el = openSheet(id ? t('tasks.edit') : t('tasks.add'), `<form>
    ${field(t('tasks.title'), textInput('title', x.title || '', 'required autofocus'))}
    ${field(t('tasks.due'), `<input type="date" name="due" value="${x.due || ''}">`, t('common.optional'))}
    ${field(t('tasks.repeat'), selectInput('repeat', REPEATS.map(r => [r, t('repeat.' + r)]), x.repeat || 'none'))}
    ${field(t('tasks.notes'), `<textarea name="notes" rows="3">${esc(x.notes || '')}</textarea>`)}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = () => { D.tasks = D.tasks.filter(y => y.id !== id); el.close(); commit(); };
  bindForm(el, f => {
    if (!f.title.trim()) return false;
    const rec = {title: f.title.trim(), due: f.due, repeat: f.repeat, notes: f.notes};
    if (id) Object.assign(x, rec); else D.tasks.push({id: uid(), done: false, ...rec});
    commit();
  });
}

// ---------------------------------------------------------------- people & birthdays
// Birthdays are stored as "YYYY-MM-DD", or "--MM-DD" when the year is unknown.
function nextBirthday(b) {
  const m = (b || '').match(/(\d{2})-(\d{2})$/);
  if (!m) return null;
  const tdy = today();
  for (const y of [+tdy.slice(0, 4), +tdy.slice(0, 4) + 1]) {
    let s = `${y}-${m[1]}-${m[2]}`;
    if (m[1] === '02' && m[2] === '29' && daysIn(y, 2) === 28) s = `${y}-03-01`;
    if (s >= tdy) return s;
  }
}
const ageOn = (b, date) => (/^\d{4}/.test(b || '') ? +date.slice(0, 4) - +b.slice(0, 4) : null);
const upcomingBirthdays = days => D.people.map(p => ({p, date: nextBirthday(p.birthday)})).filter(x => x.date && diffDays(today(), x.date) <= days).sort((a, b) => (a.date < b.date ? -1 : 1));

function viewPeople() {
  const list = D.people.map(p => ({p, date: nextBirthday(p.birthday)})).sort((a, b) => ((a.date || '9999') < (b.date || '9999') ? -1 : 1));
  return `<div class="card">${list.length ? `<ul class="list">${list.map(({p, date}) => `<li class="item" onclick="editPerson('${p.id}')"><span class="avatar letter">${esc((p.name || '?').slice(0, 1).toUpperCase())}</span><span class="grow"><b>${esc(p.name)}</b><small class="muted">${date ? esc(fmtDateLong(date)) + ' · ' + esc(relDays(date)) + (ageOn(p.birthday, date) ? ' · ' + esc(t('people.turns', {n: ageOn(p.birthday, date)})) : '') : esc(t('people.noBirthday'))}</small></span>${p.gifts ? icon('gift', 18) : ''}</li>`).join('')}</ul>` : empty(t('people.none'))}</div>
    <button class="btn block" onclick="editPerson()">${icon('plus', 18)} ${esc(t('people.add'))}</button>`;
}
function editPerson(id) {
  const p = id ? D.people.find(x => x.id === id) : {};
  const known = /^\d{4}/.test(p.birthday || ''), md = (p.birthday || '').match(/(\d{2})-(\d{2})$/) || [];
  const el = openSheet(id ? p.name : t('people.add'), `<form>
    ${field(t('common.name'), textInput('name', p.name || '', 'required autofocus'))}
    <div class="grid3">${field(t('people.day'), `<input type="number" name="day" min="1" max="31" value="${md[2] ? +md[2] : ''}">`)}${field(t('people.month'), selectInput('month', [['', '—'], ...monthNames().map((m, i) => [i + 1, m])], md[1] ? +md[1] : ''))}${field(t('people.year'), `<input type="number" name="year" min="1900" max="2100" value="${known ? p.birthday.slice(0, 4) : ''}">`)}</div>
    ${field(t('people.gifts'), `<textarea name="gifts" rows="2" placeholder="${esc(t('people.giftsPh'))}">${esc(p.gifts || '')}</textarea>`)}
    ${field(t('people.notes'), `<textarea name="notes" rows="2">${esc(p.notes || '')}</textarea>`)}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('people.deleteQ', {name: p.name}))) { D.people = D.people.filter(x => x.id !== id); el.close(); commit(); } };
  bindForm(el, f => {
    if (!f.name.trim()) return false;
    const b = f.day && f.month ? `${f.year ? f.year : '-'}-${pad(f.month)}-${pad(f.day)}` : '';
    const rec = {name: f.name.trim(), birthday: b, gifts: f.gifts, notes: f.notes};
    if (id) Object.assign(p, rec); else D.people.push({id: uid(), ...rec});
    commit();
  });
}

// ---------------------------------------------------------------- personal goals
const goalValue = g => (g.log || []).length ? g.log[g.log.length - 1].value : +g.start || 0;
function viewGoals() {
  return `${D.goals.length ? D.goals.map(g => { const v = goalValue(g), r = g.target ? (v - (+g.start || 0)) / ((+g.target) - (+g.start || 0) || 1) : 0; return `<div class="card goal" onclick="goalDetail('${g.id}')"><div class="row"><b class="grow">${esc(g.title)}</b><span>${esc(num(v))}${g.target ? ' / ' + esc(num(g.target)) : ''} ${esc(g.unit || '')}</span></div>${g.target ? progressBar(r, r >= 1 ? 'done' : '') : ''}${g.deadline ? `<small class="muted">${esc(t('savings.by', {date: fmtDateFull(g.deadline)}))}</small>` : ''}</div>`; }).join('') : `<div class="card">${empty(t('goals.none'))}</div>`}
    <button class="btn block" onclick="editGoal()">${icon('plus', 18)} ${esc(t('goals.add'))} ${D.goals.length >= FREE_LIMITS.goals ? proBadge() : ''}</button>`;
}
function editGoal(id) {
  if (!id && !canAdd('goals')) return;
  const g = id ? D.goals.find(x => x.id === id) : {};
  const el = openSheet(id ? t('goals.edit') : t('goals.add'), `<form>
    ${field(t('goals.title'), textInput('title', g.title || '', `required autofocus placeholder="${esc(t('goals.titlePh'))}"`))}
    <div class="grid3">${field(t('goals.start'), `<input name="start" inputmode="decimal" value="${g.start ?? 0}">`)}${field(t('goals.target'), `<input name="target" inputmode="decimal" value="${g.target ?? ''}">`)}${field(t('goals.unit'), textInput('unit', g.unit || '', `placeholder="${esc(t('goals.unitPh'))}"`))}</div>
    ${field(t('savings.deadline'), `<input type="date" name="deadline" value="${g.deadline || ''}">`, t('common.optional'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('goals.deleteQ'))) { D.goals = D.goals.filter(x => x.id !== id); closeAllSheets(); commit(); } };
  bindForm(el, f => {
    if (!f.title.trim()) return false;
    const rec = {title: f.title.trim(), start: parseAmount(f.start) || 0, target: parseAmount(f.target) || 0, unit: f.unit.trim(), deadline: f.deadline};
    if (id) Object.assign(g, rec); else D.goals.push({id: uid(), log: [], ...rec});
    commit();
  });
}
function goalDetail(id) {
  const g = D.goals.find(x => x.id === id);
  const pts = (g.log || []).map(l => ({label: fmtDate(l.date), y: l.value}));
  const el = openSheet(g.title, `${lineChart(pts)}
    <form class="grid2">${field(t('goals.newValue', {unit: g.unit || ''}), `<input name="value" inputmode="decimal" required value="${esc(num(goalValue(g)))}">`)}<div class="btn-col"><button class="btn primary">${esc(t('goals.log'))}</button></div></form>
    <button class="btn block" data-edit>${icon('edit', 18)} ${esc(t('common.edit'))}</button>`);
  const form = el.querySelector('form');
  form.onsubmit = e => { e.preventDefault(); const v = parseAmount(form.value.value); if (isNaN(v)) return; (g.log ||= []).push({date: today(), value: v}); el.close(); commit(); toast(t('common.saved')); };
  el.querySelector('[data-edit]').onclick = () => editGoal(id);
}

// ---------------------------------------------------------------- wishlist
function viewWishlist() {
  const open = D.wishlist.filter(w => !w.bought), bought = D.wishlist.filter(w => w.bought);
  const s = isPro() ? safeToSpend() : null;
  const hint = w => {
    if (!s || w.bucket !== 'wants') return '';
    if (s.week >= w.price) return `<small class="pos">${esc(t('wish.affordWeek'))}</small>`;
    const daily = Math.max(1, s.todayAllow);
    return `<small class="muted">${esc(t('wish.saveDays', {n: Math.ceil(w.price / daily)}))}</small>`;
  };
  return `<div class="card">${open.length ? `<ul class="list">${open.map(w => `<li class="item"><span class="grow" onclick="editWish('${w.id}')"><b>${esc(w.name)}</b><small class="muted">${esc(t('bucket.' + w.bucket))}${w.link ? ' · ' + esc(w.link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) : ''}</small>${hint(w)}</span><span class="amt">${esc(money(w.price))}</span><button class="btn small" onclick="buyWish('${w.id}')">${esc(t('wish.bought'))}</button></li>`).join('')}</ul>` : empty(t('wish.none'))}</div>
    <button class="btn block" onclick="editWish()">${icon('plus', 18)} ${esc(t('wish.add'))}</button>
    ${!isPro() && open.length ? `<p class="muted small center" onclick="requirePro('wishlistPlan')">${icon('star', 14)} ${esc(t('pro.f.wishlistPlan.d'))}</p>` : ''}
    ${bought.length ? `<details class="card"><summary>${esc(t('wish.boughtList', {n: bought.length}))}</summary><ul class="list">${bought.map(w => `<li class="item"><span class="grow strike">${esc(w.name)}</span><span class="amt">${esc(money(w.price))}</span></li>`).join('')}</ul></details>` : ''}`;
}
function editWish(id) {
  const w = id ? D.wishlist.find(x => x.id === id) : {bucket: 'wants'};
  const el = openSheet(id ? t('wish.edit') : t('wish.add'), `<form>
    ${field(t('common.name'), textInput('name', w.name || '', 'required autofocus'))}
    ${field(t('wish.price'), amountInput('price', w.price ?? '', 'required'))}
    ${field(t('wish.type'), segmented('bucket', [['needs', t('bucket.needs')], ['wants', t('bucket.wants')]], w.bucket))}
    ${field(t('wish.link'), `<input name="link" type="url" inputmode="url" value="${esc(w.link || '')}" placeholder="https://">`, t('common.optional'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = () => { D.wishlist = D.wishlist.filter(x => x.id !== id); el.close(); commit(); };
  bindForm(el, f => {
    const price = r2(parseAmount(f.price));
    if (!f.name.trim() || !(price > 0)) return false;
    const rec = {name: f.name.trim(), price, bucket: f.bucket, link: f.link.trim()};
    if (id) Object.assign(w, rec); else D.wishlist.push({id: uid(), ...rec});
    commit();
  });
}
function buyWish(id) {
  const w = D.wishlist.find(x => x.id === id);
  w.bought = today();
  quickAdd({type: 'expense', amount: w.price, note: w.name, cat: w.bucket === 'needs' ? 'other' : 'shopping'});
  saveData();
}
