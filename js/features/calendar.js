'use strict';
// One calendar for everything: spending, income, bills, birthdays, tasks and workouts.

const on = k => D.settings.modules[k] !== false;

function eventsOn(date) {
  const ev = [];
  if (on('money')) {
    for (const x of D.tx.filter(y => y.date === date)) ev.push({kind: x.type, text: x.note || (x.type === 'income' ? incomeCatName(x.cat) : catName(catById(x.cat))), amount: x.type === 'income' ? x.amount : -x.amount, open: () => quickAdd({id: x.id})});
    for (const o of billsDue(date, date)) if (!o.paid) ev.push({kind: 'bill', text: o.bill.name, amount: -o.bill.amount, open: () => payBill(o)});
    if (nextPayday(addDays(date, -1)) === date && D.settings.pay.schedule !== 'irregular') ev.push({kind: 'payday', text: t('cal.payday')});
  }
  if (on('people')) for (const p of D.people) { const b = (p.birthday || '').slice(-5); if (b && b === date.slice(5)) ev.push({kind: 'birthday', text: t('cal.birthday', {name: p.name}), open: () => editPerson(p.id)}); }
  if (on('tasks')) for (const x of D.tasks.filter(y => y.due === date)) ev.push({kind: 'task', text: x.title, done: x.done, open: () => editTask(x.id)});
  if (on('fitness') && isPro()) for (const w of D.workouts.filter(y => y.date === date)) ev.push({kind: 'workout', text: w.name || t('fit.workout'), open: () => workoutDetail(w.id)});
  return ev;
}
const EVENT_COLORS = {expense: '#e0913a', income: '#2ba37a', bill: '#d24f4f', payday: '#2ba37a', birthday: '#c2558f', task: '#4f6bed', workout: '#7a5cd6'};

function viewCalendar() {
  const ym = UI.calMonth || today().slice(0, 7), first = ym + '-01';
  const start = mondayOf(first), sel = UI.calDay || today();
  const cells = [...Array(42)].map((_, i) => addDays(start, i));
  const shift = n => { const d = pd(first); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const grid = cells.map(d => {
    const ev = eventsOn(d), kinds = [...new Set(ev.map(e => e.kind))].slice(0, 4);
    const spent = sum(ev.filter(e => e.kind === 'expense'), e => -e.amount);
    return `<button class="day${d.slice(0, 7) !== ym ? ' out' : ''}${d === today() ? ' today' : ''}${d === sel ? ' sel' : ''}" onclick="UI.calDay='${d}';render()" aria-label="${esc(fmtDateFull(d))}">
      <span>${+d.slice(8)}</span>${spent ? `<small>${esc(money(spent, {compact: true}).replace(/[.,]\d+$/, ''))}</small>` : ''}<i>${kinds.map(k => `<b style="background:${EVENT_COLORS[k]}"></b>`).join('')}</i></button>`;
  }).join('');
  const ev = eventsOn(sel);
  UI.calEvents = ev;
  return `<div class="month-nav"><button class="icon-btn" onclick="UI.calMonth='${shift(-1)}';render()" aria-label="${esc(t('common.previous'))}">${icon('back')}</button><b>${esc(fmtMonth(ym))}</b><button class="icon-btn" onclick="UI.calMonth='${shift(1)}';render()" aria-label="${esc(t('common.next'))}">${icon('chevron')}</button></div>
    <div class="card cal"><div class="cal-head">${weekdayNames('narrow').map(w => `<span>${esc(w)}</span>`).join('')}</div><div class="cal-grid">${grid}</div></div>
    <div class="card"><div class="card-head"><h3>${esc(fmtDateLong(sel))}</h3><button class="link" onclick="addOnDay('${sel}')">${icon('plus', 16)} ${esc(t('common.add'))}</button></div>
    ${ev.length ? `<ul class="list">${ev.map((e, i) => `<li class="item" ${e.open ? `onclick="UI.calEvents[${i}].open()"` : ''}><span class="dot" style="background:${EVENT_COLORS[e.kind]}"></span><span class="grow ${e.done ? 'strike' : ''}">${esc(e.text)}<small class="muted">${esc(t('cal.kind.' + e.kind))}</small></span>${e.amount ? `<span class="amt ${e.amount > 0 ? 'pos' : ''}">${esc(money(e.amount))}</span>` : ''}</li>`).join('')}</ul>` : empty(t('cal.nothing'))}</div>`;
}

function addOnDay(date) {
  const opts = [];
  if (on('money')) opts.push(['expense', t('money.expense'), () => quickAdd({date})], ['income', t('money.income'), () => quickAdd({date, type: 'income', cat: 'salary'})]);
  if (on('tasks')) opts.push(['task', t('tasks.add'), () => editTask(null, {due: date})]);
  const el = openSheet(fmtDateLong(date), `<div class="menu">${opts.map(([k, l], i) => `<button class="menu-item" data-i="${i}"><span class="dot" style="background:${EVENT_COLORS[k]}"></span>${esc(l)}</button>`).join('')}</div>`);
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { el.close(); opts[+b.dataset.i][2](); });
}
