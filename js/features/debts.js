'use strict';
// Debts & loans: balance, interest, payments and when it will be paid off.

const debtPaid = d => sum(d.payments || [], p => p.amount);
const debtLeft = d => Math.max(0, (+d.balance || 0) - debtPaid(d));

// Month-by-month simulation with monthly interest. Returns null if the payment never covers the interest.
function payoffPlan(balance, apr, monthly) {
  const r = (+apr || 0) / 100 / 12;
  let b = balance, months = 0, interest = 0;
  if (b <= 0) return {months: 0, interest: 0};
  if (!(monthly > 0) || monthly <= b * r) return null;
  while (b > 0.005 && months < 600) { const i = b * r; interest += i; b = b + i - monthly; months++; }
  return months >= 600 ? null : {months, interest};
}
const payoffDate = months => addMonths(today(), months);

function moneyDebts() {
  const total = sum(D.debts, debtLeft), monthly = sum(D.debts.filter(d => debtLeft(d) > 0), d => +d.payment || 0);
  return `${D.debts.length ? `<div class="card stats"><div><small class="muted">${esc(t('debt.left'))}</small><b>${esc(money(total))}</b></div><div><small class="muted">${esc(t('debt.monthly'))}</small><b>${esc(money(monthly))}</b></div><div><small class="muted">${esc(t('debt.count'))}</small><b>${D.debts.filter(d => debtLeft(d) > 0).length}</b></div></div>` : ''}
    ${D.debts.length ? D.debts.map(d => {
      const left = debtLeft(d), plan = payoffPlan(left, d.rate, +d.payment), ratio = d.balance ? debtPaid(d) / d.balance : 0;
      return `<div class="card goal" onclick="debtDetail('${d.id}')"><div class="row"><b class="grow">${esc(d.name)}</b><span>${esc(money(left))}</span></div>${progressBar(ratio, left <= 0 ? 'done' : '')}
        <small class="muted">${left <= 0 ? esc(t('debt.paidOff')) : plan ? esc(t('debt.freeBy', {date: fmtMonth(payoffDate(plan.months))})) : esc(t('debt.never'))}${d.rate ? ' · ' + esc(num(d.rate)) + '%' : ''}</small></div>`;
    }).join('') : `<div class="card">${empty(t('debt.none'))}</div>`}
    <button class="btn block" onclick="editDebt()">${icon('plus', 18)} ${esc(t('debt.add'))} ${D.debts.length >= FREE_LIMITS.debts ? proBadge() : ''}</button>`;
}

function editDebt(id) {
  if (!id && !canAdd('debts')) return;
  const d = id ? D.debts.find(x => x.id === id) : {};
  const el = openSheet(id ? t('debt.edit') : t('debt.add'), `<form>
    ${field(t('common.name'), textInput('name', d.name || '', `required autofocus placeholder="${esc(t('debt.namePh'))}"`))}
    ${field(t('debt.balance'), amountInput('balance', d.balance ?? '', 'required'), t('debt.balanceHint'))}
    <div class="grid2">${field(t('debt.rate'), `<input name="rate" inputmode="decimal" value="${d.rate ?? ''}" placeholder="0">`)}${field(t('debt.payment'), amountInput('payment', d.payment ?? ''))}</div>
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmSheet(t('debt.deleteQ'))) { D.debts = D.debts.filter(x => x.id !== id); closeAllSheets(); commit(); } };
  bindForm(el, f => {
    const balance = r2(parseAmount(f.balance));
    if (!f.name.trim() || !(balance > 0)) return false;
    const rec = {name: f.name.trim(), balance, rate: parseAmount(f.rate) || 0, payment: r2(parseAmount(f.payment)) || 0};
    if (id) Object.assign(d, rec); else D.debts.push({id: uid(), payments: [], start: today(), ...rec});
    commit();
  });
}

function debtDetail(id) {
  const d = D.debts.find(x => x.id === id), left = debtLeft(d), plan = payoffPlan(left, d.rate, +d.payment);
  const whatIf = isPro() && left > 0 ? `<div class="card inner"><b>${esc(t('debt.whatIf'))}</b>
      ${field(t('debt.extra'), `<input type="range" name="extra" min="0" max="${Math.max(50, Math.ceil(left / 10))}" step="${currencyDigits() ? 5 : 500}" value="0">`)}
      <p class="muted small" data-whatif></p></div>` : left > 0 ? `<p class="muted small" onclick="requirePro('debtPlanner')">${icon('star', 14)} ${esc(t('pro.f.debtPlanner.d'))}</p>` : '';
  const el = openSheet(d.name, `<p class="big">${esc(money(left))}</p>
    <p class="muted">${left <= 0 ? esc(t('debt.paidOff')) : plan ? esc(t('debt.planText', {date: fmtMonth(payoffDate(plan.months)), interest: money(plan.interest)})) : esc(t('debt.never'))}</p>
    ${whatIf}
    <form class="grid2">${field(t('debt.pay'), amountInput('amount', d.payment || '', 'required'))}<div class="btn-col"><button class="btn primary">${esc(t('debt.logPayment'))}</button></div></form>
    <p class="hint">${esc(t('debt.payHint'))}</p>
    <ul class="list">${[...(d.payments || [])].reverse().map(p => `<li class="item"><span class="grow">${esc(fmtDateFull(p.date))}</span><span class="amt pos">${esc(money(p.amount))}</span></li>`).join('')}</ul>
    <button class="btn block" data-edit>${icon('edit', 18)} ${esc(t('common.edit'))}</button>`);
  const range = el.querySelector('[name=extra]');
  if (range) {
    const upd = () => { const ex = +range.value, p = payoffPlan(left, d.rate, (+d.payment || 0) + ex); el.querySelector('[data-whatif]').textContent = p ? t('debt.whatIfText', {extra: money(ex), date: fmtMonth(payoffDate(p.months)), saved: money(Math.max(0, (plan ? plan.interest : p.interest) - p.interest))}) : t('debt.never'); };
    range.oninput = upd; upd();
  }
  const form = el.querySelector('form');
  form.onsubmit = e => {
    e.preventDefault();
    const a = r2(parseAmount(form.amount.value));
    if (!(a > 0)) return;
    (d.payments ||= []).push({date: today(), amount: a});
    D.tx.push({id: uid(), type: 'expense', amount: a, cat: 'debt', note: d.name, date: today(), debtId: d.id, ...(useAccounts() ? {account: defaultAccount()} : {})});
    el.close(); commit(); toast(t('common.saved'));
  };
  el.querySelector('[data-edit]').onclick = () => editDebt(id);
}
