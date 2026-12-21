'use strict';
// Settings screen and the forms it shares with first-launch setup.

const MODULES = [['money', 'wallet'], ['calendar', 'calendar'], ['tasks', 'tasks'], ['habits', 'flame'], ['shopping', 'cart'], ['people', 'people'], ['goals', 'target'], ['wishlist', 'gift'], ['fitness', 'dumbbell']];
const SCHEDULES = ['monthly', 'semimonthly', 'biweekly', 'weekly', 'irregular'];
const SPLIT_PRESETS = [[50, 30, 20], [60, 20, 20], [70, 20, 10], [80, 10, 10]];
const TEXT_SIZES = [[0.9, 'small'], [1, 'default'], [1.15, 'large'], [1.3, 'xlarge']];
const ACCENTS = ['#8c6820', '#4f6bed', '#2ba37a', '#c2558f', '#e0913a', '#7a5cd6', '#2a9bbf', '#d24f4f', '#5f6b7a'];

// Picks black or white text for the best contrast on a colour.
function textOn(hex) {
  const lin = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16)));
  const L = .2126 * r + .7152 * g + .0722 * b;
  return (L + .05) / .05 > 1.05 / (L + .05) ? '#17140f' : '#fff';
}

// Applies language, currency and appearance from the saved settings.
function applySettings() {
  setLanguage(D.settings.language || guessLanguage());
  setCurrency(D.settings.currency || guessCurrency());
  const theme = PREFS.theme || 'system';
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--scale', PREFS.textSize || 1);
  let accent = (isPro() && PREFS.accent) || ACCENTS[0];
  if (dark && accent === ACCENTS[0]) accent = '#c9a24a'; // brand gold, brighter for dark backgrounds
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--on-accent', textOn(accent));
  $('meta[name=theme-color]').content = dark ? '#121418' : '#f6f7f9';
  HIDE_AMOUNTS = !!PREFS.hideAmounts;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applySettings(); render(); });

// ---- pay schedule form (settings + onboarding)
function payFields(p = D.settings.pay) {
  return `${field(t('pay.schedule'), selectInput('schedule', SCHEDULES.map(s => [s, t('pay.s.' + s)]), p.schedule))}
    <div data-show="monthly">${field(t('pay.day'), `<input type="number" name="day" min="1" max="31" value="${p.day}">`)}${toggle('lastWorkday', p.lastWorkday, t('pay.lastWorkday'))}</div>
    <div data-show="semimonthly" class="grid2">${field(t('pay.firstDay'), `<input type="number" name="dayA" min="1" max="31" value="${Math.min(p.day, p.day2)}">`)}${field(t('pay.secondDay'), `<input type="number" name="day2" min="1" max="31" value="${Math.max(p.day, p.day2)}">`)}</div>
    <div data-show="weekly">${field(t('pay.weekday'), selectInput('weekday', weekdayNames('long').map((w, i) => [i, w]), p.weekday))}</div>
    <div data-show="biweekly">${field(t('pay.anchor'), `<input type="date" name="anchor" value="${p.anchor}">`, t('pay.anchorHint'))}</div>
    <div data-hide="irregular">${field(t('pay.amount'), amountInput('amount', p.amount || ''), t('pay.amountHint'))}</div>
    <p class="muted small" data-show="irregular">${esc(t('pay.irregularHint'))}</p>`;
}
function wirePayFields(root) {
  const sync = () => { const s = root.querySelector('[name=schedule]').value; root.querySelectorAll('[data-show]').forEach(e => e.hidden = e.dataset.show !== s); root.querySelectorAll('[data-hide]').forEach(e => e.hidden = e.dataset.hide === s); };
  root.querySelector('[name=schedule]').addEventListener('change', sync); sync();
}
function readPay(f) {
  const p = D.settings.pay;
  p.schedule = f.schedule;
  if (f.schedule === 'monthly') { p.day = clamp(+f.day || 1, 1, 31); p.lastWorkday = !!f.lastWorkday; }
  if (f.schedule === 'semimonthly') { p.day = clamp(+f.dayA || 1, 1, 31); p.day2 = clamp(+f.day2 || 15, 1, 31); }
  if (f.schedule === 'weekly') p.weekday = +f.weekday;
  if (f.schedule === 'biweekly') p.anchor = f.anchor || today();
  p.amount = f.schedule === 'irregular' ? 0 : r2(parseAmount(f.amount)) || 0;
}
const paySummary = () => { const p = D.settings.pay; return t('pay.s.' + p.schedule) + (p.amount ? ' · ' + money(p.amount) : ''); };

// ---- budget split form
function splitFields(sp = D.settings.split) {
  const isPreset = SPLIT_PRESETS.some(([a, b, c]) => a === sp.needs && b === sp.wants && c === sp.savings);
  return `<div class="presets">${SPLIT_PRESETS.map(([a, b, c]) => `<label class="chip"><input type="radio" name="preset" value="${a}-${b}-${c}"${a === sp.needs && b === sp.wants && c === sp.savings ? ' checked' : ''}><span>${a} / ${b} / ${c}</span></label>`).join('')}<label class="chip"><input type="radio" name="preset" value="custom"${isPreset ? '' : ' checked'}><span>${esc(t('split.custom'))}</span></label></div>
    <div class="grid3">${['needs', 'wants', 'savings'].map(k => field(t('bucket.' + k) + ' %', `<input type="number" name="${k}" min="0" max="100" value="${sp[k]}">`)).join('')}</div>
    <p class="muted small split-total"></p><p class="muted small">${esc(t('split.explain'))}</p>`;
}
function wireSplitFields(root) {
  const f = n => root.querySelector(`[name=${n}]`);
  const total = () => { const s = +f('needs').value + +f('wants').value + +f('savings').value; const el = root.querySelector('.split-total'); el.textContent = t('split.total', {n: s}); el.classList.toggle('neg', s !== 100); return s; };
  root.querySelectorAll('[name=preset]').forEach(r => r.onchange = () => { if (r.value !== 'custom') { const [a, b, c] = r.value.split('-'); f('needs').value = a; f('wants').value = b; f('savings').value = c; total(); } });
  ['needs', 'wants', 'savings'].forEach(n => f(n).addEventListener('input', () => { root.querySelector('[name=preset][value=custom]').checked = true; total(); }));
  total();
  return total;
}
function readSplit(f) { D.settings.split = {needs: +f.needs || 0, wants: +f.wants || 0, savings: +f.savings || 0}; }

// ---------------------------------------------------------------- settings screen
function openSettings(sheet) { UI.view = 'settings'; render(); if (sheet === 'pay') editPay(); }

function viewSettings() {
  const s = D.settings, row = (label, value, action, extra = '') => `<button class="set-row" onclick="${action}"><span class="grow"><span class="label">${esc(label)}</span>${value ? `<small class="muted">${esc(value)}</small>` : ''}</span>${extra}${icon('chevron', 18)}</button>`;
  const lockAfter = PREFS.lock ? +PREFS.lock.after : 1;
  return `<h3 class="group">${esc(t('set.general'))}</h3><div class="card set">
      ${row(t('set.language'), (LANGUAGES.find(l => l[0] === LANG) || [])[1], 'pickLanguage()')}
      ${row(t('set.currency'), `${CURRENCY} · ${currencyName(CURRENCY)}`, 'pickCurrency()')}</div>
    <h3 class="group">${esc(t('set.budget'))}</h3><div class="card set">
      ${row(t('pay.title'), paySummary(), 'editPay()')}
      ${row(t('split.title'), `${s.split.needs} / ${s.split.wants} / ${s.split.savings}`, 'editSplit()')}
      ${row(t('cats.title'), t('cats.count', {n: s.categories.length}), 'editCategories()')}
      ${row(t('limits.title'), t('limits.sub'), "requirePro('limits')&&editLimits()", proBadge())}</div>
    <h3 class="group">${esc(t('set.sections'))}</h3><div class="card set">${MODULES.map(([k, ic]) => `<label class="toggle-row">${icon(ic)}<span class="grow"><span class="label">${esc(t('mod.' + k))}</span><small class="muted">${esc(t('mod.' + k + '.d'))}</small></span>${k === 'fitness' ? proBadge() : ''}<input type="checkbox" class="switch" ${on(k) ? 'checked' : ''} onchange="setModule('${k}',this.checked)"></label>`).join('')}</div>
    <h3 class="group">${esc(t('set.appearance'))}</h3><div class="card set">
      ${field(t('set.theme'), segmented('theme', [['system', t('theme.system')], ['light', t('theme.light')], ['dark', t('theme.dark')]], PREFS.theme || 'system').replace(/<input /g, '<input onchange="setPref(\'theme\',this.value)" '))}
      ${field(t('set.textSize'), segmented('textSize', TEXT_SIZES.map(([v, k]) => [v, t('size.' + k)]), PREFS.textSize || 1).replace(/<input /g, '<input onchange="setPref(\'textSize\',+this.value)" '))}
      <div class="field"><span class="label">${esc(t('set.accent'))} ${proBadge()}</span><div class="swatches">${ACCENTS.map(c => `<button class="swatch${((isPro() && PREFS.accent) || ACCENTS[0]) === c ? ' on' : ''}" style="background:${c}" onclick="requirePro('accent')&&setPref('accent','${c}')" aria-label="${c}"></button>`).join('')}</div></div></div>
    <h3 class="group">${esc(t('set.privacy'))}</h3><div class="card set">
      <label class="toggle-row"><span class="grow"><span class="label">${esc(t('lock.title'))}</span><small class="muted">${esc(t('lock.sub'))}</small></span><input type="checkbox" class="switch" ${PREFS.lock ? 'checked' : ''} onchange="this.checked?setupPin():removePin()"></label>
      ${PREFS.lock && BIO_OK ? `<label class="toggle-row">${icon('fingerprint')}<span class="grow"><span class="label">${esc(t('bio.title'))}</span><small class="muted">${esc(t('bio.sub'))}</small></span><input type="checkbox" class="switch" ${PREFS.lock.cred ? 'checked' : ''} onchange="enableBio(this)"></label>` : ''}
      ${PREFS.lock ? field(t('lock.after'), selectInput('after', [[0, t('lock.immediately')], [1, t('lock.min', {n: 1})], [5, t('lock.min', {n: 5})], [15, t('lock.min', {n: 15})]], lockAfter).replace('<select', '<select onchange="PREFS.lock.after=+this.value;savePrefs()"')) : ''}
      <label class="toggle-row"><span class="grow"><span class="label">${esc(t('set.hideAmounts'))}</span><small class="muted">${esc(t('set.hideAmountsSub'))}</small></span><input type="checkbox" class="switch" ${PREFS.hideAmounts ? 'checked' : ''} onchange="setPref('hideAmounts',this.checked)"></label></div>
    <h3 class="group">${esc(t('set.reminders'))}</h3><div class="card set">
      <label class="toggle-row"><span class="grow"><span class="label">${esc(t('rem.notify'))}</span><small class="muted">${esc(t('rem.notifySub'))}</small></span><input type="checkbox" class="switch" ${PREFS.notify ? 'checked' : ''} onchange="setNotify(this)"></label>
      ${field(t('rem.daysAhead'), selectInput('remindDays', [1, 3, 7, 14].map(n => [n, t('rem.days', {n})]), s.remindDays).replace('<select', '<select onchange="D.settings.remindDays=+this.value;commit()"'))}</div>
    <h3 class="group">${esc(t('set.data'))}</h3><div class="card set">
      ${row(t('backup.now'), s.backupAt ? t('backup.last', {date: fmtDateFull(s.backupAt)}) : t('backup.never'), 'backupNow()')}
      ${row(t('backup.restore'), t('backup.restoreSub'), 'restoreBackup()')}
      ${row(t('backup.csv'), t('backup.csvSub'), 'exportTransactionsCSV()', proBadge())}
      ${row(t('set.erase'), '', 'eraseAll()')}</div>
    <h3 class="group">Ravenkeep Pro</h3><div class="card set">
      ${row(isPro() ? t('pro.active') : t('pro.title'), t('pro.short'), 'showProSheet()')}</div>
    <h3 class="group">${esc(t('set.about'))}</h3><div class="card set">
      ${row(t('set.setupAgain'), '', 'startOnboarding(true)')}
      <div class="set-row static"><span class="grow"><span class="label">${esc(t('set.version'))}</span><small class="muted">${APP_VERSION}</small></span></div>
      <p class="muted small pad">${esc(t('set.privacyNote'))}</p></div>`;
}

function setPref(k, v) { PREFS[k] = v; savePrefs(); applySettings(); render(); }
function setModule(k, v) {
  if (k === 'fitness' && v && !isPro()) { requirePro('fitness'); render(); return; }
  D.settings.modules[k] = v; commit();
}
async function setNotify(box) {
  if (!box.checked) { PREFS.notify = false; savePrefs(); return; }
  if (!('Notification' in window)) { box.checked = false; return toast(t('rem.unsupported')); }
  const r = await Notification.requestPermission();
  PREFS.notify = r === 'granted'; savePrefs(); box.checked = PREFS.notify;
  if (!PREFS.notify) toast(t('rem.denied'));
}

function pickLanguage() {
  const el = openSheet(t('set.language'), `<div class="menu">${LANGUAGES.map(([c, n]) => `<button class="menu-item${c === LANG ? ' on' : ''}" data-c="${c}">${esc(n)}${c === LANG ? icon('check', 18) : ''}</button>`).join('')}</div>`);
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { D.settings.language = b.dataset.c; applySettings(); el.close(); commit(); });
}
function pickCurrency() {
  const el = openSheet(t('set.currency'), `<div class="menu">${CURRENCIES.map(c => `<button class="menu-item${c === CURRENCY ? ' on' : ''}" data-c="${c}"><b class="cur">${esc(currencySymbol(c))}</b>${esc(c)} · ${esc(currencyName(c))}${c === CURRENCY ? icon('check', 18) : ''}</button>`).join('')}</div><p class="muted small">${esc(t('set.currencyNote'))}</p>`);
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { D.settings.currency = b.dataset.c; applySettings(); el.close(); commit(); });
}
function editPay() {
  const el = openSheet(t('pay.title'), `<form>${payFields()}<button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  wirePayFields(el);
  bindForm(el, f => { readPay(f); commit(); toast(t('common.saved')); });
}
function editSplit() {
  const el = openSheet(t('split.title'), `<form>${splitFields()}<button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  const total = wireSplitFields(el);
  bindForm(el, f => { if (total() !== 100) return false; readSplit(f); commit(); toast(t('common.saved')); });
}
function editCategories() {
  const cats = D.settings.categories;
  const el = openSheet(t('cats.title'), `<ul class="list">${cats.map((c, i) => `<li class="item"><span class="avatar">${catIcon(c)}</span><span class="grow">${esc(catName(c))}<small class="muted">${esc(t('bucket.' + c.bucket))}</small></span><button class="icon-btn" data-edit="${i}" aria-label="${esc(t('common.edit'))}">${icon('edit', 18)}</button></li>`).join('')}</ul>
    <button class="btn block" data-add>${icon('plus', 18)} ${esc(t('cats.add'))}</button>`);
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editCategory(+b.dataset.edit));
  el.querySelector('[data-add]').onclick = () => editCategory(-1);
}
function editCategory(i) {
  const c = i >= 0 ? D.settings.categories[i] : {bucket: 'wants', icon: '🏷️'};
  const used = i >= 0 && D.tx.some(x => x.cat === c.id);
  const el = openSheet(i >= 0 ? catName(c) : t('cats.add'), `<form>
    <div class="grid-icon">${field(t('cats.icon'), textInput('icon', c.icon || '', 'maxlength="4" class="emoji"'))}${field(t('common.name'), textInput('name', catName(c), 'required'))}</div>
    ${field(t('cats.bucket'), segmented('bucket', ['needs', 'wants', 'savings'].map(k => [k, t('bucket.' + k)]), c.bucket))}
    <div class="btn-row">${i >= 0 ? `<button type="button" class="btn danger" data-del>${esc(t('common.delete'))}</button>` : ''}<button class="btn primary grow">${esc(t('common.save'))}</button></div></form>`);
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    if (used) return toast(t('cats.inUse'));
    if (await confirmSheet(t('cats.deleteQ'))) { D.settings.categories.splice(i, 1); closeAllSheets(); commit(); editCategories(); }
  };
  bindForm(el, f => {
    if (!f.name.trim()) return false;
    const rec = {icon: f.icon.trim() || '🏷️', bucket: f.bucket};
    if (f.name.trim() !== catName(c)) rec.name = f.name.trim();
    if (i >= 0) Object.assign(c, rec); else D.settings.categories.push({id: uid(), name: f.name.trim(), ...rec});
    commit(); closeAllSheets(); editCategories();
  });
}
function editLimits() {
  const el = openSheet(t('limits.title'), `<p class="muted small">${esc(t('limits.explain'))}</p><form>${D.settings.categories.filter(c => c.bucket !== 'savings').map(c => field(`${catIcon(c)} ${catName(c)}`, amountInput('l_' + c.id, D.settings.limits[c.id] || ''))).join('')}<button class="btn primary block">${esc(t('common.save'))}</button></form>`);
  bindForm(el, f => { const l = {}; for (const k in f) { const v = r2(parseAmount(f[k])); if (v > 0) l[k.slice(2)] = v; } D.settings.limits = l; commit(); toast(t('common.saved')); });
  return true;
}
async function eraseAll() {
  if (!await confirmSheet(t('set.eraseQ'), {ok: t('set.erase')})) return;
  await kv.del('data'); await kv.del('prefs'); location.reload();
}
