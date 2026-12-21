'use strict';
// Everything is stored on the phone in IndexedDB. Nothing is sent anywhere.

const DATA_VERSION = 1;
const COLLECTIONS = ['tx', 'bills', 'savings', 'goals', 'tasks', 'people', 'wishlist', 'workouts', 'body', 'accounts', 'recurring', 'debts', 'shopping', 'habits'];

// Default categories. Built-in ones keep an id and get their name from the translation files;
// categories the user creates have a "name" instead.
const DEFAULT_CATEGORIES = [
  ['housing', 'needs', '🏠'], ['bills', 'needs', '💡'], ['groceries', 'needs', '🛒'], ['transport', 'needs', '🚌'],
  ['health', 'needs', '💊'], ['subscriptions', 'needs', '🔁'], ['eatingOut', 'wants', '🍽️'], ['fun', 'wants', '🎉'],
  ['shopping', 'wants', '🛍️'], ['gifts', 'wants', '🎁'], ['travel', 'wants', '✈️'], ['other', 'wants', '📦'],
  ['debt', 'needs', '💳'],
];
const INCOME_CATEGORIES = [['salary', '💼'], ['bonus', '⭐'], ['sideJob', '🧰'], ['refund', '↩️'], ['giftIn', '🎁'], ['otherIn', '💰']];

const kv = (() => {
  let db;
  const open = () => db || (db = new Promise((res, rej) => {
    const r = indexedDB.open('ravenkeep', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const s = d.transaction('kv', mode).objectStore('kv'); const q = fn(s); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
  return {
    get: k => tx('readonly', s => s.get(k)),
    set: (k, v) => tx('readwrite', s => s.put(v, k)),
    del: k => tx('readwrite', s => s.delete(k)),
  };
})();

function defaultData() {
  return {
    version: DATA_VERSION,
    settings: {
      onboarded: false,
      language: null,
      currency: null,
      pay: {schedule: 'monthly', day: 1, lastWorkday: false, day2: 15, weekday: 4, anchor: today(), amount: 0},
      split: {needs: 50, wants: 30, savings: 20},
      modules: {money: true, calendar: true, tasks: true, people: true, goals: true, habits: true, shopping: true, wishlist: true, fitness: false},
      categories: DEFAULT_CATEGORIES.map(([id, bucket, icon]) => ({id, bucket, icon})),
      limits: {},
      remindDays: 3,
      noSpendGoal: 0,
      catRules: {},
      backupAt: null,
    },
    tx: [], bills: [], savings: [], goals: [], tasks: [], people: [], wishlist: [], workouts: [], body: [],
    accounts: [], recurring: [], debts: [], shopping: [], habits: [],
  };
}

// Brings older saved data up to date so updates never lose anything. Add a step for every format change.
function migrate(d) {
  const def = defaultData();
  for (const k of COLLECTIONS) if (!Array.isArray(d[k])) d[k] = [];
  d.settings = {...def.settings, ...(d.settings || {})};
  d.settings.pay = {...def.settings.pay, ...d.settings.pay};
  d.settings.split = {...def.settings.split, ...d.settings.split};
  d.settings.modules = {...def.settings.modules, ...d.settings.modules};
  if (!Array.isArray(d.settings.categories) || !d.settings.categories.length) d.settings.categories = def.settings.categories;
  // v1.1: debt payments category
  if (!d.settings.categories.some(c => c.id === 'debt')) d.settings.categories.push({id: 'debt', bucket: 'needs', icon: '💳'});
  d.settings.catRules ||= {};
  d.version = DATA_VERSION;
  return d;
}

let D = null;       // app data — included in backups
let PREFS = {};     // this-device preferences (theme, lock, Pro) — not in backups

async function loadAll() {
  D = migrate((await kv.get('data')) || defaultData());
  PREFS = (await kv.get('prefs')) || {};
}
const saveData = debounce(() => kv.set('data', D), 150);
const savePrefs = () => kv.set('prefs', PREFS);
function commit() { saveData(); render(); }
