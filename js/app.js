'use strict';
// App shell: navigation, the Today screen, reminders and start-up.

const APP_VERSION = '0.2.0';
const UI = {view: 'today'};

const VIEWS = {
  today: {title: () => greeting(), render: viewToday, icon: 'home'},
  money: {title: () => t('mod.money'), render: viewMoney, icon: 'wallet', module: 'money'},
  calendar: {title: () => t('mod.calendar'), render: viewCalendar, icon: 'calendar', module: 'calendar'},
  tasks: {title: () => t('mod.tasks'), render: viewTasks, icon: 'tasks', module: 'tasks'},
  more: {title: () => t('nav.more'), render: viewMore, icon: 'more'},
  people: {title: () => t('mod.people'), render: viewPeople, module: 'people', parent: 'more'},
  goals: {title: () => t('mod.goals'), render: viewGoals, module: 'goals', parent: 'more'},
  habits: {title: () => t('mod.habits'), render: viewHabits, module: 'habits', parent: 'more'},
  shopping: {title: () => t('mod.shopping'), render: viewShopping, module: 'shopping', parent: 'more'},
  wishlist: {title: () => t('mod.wishlist'), render: viewWishlist, module: 'wishlist', parent: 'more'},
  fitness: {title: () => t('mod.fitness'), render: viewFitness, module: 'fitness', parent: 'more'},
  settings: {title: () => t('nav.settings'), render: viewSettings, parent: 'more'},
};
const NAV = ['today', 'money', 'calendar', 'tasks', 'more'];

function greeting() { const h = new Date().getHours(); return t(h < 12 ? 'today.morning' : h < 18 ? 'today.afternoon' : 'today.evening'); }

function render() {
  if (!D || LOCKED || OB) return;
  let v = VIEWS[UI.view] ? UI.view : 'today';
  if (VIEWS[v].module && !on(VIEWS[v].module)) v = 'today';
  UI.view = v;
  const view = VIEWS[v];
  const scroller = $('#main'), keep = scroller.dataset.view === v ? scroller.scrollTop : 0;
  $('#title').textContent = view.title();
  $('#back').hidden = !view.parent;
  $('#setBtn').hidden = v === 'settings';
  $('#hideBtn').innerHTML = icon(HIDE_AMOUNTS ? 'eyeOff' : 'eye');
  $('#hideBtn').setAttribute('aria-label', t(HIDE_AMOUNTS ? 'set.showAmounts' : 'set.hideAmounts'));
  $('#hideBtn').hidden = !on('money');
  scroller.innerHTML = `<div class="view view-${v}">${view.render()}</div>`;
  scroller.dataset.view = v; scroller.scrollTop = keep;
  $('#nav').innerHTML = NAV.filter(k => !VIEWS[k].module || on(VIEWS[k].module)).map(k => `<button class="${k === v || VIEWS[v].parent === k ? 'on' : ''}" onclick="go('${k}')" aria-label="${esc(navLabel(k))}">${icon(VIEWS[k].icon)}<span>${esc(navLabel(k))}</span></button>`).join('');
  $('#fab').hidden = !on('money');
  $('#fab').setAttribute('aria-label', t('money.addEntry'));
  document.title = 'Ravenkeep';
}
const navLabel = k => (k === 'today' ? t('nav.today') : VIEWS[k].title());
function go(v) { UI.view = v; $('#main').scrollTop = 0; render(); }
// Re-render while typing in a search box without losing the cursor.
function rerenderKeepFocus(input) { const pos = input.selectionStart; render(); const el = $('#main input[type=search]'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }

// ---------------------------------------------------------------- today
function viewToday() {
  const tdy = today(), days = D.settings.remindDays || 3, cards = [];
  if (backupDue()) cards.push(`<div class="card notice"><span class="grow">${esc(t('backup.reminder'))}</span><button class="btn small primary" onclick="backupNow()">${esc(t('backup.now'))}</button></div>`);
  if (on('money')) cards.push(safeCard() || '', budgetCard());
  if (on('habits')) cards.push(habitsTodayCard());
  // Coming up: bills, birthdays, tasks
  const upcoming = [];
  if (on('money')) for (const o of billsDue(tdy, addDays(tdy, days))) if (!o.paid) upcoming.push({date: o.date, icon: catIcon(catById(o.bill.cat)), text: o.bill.name, sub: money(o.bill.amount), action: `<button class="btn small" onclick="payBillById('${o.bill.id}','${o.date}')">${esc(t('bills.markPaid'))}</button>`});
  if (on('people')) for (const b of upcomingBirthdays(days)) upcoming.push({date: b.date, icon: '🎂', text: t('cal.birthday', {name: b.p.name}), sub: ageOn(b.p.birthday, b.date) ? t('people.turns', {n: ageOn(b.p.birthday, b.date)}) : '', click: `editPerson('${b.p.id}')`});
  if (on('tasks')) for (const x of openTasks().filter(x => x.due && x.due <= addDays(tdy, days))) upcoming.push({date: x.due, icon: '☑️', text: x.title, sub: x.due < tdy ? t('tasks.overdue') : '', click: `editTask('${x.id}')`, late: x.due < tdy});
  upcoming.sort((a, b) => (a.date < b.date ? -1 : 1));
  cards.push(`<div class="card"><div class="card-head"><h3>${esc(t('today.comingUp'))}</h3><span class="muted small">${esc(t('rem.days', {n: days}))}</span></div>
    ${upcoming.length ? `<ul class="list">${upcoming.map(u => `<li class="item" ${u.click ? `onclick="${u.click}"` : ''}><span class="avatar">${u.icon}</span><span class="grow"><b>${esc(u.text)}</b><small class="${u.late ? 'neg' : 'muted'}">${esc(relDays(u.date))}${u.sub ? ' · ' + esc(u.sub) : ''}</small></span>${u.action || ''}</li>`).join('')}</ul>` : empty(t('today.allClear'))}</div>`);
  if (on('tasks')) {
    const noDate = openTasks().filter(x => !x.due).slice(0, 5);
    if (noDate.length) cards.push(`<div class="card"><div class="card-head"><h3>${esc(t('mod.tasks'))}</h3><button class="link" onclick="go('tasks')">${esc(t('common.seeAll'))}</button></div><ul class="list">${noDate.map(taskRow).join('')}</ul></div>`);
  }
  if (on('goals') && D.goals.length) cards.push(`<div class="card"><div class="card-head"><h3>${esc(t('mod.goals'))}</h3><button class="link" onclick="go('goals')">${esc(t('common.seeAll'))}</button></div>${D.goals.slice(0, 3).map(g => { const v = goalValue(g), r = g.target ? (v - (+g.start || 0)) / ((+g.target) - (+g.start || 0) || 1) : 0; return `<div class="bucket" onclick="goalDetail('${g.id}')"><div class="row"><span class="grow">${esc(g.title)}</span><span class="muted small">${esc(num(v))} / ${esc(num(g.target))} ${esc(g.unit || '')}</span></div>${progressBar(r, r >= 1 ? 'done' : '')}</div>`; }).join('')}</div>`);
  return `<p class="date-line">${esc(fmtDateFull(tdy))}</p>${cards.join('')}`;
}

function viewMore() {
  const items = [['habits', 'flame'], ['shopping', 'cart'], ['people', 'people'], ['goals', 'target'], ['wishlist', 'gift'], ['fitness', 'dumbbell']].filter(([k]) => on(k));
  return `<div class="card set">${items.map(([k, ic]) => `<button class="set-row" onclick="go('${k}')">${icon(ic)}<span class="grow"><span class="label">${esc(t('mod.' + k))}</span><small class="muted">${esc(t('mod.' + k + '.d'))}</small></span>${k === 'fitness' ? proBadge() : ''}${icon('chevron', 18)}</button>`).join('')}
    <button class="set-row" onclick="go('settings')">${icon('settings')}<span class="grow"><span class="label">${esc(t('nav.settings'))}</span></span>${icon('chevron', 18)}</button></div>
    ${isPro() ? '' : `<div class="card promo" onclick="showProSheet()"><span>${icon('star')}</span><div class="grow"><b>Ravenkeep Pro</b><small>${esc(t('pro.short'))}</small></div>${icon('chevron', 18)}</div>`}`;
}

// ---------------------------------------------------------------- reminders
// Shows a notification once a day for what is due soon, while the app is opened.
// Background notifications need the installed Android app (planned with the Play Store build).
async function checkReminders() {
  if (!PREFS.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const tdy = today();
  if (PREFS.notifiedOn === tdy) return;
  const days = D.settings.remindDays || 3, lines = [];
  if (on('money')) for (const o of billsDue(tdy, addDays(tdy, days))) if (!o.paid) lines.push(`${o.bill.name} · ${money(o.bill.amount)} · ${relDays(o.date)}`);
  if (on('people')) for (const b of upcomingBirthdays(days)) lines.push(`🎂 ${b.p.name} · ${relDays(b.date)}`);
  if (on('tasks')) for (const x of openTasks().filter(x => x.due && x.due <= tdy)) lines.push(`☑️ ${x.title}`);
  if (!lines.length) return;
  PREFS.notifiedOn = tdy; savePrefs();
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = {body: lines.slice(0, 6).join('\n'), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'daily'};
  reg ? reg.showNotification(t('today.comingUp'), opts) : new Notification(t('today.comingUp'), opts);
}

// ---------------------------------------------------------------- start
async function start() {
  await loadAll();
  applySettings();
  postRecurring();
  document.body.innerHTML = `<header class="topbar"><button id="back" class="icon-btn" hidden aria-label="${esc(t('common.back'))}">${icon('back')}</button><h1 id="title"></h1><button id="hideBtn" class="icon-btn"></button><button id="setBtn" class="icon-btn" aria-label="${esc(t('nav.settings'))}">${icon('settings')}</button></header>
    <main id="main"></main><button id="fab" class="fab">${icon('plus', 28)}</button><nav id="nav" class="bottom-nav"></nav>`;
  $('#back').onclick = () => go(VIEWS[UI.view].parent || 'today');
  $('#setBtn').onclick = () => go('settings');
  $('#hideBtn').onclick = () => setPref('hideAmounts', !PREFS.hideAmounts);
  $('#fab').onclick = () => quickAdd();
  if (PREFS.lock) showLock();
  if (!D.settings.onboarded) startOnboarding();
  render();
  // Android home-screen shortcut: ?action=add opens quick add straight away
  const action = new URLSearchParams(location.search).get('action');
  const whenUnlocked = fn => { const run = () => (LOCKED ? setTimeout(run, 400) : fn()); run(); };
  if (D.settings.onboarded) {
    if (action === 'add') whenUnlocked(() => quickAdd());
    if (action === 'task' && on('tasks')) whenUnlocked(() => editTask());
    if (action === 'shopping' && on('shopping')) go('shopping');
    if (action === 'habits' && on('habits')) go('habits');
  }
  if (action) history.replaceState(null, '', location.pathname);
  checkReminders();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').then(watchUpdates).catch(() => {});
}
function watchUpdates(reg) {
  const offer = w => toast(t('app.updateReady'), {label: t('app.update'), run: () => { w.postMessage('skipWaiting'); }});
  if (reg.waiting) offer(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
// The date changes while the app stays open: refresh once a minute.
setInterval(() => { if (UI.lastDay !== today()) { UI.lastDay = today(); postRecurring(); render(); } }, 60e3);
UI.lastDay = today();

start();
