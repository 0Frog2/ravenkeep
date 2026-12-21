'use strict';
// Language and currency. They are separate settings: any language works with any currency.
// Translations live in js/lang/<code>.js and register themselves in LANGS.

const LANGS = {};
const LANGUAGES = [
  ['en', 'English', 'en-GB'],
  ['es', 'Español', 'es-ES'],
  ['pt', 'Português', 'pt-BR'],
  ['fr', 'Français', 'fr-FR'],
  ['de', 'Deutsch', 'de-DE'],
  ['it', 'Italiano', 'it-IT'],
  ['ru', 'Русский', 'ru-RU'],
  ['bg', 'Български', 'bg-BG'],
  ['ja', '日本語', 'ja-JP'],
  ['zh', '简体中文', 'zh-CN'],
  ['ko', '한국어', 'ko-KR'],
];
const CURRENCIES = ['USD', 'EUR', 'JPY', 'GBP', 'CHF', 'AUD', 'CAD'];

let LANG = 'en';
let CURRENCY = 'EUR';
let LOCALE = 'en-GB';

// English formatting follows the currency's country, so dollars show as "$" and not "US$".
const EN_LOCALES = {USD: 'en-US', CAD: 'en-CA', AUD: 'en-AU', GBP: 'en-GB', EUR: 'en-IE', JPY: 'en-US', CHF: 'en-CH'};
function updateLocale() {
  LOCALE = LANG === 'en' ? EN_LOCALES[CURRENCY] || 'en-GB' : (LANGUAGES.find(l => l[0] === LANG) || LANGUAGES[0])[2];
  fmtCache.clear();
}
function setLanguage(code) { LANG = LANGS[code] ? code : 'en'; document.documentElement.lang = LANG; updateLocale(); }
function setCurrency(code) { CURRENCY = CURRENCIES.includes(code) ? code : 'EUR'; updateLocale(); }

// Best guess on first launch, from the phone's language and region.
function guessLanguage() {
  for (const l of navigator.languages || [navigator.language || 'en']) { const c = l.slice(0, 2).toLowerCase(); if (LANGS[c]) return c; }
  return 'en';
}
function guessCurrency() {
  const l = (navigator.language || '').toUpperCase();
  const region = l.split('-')[1] || '';
  const map = {US: 'USD', JP: 'JPY', GB: 'GBP', UK: 'GBP', CH: 'CHF', AU: 'AUD', CA: 'CAD'};
  return map[region] || (/^(EN-US)$/.test(l) ? 'USD' : 'EUR');
}

// t('key', {n: 3}) → translated text with {n} filled in. Falls back to English, then to the key.
function t(key, vars) {
  let s = (LANGS[LANG] && LANGS[LANG][key]) ?? (LANGS.en && LANGS.en[key]) ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

const fmtCache = new Map();
function nf(opts) {
  const k = JSON.stringify(opts);
  if (!fmtCache.has(k)) fmtCache.set(k, new Intl.NumberFormat(LOCALE, opts));
  return fmtCache.get(k);
}
const currencyDigits = () => nf({style: 'currency', currency: CURRENCY}).resolvedOptions().maximumFractionDigits;

// Money: "€1,234.56" in English, "1.234,56 €" in German, "￥1,235" for yen.
function money(n, {compact = false, sign = false} = {}) {
  if (HIDE_AMOUNTS) return '•••';
  const v = +n || 0;
  const s = nf({style: 'currency', currency: CURRENCY, ...(compact && Math.abs(v) >= 1000 ? {maximumFractionDigits: 0, minimumFractionDigits: 0} : {})}).format(Math.abs(v));
  return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s;
}
const num = (n, dec = 2) => nf({maximumFractionDigits: dec}).format(+n || 0);
const pct = n => nf({style: 'percent', maximumFractionDigits: 0}).format(n);
// Parses what people type: "12,50", "1.234,5", "1,234.5", "12".
function parseAmount(s) {
  s = String(s ?? '').trim().replace(/[^\d.,-]/g, '');
  if (!s) return NaN;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc > -1) {
    // "1,234": thousands in English-style locales, a decimal comma elsewhere
    const localeDecimal = (nf({}).formatToParts(1.1).find(p => p.type === 'decimal') || {}).value;
    const thousands = (s.match(/,/g) || []).length > 1 || (localeDecimal === '.' && /,\d{3}$/.test(s));
    s = thousands ? s.replace(/,/g, '') : s.replace(',', '.');
  }
  return parseFloat(s);
}

const dtf = opts => { const k = 'd' + JSON.stringify(opts); if (!fmtCache.has(k)) fmtCache.set(k, new Intl.DateTimeFormat(LOCALE, opts)); return fmtCache.get(k); };
const fmtDate = s => dtf({day: 'numeric', month: 'short'}).format(pd(s));
const fmtDateLong = s => dtf({weekday: 'short', day: 'numeric', month: 'short'}).format(pd(s));
const fmtDateFull = s => dtf({day: 'numeric', month: 'long', year: 'numeric'}).format(pd(s));
const fmtMonth = s => dtf({month: 'long', year: 'numeric'}).format(pd(s.slice(0, 7) + '-01'));
const fmtMonthShort = s => dtf({month: 'short'}).format(pd(s.slice(0, 7) + '-01'));
const weekdayNames = (style = 'short') => [...Array(7)].map((_, i) => dtf({weekday: style}).format(new Date(2024, 0, 1 + i))); // 2024-01-01 is a Monday
const monthNames = () => [...Array(12)].map((_, i) => dtf({month: 'long'}).format(new Date(2024, i, 1)));
const currencyName = c => { try { return new Intl.DisplayNames([LOCALE], {type: 'currency'}).of(c); } catch { return c; } };
const currencySymbol = c => (new Intl.NumberFormat(LOCALE, {style: 'currency', currency: c}).formatToParts(0).find(p => p.type === 'currency') || {}).value || c;

function relDays(s) {
  const n = diffDays(today(), s);
  if (n === 0) return t('date.today');
  if (n === 1) return t('date.tomorrow');
  if (n === -1) return t('date.yesterday');
  return n > 0 ? t('date.inDays', {n}) : t('date.daysAgo', {n: -n});
}

let HIDE_AMOUNTS = false;
