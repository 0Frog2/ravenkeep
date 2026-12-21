// Offline support: the app shell is cached, so Ravenkeep opens without internet.
const VERSION = 'rk-0.2.1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/core/utils.js', 'js/core/i18n.js', 'js/core/store.js', 'js/core/ui.js',
  'js/lang/en.js', 'js/lang/bg.js', 'js/lang/es.js', 'js/lang/pt.js', 'js/lang/fr.js', 'js/lang/de.js',
  'js/lang/it.js', 'js/lang/ru.js', 'js/lang/ja.js', 'js/lang/zh.js', 'js/lang/ko.js',
  'js/features/pro.js', 'js/features/budget.js', 'js/features/money.js', 'js/features/accounts.js',
  'js/features/recurring.js', 'js/features/debts.js', 'js/features/nospend.js', 'js/features/receipts.js',
  'js/features/bankimport.js', 'js/features/planner.js', 'js/features/habits.js', 'js/features/shopping.js',
  'js/features/calendar.js', 'js/features/fitness.js', 'js/features/lock.js', 'js/features/backup.js',
  'js/features/settings.js', 'js/features/onboarding.js', 'js/app.js',
  'icons/icon.svg', 'icons/favicon-32.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
