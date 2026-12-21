'use strict';
// First-launch setup: language → currency → pay → budget split → sections → done.

let OB = null;
function startOnboarding(again) { OB = {step: 0, again: !!again}; closeAllSheets(); renderOnboarding(); }

function renderOnboarding() {
  const steps = ['language', 'currency', 'pay', 'split', 'sections', 'done'];
  const step = steps[OB.step];
  let body = '';
  if (step === 'language') body = `<div class="ob-hero"><img src="icons/icon.svg" alt="" width="72" height="72"><h1>${esc(t('ob.welcome'))}</h1><p class="muted">${esc(t('ob.tagline'))}</p></div>
    ${field(t('set.language'), `<select name="language">${LANGUAGES.map(([c, n]) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`)}`;
  if (step === 'currency') body = `<h1>${esc(t('ob.currencyTitle'))}</h1><p class="muted">${esc(t('ob.currencyText'))}</p>
    <div class="menu">${CURRENCIES.map(c => `<label class="menu-item radio"><input type="radio" name="currency" value="${c}"${c === CURRENCY ? ' checked' : ''}><b class="cur">${esc(currencySymbol(c))}</b><span class="grow">${esc(c)} · ${esc(currencyName(c))}</span></label>`).join('')}</div>`;
  if (step === 'pay') body = `<h1>${esc(t('ob.payTitle'))}</h1><p class="muted">${esc(t('ob.payText'))}</p>${payFields()}`;
  if (step === 'split') body = `<h1>${esc(t('ob.splitTitle'))}</h1><p class="muted">${esc(t('ob.splitText'))}</p>${splitFields()}`;
  if (step === 'sections') body = `<h1>${esc(t('ob.sectionsTitle'))}</h1><p class="muted">${esc(t('ob.sectionsText'))}</p>
    <div class="card set">${MODULES.map(([k, ic]) => `<label class="toggle-row">${icon(ic)}<span class="grow"><span class="label">${esc(t('mod.' + k))}</span><small class="muted">${esc(t('mod.' + k + '.d'))}</small></span>${k === 'fitness' ? proBadge() : ''}<input type="checkbox" class="switch" name="m_${k}" ${on(k) && (k !== 'fitness' || isPro()) ? 'checked' : ''}${k === 'fitness' && !isPro() ? ' disabled' : ''}></label>`).join('')}</div>`;
  if (step === 'done') body = `<div class="ob-hero"><div class="ob-check">${icon('check', 40)}</div><h1>${esc(t('ob.doneTitle'))}</h1><p class="muted">${esc(t('ob.doneText'))}</p></div>
    <div class="card set"><button type="button" class="set-row" onclick="setupPin()">${icon('lock')}<span class="grow"><span class="label">${esc(t('lock.title'))}</span><small class="muted">${esc(t('ob.lockText'))}</small></span>${icon('chevron', 18)}</button></div>
    <p class="muted small">${esc(t('ob.privacy'))}</p>`;
  let el = $('#onboarding');
  if (!el) { el = document.createElement('div'); el.id = 'onboarding'; document.body.appendChild(el); }
  el.innerHTML = `<form class="ob" novalidate><div class="ob-progress">${steps.map((s, i) => `<i class="${i <= OB.step ? 'on' : ''}"></i>`).join('')}</div>
    <div class="ob-body">${body}</div>
    <div class="ob-nav">${OB.step > 0 ? `<button type="button" class="btn" data-back>${esc(t('common.back'))}</button>` : '<span></span>'}<button class="btn primary">${esc(step === 'done' ? t('ob.start') : t('common.continue'))}</button></div></form>`;
  const form = el.querySelector('form');
  if (step === 'pay') wirePayFields(form);
  let splitTotal;
  if (step === 'split') splitTotal = wireSplitFields(form);
  if (step === 'language') form.language.onchange = () => { D.settings.language = form.language.value; applySettings(); renderOnboarding(); };
  const back = form.querySelector('[data-back]');
  if (back) back.onclick = () => { OB.step--; renderOnboarding(); };
  form.onsubmit = e => {
    e.preventDefault();
    const f = formData(form);
    if (step === 'language') D.settings.language = f.language;
    if (step === 'currency') D.settings.currency = f.currency;
    if (step === 'pay') readPay(f);
    if (step === 'split') { if (splitTotal() !== 100) return; readSplit(f); }
    if (step === 'sections') for (const [k] of MODULES) D.settings.modules[k] = !!f['m_' + k];
    applySettings();
    if (step === 'done') { D.settings.onboarded = true; el.remove(); OB = null; commit(); return; }
    OB.step++; saveData(); renderOnboarding();
    el.scrollTop = 0;
  };
}
