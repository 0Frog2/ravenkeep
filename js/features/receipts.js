'use strict';
// Receipt photos (Pro). Photos are shrunk and stored on the phone next to the entry, under "rcpt:<entry id>".

const RECEIPT_MAX = 1280;
async function imageToDataURL(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, RECEIPT_MAX / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}
const getReceipt = id => kv.get('rcpt:' + id);
const setReceipt = (id, data) => (data ? kv.set('rcpt:' + id, data) : kv.del('rcpt:' + id));

function receiptField(x) {
  return `<div class="field receipt"><span class="label">${esc(t('rcpt.title'))} ${proBadge()}</span>
    <div class="receipt-row"><img alt="" hidden><button type="button" class="btn small" data-rcpt>${icon('upload', 16)} ${esc(t(x.receipt ? 'rcpt.change' : 'rcpt.add'))}</button>${x.receipt ? `<button type="button" class="btn small danger" data-rcpt-del>${esc(t('common.delete'))}</button>` : ''}</div></div>`;
}
// Wires the receipt buttons inside the quick-add sheet. Returns a function that saves the pending change.
function wireReceipt(root, x) {
  let pending; // undefined = no change, null = delete, string = new photo
  const img = root.querySelector('.receipt img');
  if (x.receipt && x.id) getReceipt(x.id).then(d => { if (d) { img.src = d; img.hidden = false; } });
  img.onclick = () => img.src && openSheet(t('rcpt.title'), `<img class="receipt-full" src="${img.src}" alt="">`, {wide: true});
  root.querySelector('[data-rcpt]').onclick = async () => {
    if (!requirePro('receipts')) return;
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
    i.onchange = async () => { if (!i.files[0]) return; pending = await imageToDataURL(i.files[0]); img.src = pending; img.hidden = false; };
    i.click();
  };
  const del = root.querySelector('[data-rcpt-del]');
  if (del) del.onclick = () => { pending = null; img.hidden = true; del.remove(); };
  return async rec => {
    if (pending === undefined) return;
    await setReceipt(rec.id, pending);
    rec.receipt = !!pending;
    saveData();
  };
}

// For backups: every photo, keyed by entry id.
async function allReceipts() {
  const out = {};
  for (const x of D.tx.filter(y => y.receipt)) { const d = await getReceipt(x.id); if (d) out[x.id] = d; }
  return out;
}
