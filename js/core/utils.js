'use strict';
// Small helpers shared by every module. No dependencies.

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const r2 = n => Math.round((+n || 0) * 100) / 100;
const sum = (list, f = x => x) => list.reduce((s, x) => s + (+f(x) || 0), 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Dates are stored as ISO strings "YYYY-MM-DD" so they sort and compare as text.
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => new URLSearchParams(location.search).get('date') || iso(new Date());
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = pd(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, daysIn(d.getFullYear(), d.getMonth() + 1))); return iso(d); };
const diffDays = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m is 1-12
const dowIndex = s => (pd(s).getDay() + 6) % 7; // Monday = 0
const mondayOf = s => addDays(s, -dowIndex(s));
const monthStart = s => s.slice(0, 8) + '01';
const monthEnd = s => s.slice(0, 8) + pad(daysIn(+s.slice(0, 4), +s.slice(5, 7)));
const maxDate = (a, b) => (a > b ? a : b);
const minDate = (a, b) => (a < b ? a : b);

function lastWorkday(y, m) {
  let d = daysIn(y, m);
  for (;;) { const w = new Date(y, m - 1, d).getDay(); if (w !== 0 && w !== 6) return `${y}-${pad(m)}-${pad(d)}`; d--; }
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function pickFile(accept) {
  return new Promise(resolve => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.onchange = () => resolve(i.files[0] || null);
    i.click();
  });
}

// CSV parser that handles quotes, commas/semicolons/tabs and Windows line endings.
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  // Pick the separator used most across the first lines (some files start with a title line).
  const head = text.split(/\r?\n/).slice(0, 12).join('\n');
  const delim = [',', ';', '\t'].map(d => [d, head.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}

const csvCell = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCSV = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n');

// Dates in the formats apps and banks export. dayFirst decides "03/04/2026" (true = 3 April).
const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseAnyDate(s, dayFirst = true) {
  s = String(s || '').trim();
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (m && EN_MONTHS.includes(m[2].toLowerCase())) return `${m[3]}-${pad(EN_MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`;
  m = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && EN_MONTHS.includes(m[1].toLowerCase())) return `${m[3]}-${pad(EN_MONTHS.indexOf(m[1].toLowerCase()) + 1)}-${pad(m[2])}`;
  m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) { let [d, mo] = dayFirst ? [+m[1], +m[2]] : [+m[2], +m[1]]; if (mo > 12) [d, mo] = [mo, d]; return `${m[3]}-${pad(mo)}-${pad(d)}`; }
  m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2})\b/);
  if (m) { let [d, mo] = dayFirst ? [+m[1], +m[2]] : [+m[2], +m[1]]; if (mo > 12) [d, mo] = [mo, d]; return `20${m[3]}-${pad(mo)}-${pad(d)}`; }
  return null;
}
