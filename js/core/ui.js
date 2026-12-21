'use strict';
// Shared UI building blocks: icons, sheets, toasts, form fields and small SVG charts.

const ICON_PATHS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  check: 'M4 12l5 5L20 6',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7c-1.5-3-5-3-5-1s5 1 5 1zM12 7c1.5-3 5-3 5-1s-5 1-5 1z',
  heart: 'M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6L6 18',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 3 7 3 7H3s3-1 3-7M10 20a2 2 0 0 0 4 0',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  fingerprint: 'M12 11v3a8 8 0 0 1-1.5 4.7M8.5 10.5A3.5 3.5 0 0 1 15.5 11v1.5M5.5 15c.6-1.2 1-2.6 1-4a5.5 5.5 0 0 1 9-4.2M18.2 9.5c.2.5.3 1 .3 1.5v1.5a12 12 0 0 1-.6 3.8M9 19.5c1.2-1.6 2-3.5 2-5.5M14.5 17.5c.3-.9.5-1.9.6-3',
  cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2M9 20h.01M17 20h.01',
  flame: 'M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 9-1-1-2-2-2-3-1 2-1 3-1 6 0 4 3 7 7 7z',
  bank: 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18',
  piggy: 'M19 10c0-3.3-3.1-6-7-6S5 6.7 5 10c0 1.9 1 3.6 2.6 4.7V18h3v-2h3v2h3v-3.3c.8-.5 1.4-1.1 1.9-1.7H21v-3zM2 9c0 1.5 1 2 3 2M15 9h.01',
};
const icon = (name, size = 22) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON_PATHS[name] || ''}"/></svg>`;

// ---- toast
function toast(msg, action) {
  $('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { el.remove(); action.run(); };
  document.body.appendChild(el);
  setTimeout(() => el.remove(), action ? 5000 : 2800);
}

// ---- bottom sheet (used for every form and picker)
let sheetStack = [];
function openSheet(title, body, {onClose, wide} = {}) {
  const el = document.createElement('div');
  el.className = 'sheet-wrap';
  el.innerHTML = `<div class="sheet-backdrop"></div><section class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="${esc(t('common.close'))}">${icon('close')}</button></header>
    <div class="sheet-body">${body}</div></section>`;
  document.body.appendChild(el);
  const close = () => { el.classList.add('closing'); setTimeout(() => el.remove(), 180); sheetStack = sheetStack.filter(s => s !== close); onClose && onClose(); };
  el.querySelector('.sheet-backdrop').onclick = close;
  el.querySelector('[data-close]').onclick = close;
  sheetStack.push(close);
  requestAnimationFrame(() => el.classList.add('open'));
  const f = el.querySelector('[autofocus]'); f && setTimeout(() => f.focus(), 250);
  el.close = close;
  return el;
}
const closeSheet = () => { const c = sheetStack[sheetStack.length - 1]; c && c(); };
const closeAllSheets = () => { while (sheetStack.length) sheetStack[sheetStack.length - 1](); };
window.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStack.length) closeSheet(); });

function confirmSheet(message, {ok = t('common.delete'), danger = true} = {}) {
  return new Promise(resolve => {
    let done = false;
    const el = openSheet(t('common.areYouSure'), `<p class="muted">${esc(message)}</p>
      <div class="btn-row"><button class="btn" data-no>${esc(t('common.cancel'))}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div>`,
      {onClose: () => !done && resolve(false)});
    el.querySelector('[data-no]').onclick = () => { done = true; el.close(); resolve(false); };
    el.querySelector('[data-yes]').onclick = () => { done = true; el.close(); resolve(true); };
  });
}

// ---- form helpers. Every field has a visible label.
// Groups of radios or toggles can't sit inside a <label>, so those get a <div>.
const field = (label, input, hint) => { const tag = /<label|type="radio"|type="checkbox"/.test(input) ? 'div' : 'label'; return `<${tag} class="field"><span class="label">${esc(label)}</span>${input}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</${tag}>`; };
const textInput = (name, value = '', attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
const amountInput = (name, value = '', attrs = '') => `<div class="amount-input"><span>${esc(currencySymbol(CURRENCY))}</span><input name="${name}" inputmode="decimal" autocomplete="off" value="${value === '' || value == null ? '' : esc(num(value, currencyDigits()).replace(/\s/g, ''))}" ${attrs}></div>`;
const selectInput = (name, options, value) => `<select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const segmented = (name, options, value) => `<div class="segmented" role="radiogroup">${options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${String(v) === String(value) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
const toggle = (name, on, label, hint) => `<label class="toggle-row"><span><span class="label">${esc(label)}</span>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</span><input type="checkbox" class="switch" name="${name}"${on ? ' checked' : ''}></label>`;
function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}
// Binds a <form> inside a sheet: submit runs the handler; returning false keeps the sheet open.
function bindForm(sheet, handler) {
  const form = sheet.querySelector('form');
  form.onsubmit = e => { e.preventDefault(); if (handler(formData(form), form) !== false) sheet.close(); };
  return form;
}

const empty = (text, cta) => `<div class="empty"><p>${esc(text)}</p>${cta || ''}</div>`;
const progressBar = (ratio, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(ratio, 0, 1) * 100}%"></i></div>`;

// ---- charts (plain SVG, scale with the card)
function barChart(items, {height = 150, fmt = v => money(v, {compact: true}), color = 'var(--accent)'} = {}) {
  const max = Math.max(1, ...items.map(i => Math.abs(i.value)));
  const w = 100 / Math.max(1, items.length);
  return `<div class="chart"><svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" style="height:${height}px">${items.map((it, i) => {
    const h = Math.abs(it.value) / max * (height - 22);
    return `<rect x="${i * w + w * 0.18}" y="${height - 18 - h}" width="${w * 0.64}" height="${Math.max(h, 0.5)}" rx="1.2" fill="${it.color || color}"><title>${esc(it.label)}: ${esc(fmt(it.value))}</title></rect>`;
  }).join('')}</svg><div class="chart-labels">${items.map(i => `<span>${esc(i.label)}</span>`).join('')}</div></div>`;
}

function lineChart(points, {height = 150, fmt = v => num(v, 1)} = {}) {
  if (points.length < 2) return `<p class="muted small">${esc(t('chart.needMore'))}</p>`;
  const ys = points.map(p => p.y), min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1;
  const x = i => 4 + i / (points.length - 1) * 92, y = v => height - 22 - (v - min) / span * (height - 40);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(p.y).toFixed(2)}`).join('');
  return `<div class="chart"><svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" style="height:${height}px"><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <div class="chart-labels spread"><span>${esc(points[0].label)}</span><span>${esc(fmt(min))} – ${esc(fmt(max))}</span><span>${esc(points[points.length - 1].label)}</span></div></div>`;
}

function donut(segments, center = '', sub = '') {
  const total = sum(segments, s => s.value) || 1, r = 40, c = 2 * Math.PI * r;
  let off = 0;
  const arcs = segments.filter(s => s.value > 0).map(s => { const len = s.value / total * c; const a = `<circle r="${r}" cx="50" cy="50" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}"/>`; off += len; return a; }).join('');
  return `<div class="donut"><svg viewBox="0 0 100 100"><circle r="${r}" cx="50" cy="50" fill="none" stroke="var(--line)" stroke-width="14"/><g transform="rotate(-90 50 50)">${arcs}</g></svg><div class="donut-c"><b>${esc(center)}</b><small>${esc(sub)}</small></div></div>`;
}
const CHART_COLORS = ['#4f6bed', '#2ba37a', '#e0913a', '#c2558f', '#7a5cd6', '#2a9bbf', '#d24f4f', '#8a9a3a', '#b07a4a', '#5f6b7a', '#9a5cb0', '#3a8a8a'];
