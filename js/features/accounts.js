'use strict';
// Accounts (Pro): cash, card, bank and savings accounts with their own balances, and transfers between them.
// With no accounts set up, everything goes into one implicit main account.

const ACCOUNT_TYPES = [['bank', '🏦'], ['card', '💳'], ['cash', '💵'], ['saving', '🐖']];
const accIcon = a => (ACCOUNT_TYPES.find(x => x[0] === a.type) || ACCOUNT_TYPES[0])[1];
const accById = id => D.accounts.find(a => a.id === id);
const accName = id => { const a = accById(id); return a ? a.name : t('acc.main'); };
const useAccounts = () => isPro() && D.accounts.length > 0;
const defaultAccount = () => (D.accounts[0] || {}).id || '';

function accountBalance(a) {
  let b = +a.start || 0;
  for (const x of D.tx) {
    const acc = x.account || defaultAccount();
    if (x.type === 'transfer') { if (x.from === a.id) b -= x.amount; if (x.to === a.id) b += x.amount; }
    else if (acc === a.id) b += x.type === 'income' ? x.amount : -x.amount;
  }
  return b;
}

function moneyAccounts() {
  if (!isPro()) return `<div class="card locked" onclick="requirePro('accounts')">${icon('lock')}<div><b>${esc(t('pro.f.accounts'))}</b><small class="muted">${esc(t('pro.f.accounts.d'))}</small></div>${proBadge()}</div>`;
  const total = sum(D.accounts, accountBalance);
  return `${D.accounts.length ? `<div class="card"><div class="card-head"><h3>${esc(t('acc.total'))}</h3><b>${esc(money(total))}</b></div>
    <ul class="list">${D.accounts.map(a => { const b = accountBalance(a); return `<li class="item" onclick="editAccount('${a.id}')"><span class="avatar">${accIcon(a)}</span><span class="grow"><b>${esc(a.name)}</b><small class="muted">${esc(t('acc.t.' + a.type))}</small></span><span class="amt ${b < 0 ? 'neg' : ''}">${esc(money(b))}</span></li>`; }).join('')}</ul></div>` : `<div class="card">${empty(t('acc.none'))}</div>`}
    <div class="btn-row wrap"><button class="btn" onclick="editAccount()">${icon('plus', 18)} ${esc(t('acc.add'))}</button>${D.accounts.length > 1 ? `<button class="btn" onclick="addTransfer()">${icon('repeat', 18)} ${esc(t('acc.transfer'))}</button>` : ''}</div>`;
}

function editAccount(id) {
  if (!requirePro('accounts')) return;
  const a = id ? accById(id) : {type: 'bank'};
  const el = openSheet(id ? a.name : t('acc.add'), `<form>
    ${field(t('common.name'), textInput('name', a.name || '', `required autofocus placeholder="${esc(t('acc.namePh'))}"`))}
    ${field(t('acc.type'), segmented('type', ACCOUNT_TYPES.map(([k, ic]) => [k, ic + ' ' + t('acc.t.' + k)]), a.type))}
    ${field(t('acc.start'), amountInput('start', a.start ?? 0), t('acc.startHint'))}
    <div class="btn-row">${id ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    if (D.tx.some(x => x.account === id || x.from === id || x.to === id)) return toast(t('acc.inUse'));
    if (await confirmSheet(t('acc.deleteQ'))) { D.accounts = D.accounts.filter(x => x.id !== id); el.close(); commit(); }
  };
  bindForm(el, f => {
    if (!f.name.trim()) return false;
    const rec = {name: f.name.trim(), type: f.type, start: r2(parseAmount(f.start)) || 0};
    if (id) Object.assign(a, rec);
    else {
      // The first account takes over every existing entry so balances stay right.
      const first = !D.accounts.length, nid = uid();
      D.accounts.push({id: nid, ...rec});
      if (first) for (const x of D.tx) if (x.type !== 'transfer' && !x.account) x.account = nid;
    }
    commit();
  });
}

function addTransfer() {
  const opts = D.accounts.map(a => [a.id, accIcon(a) + ' ' + a.name]);
  const el = openSheet(t('acc.transfer'), `<form>
    ${field(t('money.amount'), amountInput('amount', '', 'required autofocus'))}
    <div class="grid2">${field(t('acc.from'), selectInput('from', opts, opts[0][0]))}${field(t('acc.to'), selectInput('to', opts, opts[1][0]))}</div>
    ${field(t('money.date'), `<input type="date" name="date" value="${today()}">`)}
    ${field(t('money.note'), textInput('note', ''))}
    <button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  bindForm(el, f => {
    const amount = r2(parseAmount(f.amount));
    if (!(amount > 0) || f.from === f.to) return false;
    D.tx.push({id: uid(), type: 'transfer', amount, from: f.from, to: f.to, date: f.date || today(), note: f.note.trim()});
    commit(); toast(t('common.saved'));
  });
}
