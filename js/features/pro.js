'use strict';
// Free vs Pro. One place decides what is Pro, so the split is easy to change.
// Billing is not connected yet: in test builds Pro can be switched on in Settings → Ravenkeep Pro.

const FREE_LIMITS = {savings: 1, goals: 2, habits: 3, debts: 1};
const PRO_FEATURES = ['reports', 'limits', 'accounts', 'bankImport', 'receipts', 'debtPlanner', 'fitness', 'unlimited', 'csvExport', 'wishlistPlan', 'accent'];

const isPro = () => !!PREFS.pro;

// Returns true when the feature can be used. Otherwise shows what Pro adds and returns false.
function requirePro(feature) {
  if (isPro()) return true;
  showProSheet(feature);
  return false;
}
function canAdd(kind) {
  if (isPro() || D[kind].length < FREE_LIMITS[kind]) return true;
  showProSheet('unlimited');
  return false;
}

function showProSheet(feature) {
  const list = PRO_FEATURES.map(f => `<li class="${f === feature ? 'hl' : ''}">${icon('star', 18)}<span><b>${esc(t('pro.f.' + f))}</b><small>${esc(t('pro.f.' + f + '.d'))}</small></span></li>`).join('');
  const el = openSheet(t('pro.title'), `<p class="muted">${esc(t('pro.pitch'))}</p><ul class="pro-list">${list}</ul>
    <p class="muted small">${esc(t('pro.testNote'))}</p>
    <button class="btn primary block" data-unlock>${esc(isPro() ? t('pro.active') : t('pro.unlockTest'))}</button>`);
  el.querySelector('[data-unlock]').onclick = () => { setPro(!isPro()); el.close(); };
}
function setPro(on) { PREFS.pro = on; savePrefs(); toast(on ? t('pro.on') : t('pro.off')); render(); }
const proBadge = () => (isPro() ? '' : `<span class="badge pro">${esc(t('pro.badge'))}</span>`);
