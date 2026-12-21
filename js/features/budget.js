'use strict';
// Budget engine: pay periods, the needs / wants / savings split, safe-to-spend and bills.

const catById = id => D.settings.categories.find(c => c.id === id);
const catName = c => (c ? c.name || t('cat.' + c.id) : t('cat.other'));
const catIcon = c => (c && c.icon) || '📦';
const bucketOf = tx => (catById(tx.cat) || {}).bucket || 'wants';
const incomeCatName = id => (INCOME_CATEGORIES.some(c => c[0] === id) ? t('inc.' + id) : id);
const incomeCatIcon = id => (INCOME_CATEGORIES.find(c => c[0] === id) || [0, '💰'])[1];

// ---- pay schedule → paydays
function paydaysInMonth(y, m) {
  const p = D.settings.pay, clampDay = d => `${y}-${pad(m)}-${pad(Math.min(+d || 1, daysIn(y, m)))}`;
  if (p.schedule === 'monthly') return [p.lastWorkday ? lastWorkday(y, m) : clampDay(p.day)];
  if (p.schedule === 'semimonthly') return [clampDay(Math.min(p.day, p.day2)), clampDay(Math.max(p.day, p.day2))];
  return [];
}
function prevPayday(date) { // last payday on or before date
  const p = D.settings.pay;
  if (p.schedule === 'weekly') return addDays(date, -((dowIndex(date) - p.weekday + 7) % 7));
  if (p.schedule === 'biweekly') { const k = Math.floor(diffDays(p.anchor, date) / 14); return addDays(p.anchor, k * 14); }
  if (p.schedule === 'irregular') return monthStart(date);
  let y = +date.slice(0, 4), m = +date.slice(5, 7);
  for (let i = 0; i < 3; i++) {
    const days = paydaysInMonth(y, m).filter(d => d <= date);
    if (days.length) return days[days.length - 1];
    if (--m < 1) { m = 12; y--; }
  }
  return monthStart(date);
}
function nextPayday(date) { // first payday strictly after date
  const p = D.settings.pay;
  if (p.schedule === 'weekly') return addDays(prevPayday(date), 7);
  if (p.schedule === 'biweekly') return addDays(prevPayday(date), 14);
  if (p.schedule === 'irregular') return addDays(monthEnd(date), 1);
  let y = +date.slice(0, 4), m = +date.slice(5, 7);
  for (let i = 0; i < 3; i++) {
    const days = paydaysInMonth(y, m).filter(d => d > date);
    if (days.length) return days[0];
    if (++m > 12) { m = 1; y++; }
  }
  return addDays(monthEnd(date), 1);
}

// The budget period that contains a date, with its budget per bucket.
function periodAt(date = today()) {
  const start = prevPayday(date), end = addDays(nextPayday(date), -1);
  const income = D.tx.filter(x => x.type === 'income' && x.date >= start && x.date <= end);
  const logged = sum(income, x => x.amount);
  const p = D.settings.pay;
  const expected = p.schedule === 'irregular' ? 0 : +p.amount || 0;
  const salaryLogged = income.some(x => x.cat === 'salary');
  // Logged salary replaces the expected amount; other income is added on top.
  const total = salaryLogged || !expected ? logged : expected + logged;
  const sp = D.settings.split;
  return {
    start, end, total, estimated: !salaryLogged && expected > 0,
    budget: {needs: total * sp.needs / 100, wants: total * sp.wants / 100, savings: total * sp.savings / 100},
  };
}
const expensesIn = (from, to, bucket) => D.tx.filter(x => x.type === 'expense' && x.date >= from && x.date <= to && (!bucket || bucketOf(x) === bucket));

function periodStats(p = periodAt()) {
  const ex = expensesIn(p.start, p.end);
  const spent = {needs: 0, wants: 0, savings: 0};
  for (const x of ex) spent[bucketOf(x)] += x.amount;
  const upcoming = billsDue(maxDate(p.start, today()), p.end).filter(b => !b.paid);
  const committed = {needs: 0, wants: 0, savings: 0};
  for (const b of upcoming) committed[(catById(b.bill.cat) || {}).bucket || 'needs'] += b.bill.amount;
  const left = {};
  for (const k of ['needs', 'wants', 'savings']) left[k] = p.budget[k] - spent[k] - committed[k];
  return {spent, committed, left, upcoming, totalSpent: sum(ex, x => x.amount), expenses: ex};
}

// How much "wants" money can be spent today and this week without running out before payday.
function safeToSpend(p = periodAt()) {
  const tdy = today();
  if (p.total <= 0) return null;
  const wants = p.budget.wants - periodStats(p).committed.wants;
  const ws = maxDate(mondayOf(tdy), p.start), we = minDate(addDays(mondayOf(tdy), 6), p.end);
  const before = d => sum(expensesIn(p.start, addDays(d, -1), 'wants'), x => x.amount);
  const remWeek = wants - before(ws);
  const weekAllow = remWeek * (diffDays(ws, we) + 1) / (diffDays(ws, p.end) + 1);
  const spentWeekBefore = sum(expensesIn(ws, addDays(tdy, -1), 'wants'), x => x.amount);
  const spentToday = sum(expensesIn(tdy, tdy, 'wants'), x => x.amount);
  const daysLeftWeek = diffDays(tdy, we) + 1;
  const todayAllow = (weekAllow - spentWeekBefore) / daysLeftWeek;
  return {today: todayAllow - spentToday, todayAllow, week: weekAllow - spentWeekBefore - spentToday, weekAllow, daysLeft: diffDays(tdy, p.end) + 1};
}

// ---- bills & subscriptions
function billsDue(from, to) {
  const out = [];
  for (const b of D.bills) {
    if (b.active === false) continue;
    if (b.freq === 'weekly') {
      let d = addDays(from, (b.weekday - dowIndex(from) + 7) % 7);
      for (; d <= to; d = addDays(d, 7)) if (!b.start || d >= b.start) out.push(occ(b, d));
      continue;
    }
    let y = +from.slice(0, 4), m = +from.slice(5, 7);
    while (`${y}-${pad(m)}` <= to.slice(0, 7)) {
      if (b.freq !== 'yearly' || +b.month === m) {
        const d = `${y}-${pad(m)}-${pad(Math.min(+b.day || 1, daysIn(y, m)))}`;
        if (d >= from && d <= to && (!b.start || d >= b.start)) out.push(occ(b, d));
      }
      if (++m > 12) { m = 1; y++; }
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
const occ = (bill, date) => ({bill, date, paid: D.tx.some(x => x.billId === bill.id && x.billDate === date)});

function payBill(o) {
  D.tx.push({id: uid(), type: 'expense', amount: o.bill.amount, cat: o.bill.cat, note: o.bill.name, date: o.date <= today() ? o.date : today(), billId: o.bill.id, billDate: o.date});
  commit(); toast(t('bills.paidToast', {name: o.bill.name}));
}
const monthlyBillsTotal = () => sum(D.bills.filter(b => b.active !== false), b => (b.freq === 'yearly' ? b.amount / 12 : b.freq === 'weekly' ? b.amount * 52 / 12 : b.amount));

// ---- category limits (Pro)
function limitStatus(catId, extra = 0, p = periodAt()) {
  const lim = +D.settings.limits[catId] || 0;
  if (!lim) return null;
  const used = sum(expensesIn(p.start, p.end).filter(x => x.cat === catId), x => x.amount) + extra;
  return {lim, used, left: lim - used, ratio: used / lim};
}

// ---- savings goals
const savedIn = g => sum(g.moves || [], m => m.amount);
