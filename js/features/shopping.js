'use strict';
// Shopping list. Tick things off in the shop, then log the total as one expense.

function viewShopping() {
  const open = D.shopping.filter(i => !i.done), done = D.shopping.filter(i => i.done);
  const est = sum(open, i => (+i.price || 0) * (+i.qty || 1));
  const row = i => `<li class="item task"><button class="check" onclick="toggleShop('${i.id}')" aria-label="${esc(t('shop.got'))}">${i.done ? icon('check', 16) : ''}</button>
    <span class="grow" onclick="editShop('${i.id}')"><b class="${i.done ? 'strike' : ''}">${esc(i.name)}${+i.qty > 1 ? ` × ${esc(num(i.qty, 2))}` : ''}</b>${i.price ? `<small class="muted">${esc(money(i.price))}</small>` : ''}</span></li>`;
  return `<form class="inline-add" onsubmit="event.preventDefault();addShopQuick(this)"><input name="name" placeholder="${esc(t('shop.addPh'))}" aria-label="${esc(t('shop.add'))}"><button class="btn primary" aria-label="${esc(t('shop.add'))}">${icon('plus', 18)}</button></form>
    <div class="card">${open.length ? `<ul class="list">${open.map(row).join('')}</ul>${est ? `<p class="muted small">${esc(t('shop.estimate', {amount: money(est)}))}</p>` : ''}` : empty(t('shop.none'))}</div>
    ${done.length ? `<div class="card"><div class="card-head"><h3>${esc(t('shop.inCart', {n: done.length}))}</h3></div><ul class="list">${done.map(row).join('')}</ul>
      <div class="btn-row wrap">${on('money') ? `<button class="btn primary" onclick="logShopping()">${esc(t('shop.log'))}</button>` : ''}<button class="btn" onclick="clearShopping()">${esc(t('shop.clear'))}</button></div></div>` : ''}`;
}
function addShopQuick(form) {
  const v = form.name.value.trim(); if (!v) return;
  // "Milk 2" or "2 x Milk" sets a quantity
  const m = v.match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(.+)$/i) || v.match(/^(.+?)\s+[x×]?(\d+(?:[.,]\d+)?)$/i);
  const [name, qty] = m ? (/^\d/.test(m[1]) ? [m[2], parseAmount(m[1])] : [m[1], parseAmount(m[2])]) : [v, 1];
  D.shopping.push({id: uid(), name: name.trim(), qty: qty || 1, done: false});
  form.name.value = ''; commit();
  setTimeout(() => $('#main .inline-add input')?.focus(), 0);
}
function toggleShop(id) { const i = D.shopping.find(x => x.id === id); i.done = !i.done; commit(); }
function clearShopping() { D.shopping = D.shopping.filter(i => !i.done); commit(); }
function logShopping() {
  const done = D.shopping.filter(i => i.done), est = sum(done, i => (+i.price || 0) * (+i.qty || 1));
  quickAdd({type: 'expense', cat: 'groceries', amount: est || '', note: t('shop.noteText', {n: done.length})});
  D.shopping = D.shopping.filter(i => !i.done); saveData();
}
function editShop(id) {
  const i = D.shopping.find(x => x.id === id);
  const el = openSheet(i.name, `<form>
    ${field(t('common.name'), textInput('name', i.name, 'required'))}
    <div class="grid2">${field(t('shop.qty'), `<input name="qty" inputmode="decimal" value="${esc(num(i.qty || 1, 2))}">`)}${field(t('shop.price'), amountInput('price', i.price ?? ''), t('common.optional'))}</div>
    <div class="btn-row"><button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button><button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  el.querySelector('[data-del]').onclick = () => { D.shopping = D.shopping.filter(x => x.id !== id); el.close(); commit(); };
  bindForm(el, f => { if (!f.name.trim()) return false; Object.assign(i, {name: f.name.trim(), qty: parseAmount(f.qty) || 1, price: r2(parseAmount(f.price)) || 0}); commit(); });
}
