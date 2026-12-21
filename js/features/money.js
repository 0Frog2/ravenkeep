'use strict';
// Money screens: overview, transactions, bills & subscriptions, savings goals, reports.

const BUCKET_COLORS = {needs: '#4f6bed', wants: '#e0913a', savings: '#2ba37a'};

// ---------------------------------------------------------------- quick add
// One sheet for adding and editing income or expenses. Amount first, then a category tap.
function quickAdd(preset = {}) {
  const editing = preset.id ? D.tx.find(x => x.id === preset.id) : null;
  if (editing && editing.type === 'transfer') return transferDetail(editing);
  const x = editing ? {...editing} : {type: 'expense', date: today(), cat: lastCategory(), ...preset};
  const render_ = () => {
    const cats = x.type === 'expense'
      ? D.settings.categories.map(c => [c.id, catIcon(c), catName(c)])
      : INCOME_CATEGORIES.map(([id, ic]) => [id, ic, t('inc.' + id)]);
    if (!cats.some(c => c[0] === x.cat)) x.cat = cats[0][0];
    return `<form class="quick" autocomplete="off">
      ${segmented('type', [['expense', t('money.expense')], ['income', t('money.income')]], x.type)}
      <div class="big-amount"><span>${esc(currencySymbol(CURRENCY))}</span><input name="amount" inputmode="decimal" placeholder="0" value="${x.amount ? esc(num(x.amount, currencyDigits()).replace(/\s/g, '')) : ''}" autofocus aria-label="${esc(t('money.amount'))}"></div>
      <div class="chips" role="radiogroup" aria-label="${esc(t('money.category'))}">${cats.map(([id, ic, name]) => `<label class="chip"><input type="radio" name="cat" value="${esc(id)}"${id === x.cat ? ' checked' : ''}><span>${ic} ${esc(name)}</span></label>`).join('')}</div>
      <div class="limit-warn" hidden></div>
      ${field(t('money.note'), textInput('note', x.note || '', `placeholder="${esc(t('money.notePh'))}"`))}
      ${field(t('money.date'), `<input type="date" name="date" value="${x.date}">`)}
      ${useAccounts() ? field(t('acc.account'), selectInput('account', D.accounts.map(a => [a.id, accIcon(a) + ' ' + a.name]), x.account || defaultAccount())) : ''}
      ${receiptField(x)}
      <div class="btn-row">${editing ? `<button type="button" class="btn danger" data-del>${icon('trash', 18)} ${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div>
    </form>`;
  };
  const el = openSheet(editing ? t('money.editEntry') : t('money.addEntry'), render_());
  let saveReceipt = async () => {};
  const wire = () => {
    const form = el.querySelector('form');
    saveReceipt = wireReceipt(form, x);
    form.querySelectorAll('[name=type]').forEach(r => r.onchange = () => { Object.assign(x, formData(form), {amount: parseAmount(form.amount.value) || 0}); el.querySelector('.sheet-body').innerHTML = render_(); wire(); });
    const warn = () => {
      const box = form.querySelector('.limit-warn'), f = formData(form), st = f.type === 'expense' && isPro() ? limitStatus(f.cat, parseAmount(f.amount) || 0) : null;
      box.hidden = !(st && st.ratio > 0.85);
      if (st) box.textContent = st.left < 0 ? t('limits.over', {amount: money(-st.left)}) : t('limits.near', {amount: money(st.left)});
    };
    form.oninput = warn;
    const del = form.querySelector('[data-del]');
    if (del) del.onclick = async () => { if (await confirmSheet(t('money.deleteQ'))) { D.tx = D.tx.filter(y => y.id !== editing.id); setReceipt(editing.id, null); el.close(); commit(); } };
    form.onsubmit = e => {
      e.preventDefault();
      const f = formData(form), amount = r2(parseAmount(f.amount));
      if (!(amount > 0)) { form.amount.focus(); form.amount.classList.add('invalid'); return; }
      const rec = {...(editing || {id: uid()}), type: f.type, amount, cat: f.cat, note: f.note.trim(), date: f.date || today(), ...(f.account ? {account: f.account} : {})};
      if (editing) Object.assign(editing, rec); else D.tx.push(rec);
      rememberCategory(rec);
      saveReceipt(editing || rec);
      if (rec.type === 'expense') PREFS.lastCat = rec.cat, savePrefs();
      el.close(); commit();
      toast(editing ? t('common.saved') : t('money.addedToast', {amount: money(amount)}), editing ? null : {label: t('common.undo'), run: () => { D.tx = D.tx.filter(y => y.id !== rec.id); commit(); }});
    };
  };
  wire();
}
const lastCategory = () => (catById(PREFS.lastCat) ? PREFS.lastCat : 'groceries');

// ---------------------------------------------------------------- money screen
function viewMoney() {
  const tab = UI.moneyTab || 'overview';
  const tabs = [['overview', t('money.tab.overview')], ['activity', t('money.tab.activity')], ['bills', t('money.tab.bills')], ['savings', t('money.tab.savings')], ['debts', t('money.tab.debts')], ['accounts', t('money.tab.accounts')], ['reports', t('money.tab.reports')]];
  const body = {overview: moneyOverview, activity: moneyActivity, bills: moneyBills, savings: moneySavings, debts: moneyDebts, accounts: moneyAccounts, reports: moneyReports}[tab]();
  return `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" class="${k === tab ? 'on' : ''}" onclick="UI.moneyTab='${k}';render()">${esc(l)}</button>`).join('')}</div>${body}`;
}

function budgetCard(p = periodAt(), st = periodStats(p)) {
  if (p.total <= 0) return `<div class="card">${empty(t('money.noIncome'), `<button class="btn primary" onclick="quickAdd({type:'income',cat:'salary'})">${esc(t('money.addIncome'))}</button> <button class="btn" onclick="openSettings('pay')">${esc(t('money.setPay'))}</button>`)}</div>`;
  const row = k => {
    const used = st.spent[k] + st.committed[k], ratio = p.budget[k] ? used / p.budget[k] : 0;
    return `<div class="bucket"><div class="row"><span class="dot" style="background:${BUCKET_COLORS[k]}"></span><b>${esc(t('bucket.' + k))}</b><span class="grow"></span><span class="${st.left[k] < 0 ? 'neg' : ''}">${esc(k === 'savings' ? t('money.toSave', {amount: money(p.budget.savings)}) : t('money.leftOf', {left: money(st.left[k]), total: money(p.budget[k])}))}</span></div>${k === 'savings' ? '' : progressBar(ratio, ratio > 1 ? 'over' : '')}</div>`;
  };
  return `<div class="card"><div class="card-head"><h3>${esc(t('money.thisPeriod'))}</h3><span class="muted small">${esc(fmtDate(p.start))} – ${esc(fmtDate(p.end))}</span></div>
    <p class="muted small">${esc(p.estimated ? t('money.expectedIncome', {amount: money(p.total)}) : t('money.income') + ': ' + money(p.total))}</p>
    ${row('needs')}${row('wants')}${row('savings')}
    ${st.upcoming.length ? `<p class="muted small">${esc(t('money.billsReserved', {n: st.upcoming.length, amount: money(sum(st.upcoming, o => o.bill.amount))}))}</p>` : ''}</div>`;
}

function safeCard() {
  const p = periodAt(), s = safeToSpend(p);
  if (!s) return '';
  return `<div class="card safe"><div class="safe-grid">
    <div><span class="muted small">${esc(t('safe.today'))}</span><b class="${s.today < 0 ? 'neg' : ''}">${esc(money(s.today))}</b></div>
    <div><span class="muted small">${esc(t('safe.week'))}</span><b class="${s.week < 0 ? 'neg' : ''}">${esc(money(s.week))}</b></div></div>
    <p class="muted small">${esc(t('safe.explain', {n: s.daysLeft}))}</p></div>`;
}

function moneyOverview() {
  const p = periodAt(), st = periodStats(p);
  const recent = [...D.tx].sort(txSort).slice(0, 5);
  const limits = isPro() ? Object.keys(D.settings.limits).filter(k => +D.settings.limits[k] > 0) : [];
  const accs = useAccounts() ? `<div class="card" onclick="UI.moneyTab='accounts';render()"><div class="card-head"><h3>${esc(t('acc.title'))}</h3><b>${esc(money(sum(D.accounts, accountBalance)))}</b></div><div class="acc-strip">${D.accounts.map(a => `<span>${accIcon(a)} ${esc(a.name)} <b>${esc(money(accountBalance(a), {compact: true}))}</b></span>`).join('')}</div></div>` : '';
  return `${safeCard()}${budgetCard(p, st)}${accs}${noSpendCard()}
    ${limits.length ? `<div class="card"><div class="card-head"><h3>${esc(t('limits.title'))}</h3></div>${limits.map(id => { const s = limitStatus(id, 0, p), c = catById(id); return s && c ? `<div class="bucket"><div class="row"><span>${catIcon(c)} ${esc(catName(c))}</span><span class="grow"></span><span class="${s.left < 0 ? 'neg' : ''}">${esc(t('money.leftOf', {left: money(s.left), total: money(s.lim)}))}</span></div>${progressBar(s.ratio, s.ratio > 1 ? 'over' : '')}</div>` : ''; }).join('')}</div>` : ''}
    <div class="card"><div class="card-head"><h3>${esc(t('money.recent'))}</h3><button class="link" onclick="UI.moneyTab='activity';render()">${esc(t('common.seeAll'))}</button></div>
    ${recent.length ? `<ul class="list">${recent.map(txRow).join('')}</ul>` : empty(t('money.noTx'))}</div>`;
}

const txSort = (a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1);
function txRow(x) {
  if (x.type === 'transfer') return `<li class="item" onclick="quickAdd({id:'${x.id}'})"><span class="avatar">${icon('repeat', 18)}</span><span class="grow"><b>${esc(x.note || t('acc.transfer'))}</b><small class="muted">${esc(accName(x.from))} → ${esc(accName(x.to))} · ${esc(fmtDate(x.date))}</small></span><span class="amt">${esc(money(x.amount))}</span></li>`;
  const isIn = x.type === 'income', c = catById(x.cat);
  const name = isIn ? incomeCatName(x.cat) : catName(c);
  return `<li class="item" onclick="quickAdd({id:'${x.id}'})"><span class="avatar">${isIn ? incomeCatIcon(x.cat) : catIcon(c)}</span>
    <span class="grow"><b>${esc(x.note || name)}</b><small class="muted">${esc(x.note ? name + ' · ' : '')}${esc(fmtDate(x.date))}${useAccounts() ? ' · ' + esc(accName(x.account)) : ''}${x.receipt ? ' · 🧾' : ''}${x.ruleId ? ' · 🔁' : ''}</small></span>
    <span class="amt ${isIn ? 'pos' : ''}">${esc(money(isIn ? x.amount : -x.amount))}</span></li>`;
}

function moneyActivity() {
  const q = (UI.txQuery || '').toLowerCase(), month = UI.txMonth || today().slice(0, 7);
  const list = D.tx.filter(x => x.date.startsWith(month) && (!q || (x.note || '').toLowerCase().includes(q) || (x.type === 'income' ? incomeCatName(x.cat) : x.type === 'transfer' ? t('acc.transfer') : catName(catById(x.cat))).toLowerCase().includes(q))).sort(txSort);
  const inSum = sum(list.filter(x => x.type === 'income'), x => x.amount), outSum = sum(list.filter(x => x.type === 'expense'), x => x.amount);
  const groups = {};
  for (const x of list) (groups[x.date] ||= []).push(x);
  const shift = n => { const d = pd(month + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  return `<div class="month-nav"><button class="icon-btn" onclick="UI.txMonth='${shift(-1)}';render()" aria-label="${esc(t('common.previous'))}">${icon('back')}</button><b>${esc(fmtMonth(month))}</b><button class="icon-btn" onclick="UI.txMonth='${shift(1)}';render()" aria-label="${esc(t('common.next'))}">${icon('chevron')}</button></div>
    <div class="btn-row wrap"><button class="btn small" onclick="importBankCSV()">${icon('upload', 16)} ${esc(t('bank.title'))} ${proBadge()}</button></div>
    <div class="search">${icon('search', 18)}<input type="search" placeholder="${esc(t('common.search'))}" value="${esc(UI.txQuery || '')}" oninput="UI.txQuery=this.value;rerenderKeepFocus(this)"></div>
    <div class="card stats"><div><small class="muted">${esc(t('money.in'))}</small><b class="pos">${esc(money(inSum))}</b></div><div><small class="muted">${esc(t('money.out'))}</small><b>${esc(money(outSum))}</b></div><div><small class="muted">${esc(t('money.net'))}</small><b class="${inSum - outSum < 0 ? 'neg' : 'pos'}">${esc(money(inSum - outSum))}</b></div></div>
    ${list.length ? Object.keys(groups).map(d => `<h4 class="group">${esc(fmtDateLong(d))}</h4><ul class="list card">${groups[d].map(txRow).join('')}</ul>`).join('') : empty(t('money.noTx'))}`;
}

// ---------------------------------------------------------------- bills
function moneyBills() {
  const tdy = today(), due = billsDue(tdy, addDays(tdy, 31));
  const freqLabel = b => b.freq === 'yearly' ? t('bills.yearly') : b.freq === 'weekly' ? t('bills.weekly') : t('bills.monthly');
  return `<div class="card"><div class="card-head"><h3>${esc(t('bills.next30'))}</h3></div>
    ${due.length ? `<ul class="list">${due.map(o => `<li class="item"><span class="avatar">${catIcon(catById(o.bill.cat))}</span><span class="grow"><b>${esc(o.bill.name)}</b><small class="muted">${esc(fmtDateLong(o.date))} · ${esc(relDays(o.date))}</small></span><span class="amt">${esc(money(o.bill.amount))}</span>${o.paid ? `<span class="badge ok">${esc(t('bills.paid'))}</span>` : `<button class="btn small" onclick="payBillById('${o.bill.id}','${o.date}')">${esc(t('bills.markPaid'))}</button>`}</li>`).join('')}</ul>` : empty(t('bills.none'))}</div>
    <div class="card"><div class="card-head"><h3>${esc(t('bills.all'))}</h3><span class="muted small">${esc(t('bills.perMonth', {amount: money(monthlyBillsTotal())}))}</span></div>
    ${D.bills.length ? `<ul class="list">${D.bills.map(b => `<li class="item" onclick="editBill('${b.id}')"><span class="avatar">${catIcon(catById(b.cat))}</span><span class="grow"><b>${esc(b.name)}</b><small class="muted">${esc(freqLabel(b))}${b.active === false ? ' · ' + esc(t('bills.paused')) : ''}</small></span><span class="amt">${esc(money(b.amount))}</span></li>`).join('')}</ul>` : ''}
    <button class="btn block" onclick="editBill()">${icon('plus', 18)} ${esc(t('bills.add'))}</button></div>${recurringCard()}`;
}
function payBillById(id, date) { const b = D.bills.find(x => x.id === id); if (b) payBill(occ(b, date)); }

function editBill(id) {
  const b = id ? D.bills.find(x => x.id === id) : {freq: 'monthly', day: +today().slice(8), month: +today().slice(5, 7), weekday: 0, cat: 'bills', active: true};
  const el = openSheet(id ? t('bills.edit') : t('bills.add'), `<form>
    ${field(t('common.name'), textInput('name', b.name || '', `required placeholder="${esc(t('bills.namePh'))}"`))}
    ${field(t('money.amount'), amountInput('amount', b.amount ?? '', 'required'))}
    ${field(t('money.category'), selectInput('cat', D.settings.categories.map(c => [c.id, catIcon(c) + ' ' + catName(c)]), b.cat))}
    ${field(t('bills.repeats'), segmented('freq', [['monthly', t('bills.monthly')], ['yearly', t('bills.yearly')], ['weekly', t('bills.weekly')]], b.freq))}
    <div class="grid2">${field(t('bills.day'), `<input type="number" name="day" min="1" max="31" value="${b.day}">`)}${field(t('bills.month'), selectInput('month', monthNames().map((m, i) => [i + 1, m]), b.month))}</div>
    ${field(t('bills.weekday'), selectInput('weekday', weekdayNames('long').map((w, i) => [i, w]), b.weekday))}
    ${toggle('active', b.active !== false, t('bills.active'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const form = el.querySelector('form');
  const sync = () => { const f = form.querySelector('[name=freq]:checked').value; form.day.closest('.field').hidden = f === 'weekly'; form.month.closest('.field').hidden = f !== 'yearly'; form.weekday.closest('.field').hidden = f !== 'weekly'; };
  form.onchange = sync; sync();
  const del = form.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('bills.deleteQ'))) { D.bills = D.bills.filter(x => x.id !== id); el.close(); commit(); } };
  bindForm(el, f => {
    const amount = r2(parseAmount(f.amount));
    if (!f.name.trim() || !(amount > 0)) return false;
    const rec = {...b, id: b.id || uid(), name: f.name.trim(), amount, cat: f.cat, freq: f.freq, day: clamp(+f.day || 1, 1, 31), month: +f.month, weekday: +f.weekday, active: f.active};
    if (!id) { rec.start = today(); D.bills.push(rec); } else Object.assign(b, rec);
    commit();
  });
}

// ---------------------------------------------------------------- savings goals
function moneySavings() {
  const p = periodAt();
  return `<div class="card"><p class="muted small">${esc(t('savings.planned', {amount: money(p.budget.savings)}))}</p></div>
    ${D.savings.length ? D.savings.map(g => { const s = savedIn(g), r = g.target ? s / g.target : 0; return `<div class="card goal" onclick="savingsDetail('${g.id}')"><div class="row"><b class="grow">${esc(g.name)}</b><span>${esc(money(s))}${g.target ? ' / ' + esc(money(g.target)) : ''}</span></div>${g.target ? progressBar(r, r >= 1 ? 'done' : '') : ''}${g.deadline ? `<small class="muted">${esc(t('savings.by', {date: fmtDateFull(g.deadline)}))}${g.target && s < g.target ? ' · ' + esc(t('savings.perMonth', {amount: money(perMonthNeeded(g))})) : ''}</small>` : ''}</div>`; }).join('') : `<div class="card">${empty(t('savings.none'))}</div>`}
    <button class="btn block" onclick="editSavings()">${icon('plus', 18)} ${esc(t('savings.add'))} ${D.savings.length >= FREE_LIMITS.savings ? proBadge() : ''}</button>`;
}
function perMonthNeeded(g) { const months = Math.max(1, diffDays(today(), g.deadline) / 30.4); return Math.max(0, (g.target - savedIn(g)) / months); }

function editSavings(id) {
  if (!id && !canAdd('savings')) return;
  const g = id ? D.savings.find(x => x.id === id) : {};
  const el = openSheet(id ? t('savings.edit') : t('savings.add'), `<form>
    ${field(t('common.name'), textInput('name', g.name || '', `required placeholder="${esc(t('savings.namePh'))}"`))}
    ${field(t('savings.target'), amountInput('target', g.target ?? ''), t('common.optional'))}
    ${field(t('savings.deadline'), `<input type="date" name="deadline" value="${g.deadline || ''}">`, t('common.optional'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('savings.deleteQ'))) { D.savings = D.savings.filter(x => x.id !== id); closeAllSheets(); commit(); } };
  bindForm(el, f => {
    if (!f.name.trim()) return false;
    const rec = {name: f.name.trim(), target: r2(parseAmount(f.target)) || 0, deadline: f.deadline || ''};
    if (id) Object.assign(g, rec); else D.savings.push({id: uid(), moves: [], ...rec});
    commit();
  });
}

function savingsDetail(id) {
  const g = D.savings.find(x => x.id === id);
  const el = openSheet(g.name, `<p class="big">${esc(money(savedIn(g)))}${g.target ? ` <small class="muted">/ ${esc(money(g.target))}</small>` : ''}</p>
    <form class="grid2"><div>${field(t('money.amount'), amountInput('amount', '', 'required'))}</div><div class="btn-col"><button class="btn primary" name="add" value="1">${esc(t('savings.deposit'))}</button><button class="btn" name="take" value="1" formnovalidate>${esc(t('savings.withdraw'))}</button></div></form>
    <ul class="list">${[...(g.moves || [])].reverse().map(m => `<li class="item"><span class="grow">${esc(fmtDateFull(m.date))}</span><span class="amt ${m.amount > 0 ? 'pos' : ''}">${esc(money(m.amount, {sign: true}))}</span></li>`).join('')}</ul>
    <button class="btn block" data-edit>${icon('edit', 18)} ${esc(t('common.edit'))}</button>`);
  const form = el.querySelector('form');
  form.onsubmit = e => {
    e.preventDefault();
    const a = r2(parseAmount(form.amount.value));
    if (!(a > 0)) return;
    (g.moves ||= []).push({date: today(), amount: e.submitter && e.submitter.name === 'take' ? -a : a});
    el.close(); commit(); toast(t('common.saved'));
  };
  el.querySelector('[data-edit]').onclick = () => editSavings(id);
}

// ---------------------------------------------------------------- reports (Pro)
function moneyReports() {
  const p = periodAt(), st = periodStats(p);
  const byCat = {};
  for (const x of st.expenses) byCat[x.cat] = (byCat[x.cat] || 0) + x.amount;
  const segs = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, v], i) => ({id, value: v, color: CHART_COLORS[i % CHART_COLORS.length]}));
  const breakdown = `<div class="card"><div class="card-head"><h3>${esc(t('reports.byCategory'))}</h3><span class="muted small">${esc(fmtDate(p.start))} – ${esc(fmtDate(p.end))}</span></div>
    ${segs.length ? `<div class="donut-row">${donut(segs, money(st.totalSpent, {compact: true}), t('reports.spent'))}<ul class="legend">${segs.map(s => `<li><span class="dot" style="background:${s.color}"></span>${catIcon(catById(s.id))} ${esc(catName(catById(s.id)))}<span class="grow"></span>${esc(money(s.value))}</li>`).join('')}</ul></div>` : empty(t('money.noTx'))}</div>`;
  if (!isPro()) return breakdown + `<div class="card locked" onclick="requirePro('reports')">${icon('lock')}<div><b>${esc(t('pro.f.reports'))}</b><small class="muted">${esc(t('pro.f.reports.d'))}</small></div>${proBadge()}</div>`;
  const months = [...Array(6)].map((_, i) => { const d = pd(today().slice(0, 7) + '-01'); d.setMonth(d.getMonth() - 5 + i); return iso(d).slice(0, 7); });
  const mIn = m => sum(D.tx.filter(x => x.type === 'income' && x.date.startsWith(m)), x => x.amount);
  const mOut = m => sum(D.tx.filter(x => x.type === 'expense' && x.date.startsWith(m)), x => x.amount);
  const cur = today().slice(0, 7), prev = months[4];
  const catRows = D.settings.categories.map(c => ({c, now: sum(D.tx.filter(x => x.type === 'expense' && x.cat === c.id && x.date.startsWith(cur)), x => x.amount), before: sum(D.tx.filter(x => x.type === 'expense' && x.cat === c.id && x.date.startsWith(prev)), x => x.amount)})).filter(r => r.now || r.before).sort((a, b) => b.now - a.now);
  return breakdown + `<div class="card"><div class="card-head"><h3>${esc(t('reports.spending6'))}</h3></div>${barChart(months.map(m => ({label: fmtMonthShort(m), value: mOut(m)})))}</div>
    <div class="card"><div class="card-head"><h3>${esc(t('reports.income6'))}</h3></div>${barChart(months.map(m => ({label: fmtMonthShort(m), value: mIn(m)})), {color: '#2ba37a'})}</div>
    <div class="card"><div class="card-head"><h3>${esc(t('reports.vsLast'))}</h3></div>${catRows.length ? `<ul class="list">${catRows.map(r => `<li class="item"><span class="avatar">${catIcon(r.c)}</span><span class="grow">${esc(catName(r.c))}<small class="muted">${esc(fmtMonthShort(prev))}: ${esc(money(r.before))}</small></span><span class="amt">${esc(money(r.now))}</span><span class="delta ${r.now > r.before ? 'neg' : 'pos'}">${r.before ? (r.now >= r.before ? '▲' : '▼') + ' ' + esc(pct(Math.abs(r.now - r.before) / r.before)) : ''}</span></li>`).join('')}</ul>` : empty(t('money.noTx'))}</div>`;
}

function transferDetail(x) {
  const el = openSheet(t('acc.transfer'), `<p class="big">${esc(money(x.amount))}</p><p class="muted">${esc(accName(x.from))} → ${esc(accName(x.to))} · ${esc(fmtDateFull(x.date))}</p>${x.note ? `<p>${esc(x.note)}</p>` : ''}
    <button class="btn danger block" data-del>${icon('trash', 18)} ${esc(t('common.delete'))}</button>`);
  el.querySelector('[data-del]').onclick = async () => { if (await confirmSheet(t('money.deleteQ'))) { D.tx = D.tx.filter(y => y.id !== x.id); closeAllSheets(); commit(); } };
}
