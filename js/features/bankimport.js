'use strict';
// Bank statement import (Pro): reads the CSV most banks export, lets you check the columns,
// skips entries you already have and remembers your categories for next time.

const BANK_COLS = {
  date: ['date', 'booking date', 'transaction date', 'posted date', 'value date', 'datum', 'buchungstag', 'дата', 'fecha', 'data', 'date opération', 'started date', 'completed date'],
  amount: ['amount', 'betrag', 'сума', 'importe', 'montant', 'importo', 'valor', 'sum', 'сумма', 'transaction amount'],
  debit: ['debit', 'withdrawal', 'withdrawals', 'paid out', 'money out', 'soll', 'дебит', 'cargo', 'débit', 'uscite'],
  credit: ['credit', 'deposit', 'deposits', 'paid in', 'money in', 'haben', 'кредит', 'abono', 'crédit', 'entrate'],
  note: ['description', 'details', 'memo', 'payee', 'narrative', 'merchant', 'name', 'reference', 'verwendungszweck', 'beschreibung', 'основание', 'описание', 'concepto', 'libellé', 'descrizione', 'descrição', 'counterparty'],
};
const findCol = (head, keys) => { for (const k of keys) { const i = head.findIndex(h => h === k); if (i > -1) return i; } for (const k of keys) { const i = head.findIndex(h => h.includes(k)); if (i > -1) return i; } return -1; };

async function importBankCSV() {
  if (!requirePro('bankImport')) return;
  const file = await pickFile('.csv,text/csv,text/plain');
  if (!file) return;
  const rows = parseCSV(await file.text());
  // Some banks put a few info lines above the table: use the first row that looks like a header.
  const hi = Math.max(0, rows.findIndex(r => r.some(c => BANK_COLS.date.includes(c.trim().toLowerCase()))));
  const head = rows[hi].map(h => h.trim().toLowerCase()), body = rows.slice(hi + 1);
  if (!body.length) return toast(t('bank.nothing'));
  const guess = {date: findCol(head, BANK_COLS.date), amount: findCol(head, BANK_COLS.amount), debit: findCol(head, BANK_COLS.debit), credit: findCol(head, BANK_COLS.credit), note: findCol(head, BANK_COLS.note)};
  const sampleDates = body.slice(0, 40).map(r => r[guess.date] || '');
  const dayFirst = sampleDates.some(s => /^\s*(1[3-9]|2\d|3[01])[./-]/.test(s)) ? true : sampleDates.some(s => /^\s*\d{1,2}[./-](1[3-9]|2\d|3[01])/.test(s)) ? false : !/^en-US/.test(LOCALE);
  const colOpts = [['-1', '—'], ...rows[hi].map((h, i) => [i, h || `#${i + 1}`])];
  const el = openSheet(t('bank.title'), `<form>
    <p class="muted small">${esc(t('bank.intro', {n: body.length}))}</p>
    <div class="grid2">${field(t('money.date'), selectInput('date', colOpts, guess.date))}${field(t('money.note'), selectInput('note', colOpts, guess.note))}</div>
    <div class="grid3">${field(t('money.amount'), selectInput('amount', colOpts, guess.amount))}${field(t('bank.out'), selectInput('debit', colOpts, guess.debit))}${field(t('bank.in'), selectInput('credit', colOpts, guess.credit))}</div>
    ${field(t('bank.dateOrder'), segmented('dayFirst', [['1', t('bank.dayFirst')], ['0', t('bank.monthFirst')]], dayFirst ? '1' : '0'))}
    ${toggle('allOut', false, t('bank.allOut'), t('bank.allOutHint'))}
    ${useAccounts() ? field(t('acc.account'), selectInput('account', D.accounts.map(a => [a.id, a.name]), defaultAccount())) : ''}
    <div class="bank-preview"></div>
    <button class="btn primary block">${esc(t('bank.import'))}</button></form>`, {wide: true});
  const form = el.querySelector('form');
  const parse = () => {
    const f = formData(form), c = k => +f[k];
    const out = [];
    for (const r of body) {
      const date = c('date') > -1 ? parseAnyDate(r[c('date')], f.dayFirst === '1') : null;
      let v = NaN;
      if (c('amount') > -1 && (r[c('amount')] || '').trim()) v = Math.abs(parseAmount(r[c('amount')])) * (/^\s*-|\(.*\)|-\s*$/.test(r[c('amount')]) ? -1 : 1);
      else { const o = c('debit') > -1 ? Math.abs(parseAmount(r[c('debit')])) : NaN, i = c('credit') > -1 ? Math.abs(parseAmount(r[c('credit')])) : NaN; v = (i > 0 ? i : 0) - (o > 0 ? o : 0); if (!(o > 0) && !(i > 0)) v = NaN; }
      if (!date || isNaN(v) || v === 0) continue;
      if (f.allOut) v = -Math.abs(v);
      const note = c('note') > -1 ? (r[c('note')] || '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
      const type = v < 0 ? 'expense' : 'income', amount = r2(Math.abs(v));
      const dup = D.tx.some(x => x.date === date && x.amount === amount && x.type === type);
      out.push({date, type, amount, note, cat: guessCategory(note, type), dup});
    }
    return out;
  };
  const preview = () => {
    const list = parse(), fresh = list.filter(x => !x.dup);
    form.querySelector('.bank-preview').innerHTML = `<p class="small"><b>${esc(t('bank.found', {n: fresh.length}))}</b>${list.length - fresh.length ? ' · ' + esc(t('bank.dupes', {n: list.length - fresh.length})) : ''}</p>
      <ul class="list">${fresh.slice(0, 6).map(x => `<li class="item"><span class="grow"><b>${esc(x.note || '—')}</b><small class="muted">${esc(fmtDate(x.date))} · ${esc(x.type === 'income' ? incomeCatName(x.cat) : catName(catById(x.cat)))}</small></span><span class="amt ${x.type === 'income' ? 'pos' : ''}">${esc(money(x.type === 'income' ? x.amount : -x.amount))}</span></li>`).join('')}</ul>`;
  };
  form.onchange = preview; preview();
  bindForm(el, f => {
    const fresh = parse().filter(x => !x.dup);
    if (!fresh.length) { toast(t('bank.nothing')); return false; }
    for (const x of fresh) D.tx.push({id: uid(), type: x.type, amount: x.amount, cat: x.cat, note: x.note, date: x.date, imported: true, ...(f.account ? {account: f.account} : {})});
    commit(); UI.moneyTab = 'activity'; UI.txMonth = fresh[fresh.length - 1].date.slice(0, 7); render();
    toast(t('bank.done', {n: fresh.length}));
  });
}

// Category memory: the first two words of a note → the category you used last time.
const noteKey = note => (note || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
// Common merchants, used until you set your own category for them.
const KNOWN_MERCHANTS = [
  [/lidl|aldi|kaufland|billa|tesco|carrefour|walmart|costco|rewe|edeka|fantastico|mercadona|sainsbury|asda|kroger|whole ?foods|spar|auchan|lawson|7-eleven|family ?mart|coop/i, 'groceries'],
  [/netflix|spotify|disney|hbo|youtube|apple\.com|icloud|google ?(one|storage)|prime video|amazon prime|patreon|chatgpt|adobe/i, 'subscriptions'],
  [/uber|bolt|lyft|taxi|shell|omv|lukoil|petrol|fuel|bp |esso|parking|metro|transit|railway|bahn|sncf|trenitalia/i, 'transport'],
  [/mcdonald|kfc|burger|starbucks|costa|pizza|restaurant|cafe|coffee|glovo|wolt|deliveroo|doordash|uber ?eats|takeaway|foodpanda/i, 'eatingOut'],
  [/pharmacy|apteka|аптека|farmacia|pharmacie|apotheke|dentist|clinic|hospital/i, 'health'],
  [/rent|наем|miete|alquiler|loyer|affitto/i, 'housing'],
  [/electric|energo|water|gas |vodafone|a1 |vivacom|telenor|yettel|orange|t-mobile|verizon|at&t|internet|утилит/i, 'bills'],
  [/amazon|ebay|aliexpress|temu|zara|h&m|ikea|emag|shein|decathlon/i, 'shopping'],
  [/airbnb|booking\.com|ryanair|wizz|easyjet|lufthansa|hotel|expedia/i, 'travel'],
];
function guessCategory(note, type) {
  const r = D.settings.catRules[type + ':' + noteKey(note)];
  if (r && (type === 'income' ? INCOME_CATEGORIES.some(c => c[0] === r) : catById(r))) return r;
  if (type === 'income') return /salary|payroll|wage|заплата|gehalt|salario|salaire|stipendio|salário|給与|工资|급여/i.test(note) ? 'salary' : /refund|return|reembolso|erstattung|remboursement/i.test(note) ? 'refund' : 'otherIn';
  const k = KNOWN_MERCHANTS.find(([re]) => re.test(note || ''));
  return k && catById(k[1]) ? k[1] : 'other';
}
function rememberCategory(x) { const k = noteKey(x.note); if (k && x.type !== 'transfer') D.settings.catRules[x.type + ':' + k] = x.cat; }
