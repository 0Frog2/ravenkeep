'use strict';
// Backup and restore to a file the user keeps (Google Drive, email, USB…), and CSV export.

function backupNow() {
  D.settings.backupAt = today();
  saveData();
  download(`ravenkeep-backup-${today()}.json`, JSON.stringify({app: 'ravenkeep', exported: new Date().toISOString(), data: D}, null, 1));
  toast(t('backup.saved'));
  render();
}

async function restoreBackup() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch { return toast(t('backup.bad')); }
  const data = parsed && parsed.app === 'ravenkeep' ? parsed.data : null;
  if (!data || !data.settings) return toast(t('backup.bad'));
  const counts = t('backup.counts', {tx: (data.tx || []).length, tasks: (data.tasks || []).length, people: (data.people || []).length});
  if (!await confirmSheet(t('backup.replaceQ', {date: (parsed.exported || '').slice(0, 10), counts}), {ok: t('backup.restore'), danger: true})) return;
  D = migrate(data);
  await kv.set('data', D);
  applySettings(); closeAllSheets(); render(); toast(t('backup.restored'));
}

function exportTransactionsCSV() {
  if (!requirePro('csvExport')) return;
  const rows = [['date', 'type', 'amount', 'currency', 'category', 'bucket', 'note']];
  for (const x of [...D.tx].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    rows.push([x.date, x.type, x.amount, CURRENCY, x.type === 'income' ? incomeCatName(x.cat) : catName(catById(x.cat)), x.type === 'income' ? '' : t('bucket.' + bucketOf(x)), x.note || '']);
  }
  download(`ravenkeep-transactions-${today()}.csv`, '\uFEFF' + toCSV(rows), 'text/csv');
}

// Reminds once a month when there is data and no recent backup.
const backupDue = () => D.tx.length + D.tasks.length + D.people.length > 10 && (!D.settings.backupAt || diffDays(D.settings.backupAt, today()) > 30);
