'use strict';
// Recurring income and expenses that are added automatically (salary, pocket money, gym fee paid by card…).
// Bills stay separate because they wait for you to mark them paid.

const FREQS = ['monthly', 'biweekly', 'weekly', 'yearly'];

// All dates a rule falls on between from and to (inclusive).
function ruleDates(r, from, to) {
  const out = [];
  if (r.freq === 'weekly' || r.freq === 'biweekly') {
    const step = r.freq === 'weekly' ? 7 : 14;
    let d = r.freq === 'weekly' ? addDays(from, (r.weekday - dowIndex(from) + 7) % 7) : addDays(r.anchor, Math.ceil(diffDays(r.anchor, from) / 14) * 14);
    for (; d <= to; d = addDays(d, step)) out.push(d);
    return out;
  }
  let y = +from.slice(0, 4), m = +from.slice(5, 7);
  while (`${y}-${pad(m)}` <= to.slice(0, 7)) {
    if (r.freq !== 'yearly' || +r.month === m) {
      const d = r.lastDay ? `${y}-${pad(m)}-${pad(daysIn(y, m))}` : `${y}-${pad(m)}-${pad(Math.min(+r.day || 1, daysIn(y, m)))}`;
      if (d >= from && d <= to) out.push(d);
    }
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}

// Adds every occurrence that is due and hasn't been added yet. Runs on start and when the day changes.
function postRecurring() {
  const tdy = today(); let added = 0;
  for (const r of D.recurring) {
    if (r.active === false) continue;
    const from = r.posted ? addDays(r.posted, 1) : r.start;
    if (from > tdy) continue;
    for (const d of ruleDates(r, from, tdy)) {
      if (D.tx.some(x => x.ruleId === r.id && x.date === d)) continue;
      D.tx.push({id: uid(), type: r.type, amount: r.amount, cat: r.cat, note: r.note || '', date: d, ruleId: r.id, ...(r.account ? {account: r.account} : {})});
      added++;
    }
    r.posted = tdy;
  }
  if (added) { saveData(); toast(t('rec.posted', {n: added})); }
}

const ruleLabel = r => t('rec.f.' + r.freq) + (r.freq === 'weekly' ? ' · ' + weekdayNames('long')[r.weekday] : r.freq === 'biweekly' ? '' : r.lastDay ? ' · ' + t('rec.lastDay') : ' · ' + t('rec.onDay', {n: r.day}));

function recurringCard() {
  const list = [...D.recurring].sort((a, b) => (a.type === b.type ? 0 : a.type === 'income' ? -1 : 1));
  return `<div class="card"><div class="card-head"><h3>${esc(t('rec.title'))}</h3><span class="muted small">${esc(t('rec.sub'))}</span></div>
    ${list.length ? `<ul class="list">${list.map(r => `<li class="item" onclick="editRecurring('${r.id}')"><span class="avatar">${r.type === 'income' ? incomeCatIcon(r.cat) : catIcon(catById(r.cat))}</span><span class="grow"><b>${esc(r.note || (r.type === 'income' ? incomeCatName(r.cat) : catName(catById(r.cat))))}</b><small class="muted">${esc(ruleLabel(r))}${r.active === false ? ' · ' + esc(t('bills.paused')) : ''}</small></span><span class="amt ${r.type === 'income' ? 'pos' : ''}">${esc(money(r.type === 'income' ? r.amount : -r.amount))}</span></li>`).join('')}</ul>` : `<p class="muted small">${esc(t('rec.none'))}</p>`}
    <button class="btn block" onclick="editRecurring()">${icon('plus', 18)} ${esc(t('rec.add'))}</button></div>`;
}

function editRecurring(id) {
  const r = id ? D.recurring.find(x => x.id === id) : {type: 'income', cat: 'salary', freq: 'monthly', day: +today().slice(8), weekday: dowIndex(today()), month: +today().slice(5, 7), anchor: today(), start: today(), active: true};
  const catOpts = type => type === 'income' ? INCOME_CATEGORIES.map(([c, ic]) => [c, ic + ' ' + t('inc.' + c)]) : D.settings.categories.map(c => [c.id, catIcon(c) + ' ' + catName(c)]);
  const el = openSheet(id ? t('rec.edit') : t('rec.add'), `<form>
    ${segmented('type', [['income', t('money.income')], ['expense', t('money.expense')]], r.type)}
    <div style="height:12px"></div>
    ${field(t('money.amount'), amountInput('amount', r.amount ?? '', 'required'))}
    ${field(t('money.category'), selectInput('cat', catOpts(r.type), r.cat))}
    ${field(t('money.note'), textInput('note', r.note || '', `placeholder="${esc(t('rec.notePh'))}"`))}
    ${field(t('bills.repeats'), selectInput('freq', FREQS.map(f => [f, t('rec.f.' + f)]), r.freq))}
    <div data-f="monthly yearly">${field(t('bills.day'), `<input type="number" name="day" min="1" max="31" value="${r.day}">`)}${toggle('lastDay', r.lastDay, t('rec.lastDay'))}</div>
    <div data-f="yearly">${field(t('bills.month'), selectInput('month', monthNames().map((m, i) => [i + 1, m]), r.month))}</div>
    <div data-f="weekly">${field(t('bills.weekday'), selectInput('weekday', weekdayNames('long').map((w, i) => [i, w]), r.weekday))}</div>
    <div data-f="biweekly">${field(t('rec.anchor'), `<input type="date" name="anchor" value="${r.anchor}">`)}</div>
    ${useAccounts() ? field(t('acc.account'), selectInput('account', D.accounts.map(a => [a.id, a.name]), r.account || defaultAccount())) : ''}
    ${field(t('rec.start'), `<input type="date" name="start" value="${r.start}">`, t('rec.startHint'))}
    ${toggle('active', r.active !== false, t('bills.active'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const form = el.querySelector('form');
  const sync = () => { const f = form.freq.value; form.querySelectorAll('[data-f]').forEach(e => e.hidden = !e.dataset.f.split(' ').includes(f)); };
  form.freq.onchange = sync; sync();
  form.querySelectorAll('[name=type]').forEach(x => x.onchange = () => { form.cat.innerHTML = catOpts(x.value).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); });
  const del = form.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('rec.deleteQ'))) { D.recurring = D.recurring.filter(x => x.id !== id); el.close(); commit(); } };
  bindForm(el, f => {
    const amount = r2(parseAmount(f.amount));
    if (!(amount > 0)) return false;
    const rec = {type: f.type, amount, cat: f.cat, note: f.note.trim(), freq: f.freq, day: clamp(+f.day || 1, 1, 31), lastDay: f.lastDay, month: +f.month, weekday: +f.weekday, anchor: f.anchor || today(), start: f.start || today(), active: f.active, account: f.account || ''};
    if (id) { const restart = rec.start !== r.start; Object.assign(r, rec); if (restart) delete r.posted; }
    else D.recurring.push({id: uid(), ...rec});
    postRecurring(); commit();
  });
}
