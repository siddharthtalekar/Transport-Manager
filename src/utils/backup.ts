import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import { sqlite } from '@/db/client';
import { listFarmersWithBalance } from '@/features/farmers/farmersRepo';
import { formatDate, formatRupees } from './formatters';

const MAX_LOCAL_BACKUPS = 7;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface BackupPayload {
  version: number;
  createdAt: string;
  tables: {
    farmers: Record<string, unknown>[];
    vegetables: Record<string, unknown>[];
    sapling_types: Record<string, unknown>[];
    markets?: Record<string, unknown>[];
    trips: Record<string, unknown>[];
    trip_items: Record<string, unknown>[];
    payments: Record<string, unknown>[];
    sapling_distributions: Record<string, unknown>[];
    settlements: Record<string, unknown>[];
    audit_log: Record<string, unknown>[];
    app_meta: Record<string, unknown>[];
  };
}

function getBackupDir(): Directory {
  const dir = new Directory(Paths.document, 'backups');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function setMeta(key: string, value: string): void {
  sqlite.runSync(`INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)`, [key, value]);
}

export function getMeta(key: string): string | null {
  const row = sqlite.getFirstSync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = ?`,
    [key],
  );
  return row?.value ?? null;
}

export function buildBackupPayload(): BackupPayload {
  const queryAll = (table: string) =>
    sqlite.getAllSync<Record<string, unknown>>(`SELECT * FROM ${table}`);

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    tables: {
      farmers: queryAll('farmers'),
      vegetables: queryAll('vegetables'),
      sapling_types: queryAll('sapling_types'),
      markets: queryAll('markets'),
      trips: queryAll('trips'),
      trip_items: queryAll('trip_items'),
      payments: queryAll('payments'),
      sapling_distributions: queryAll('sapling_distributions'),
      settlements: queryAll('settlements'),
      audit_log: queryAll('audit_log'),
      app_meta: queryAll('app_meta'),
    },
  };
}

export function createLocalBackup(): string {
  const dir = getBackupDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = new File(dir, `tm-backup-${stamp}.json`);
  const payload = buildBackupPayload();
  file.write(JSON.stringify(payload));
  setMeta('last_backup_at', payload.createdAt);

  // Keep only last 7 copies
  const entries = dir
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.name.endsWith('.json'))
    .sort((a, b) => b.name.localeCompare(a.name));

  for (let i = MAX_LOCAL_BACKUPS; i < entries.length; i += 1) {
    entries[i]?.delete();
  }

  return file.uri;
}

export async function shareBackupFile(): Promise<void> {
  const uri = createLocalBackup();
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/json',
      dialogTitle: 'Share Transport Manager Backup',
    });
    setMeta('last_external_backup_at', new Date().toISOString());
  }
}

export function isExternalBackupOverdue(): boolean {
  try {
    const lastExt = getMeta('last_external_backup_at');
    if (!lastExt) return true;
    const ts = Date.parse(lastExt);
    if (isNaN(ts)) return true;
    return Date.now() - ts > SEVEN_DAYS_MS;
  } catch {
    return false;
  }
}

function validateBackupPayload(data: unknown): data is BackupPayload {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Partial<BackupPayload>;
  if (typeof obj.version !== 'number' || !obj.tables || typeof obj.tables !== 'object') {
    return false;
  }
  const requiredTables: (keyof BackupPayload['tables'])[] = [
    'farmers',
    'vegetables',
    'sapling_types',
    'trips',
    'trip_items',
    'payments',
    'sapling_distributions',
    'settlements',
    'audit_log',
    'app_meta',
  ];
  return requiredTables.every((t) => Array.isArray(obj.tables?.[t]));
}

export async function pickAndRestoreBackup(): Promise<'restored' | 'cancelled' | 'invalid'> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || result.assets.length === 0) {
    return 'cancelled';
  }

  const uri = result.assets[0]?.uri;
  if (!uri) return 'cancelled';

  let parsed: unknown;
  try {
    const file = new File(uri);
    const content = await file.text();
    parsed = JSON.parse(content);
  } catch {
    return 'invalid';
  }

  if (!validateBackupPayload(parsed)) {
    return 'invalid';
  }

  const { tables } = parsed;

  sqlite.withTransactionSync(() => {
    const orderedDelete = [
      'trip_items',
      'trips',
      'payments',
      'sapling_distributions',
      'settlements',
      'audit_log',
      'sapling_types',
      'vegetables',
      'markets',
      'farmers',
      'app_meta',
    ];
    for (const tbl of orderedDelete) {
      sqlite.runSync(`DELETE FROM ${tbl}`);
    }

    const insertRows = (table: string, rows: Record<string, unknown>[]) => {
      for (const row of rows) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        const placeholders = cols.map(() => '?').join(', ');
        const values = cols.map((c) => {
          const v = row[c];
          if (v === undefined) return null;
          return v as string | number | null;
        });
        sqlite.runSync(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`,
          values,
        );
      }
    };

    insertRows('app_meta', tables.app_meta);
    insertRows('farmers', tables.farmers);
    insertRows('vegetables', tables.vegetables);
    insertRows('sapling_types', tables.sapling_types);
    if (Array.isArray(tables.markets)) {
      insertRows('markets', tables.markets);
    }
    insertRows('trips', tables.trips);
    insertRows('trip_items', tables.trip_items);
    insertRows('payments', tables.payments);
    insertRows('sapling_distributions', tables.sapling_distributions);
    insertRows('settlements', tables.settlements);
    insertRows('audit_log', tables.audit_log);
  });

  return 'restored';
}

export async function exportFarmersCsv(): Promise<void> {
  const list = listFarmersWithBalance();
  const header = 'Name,Village,Phone,Vegetable(INR),Advances(INR),Saplings(INR),NetBalance(INR)';
  const rows = list.map((f) => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    return [
      esc(f.name),
      esc(f.village),
      esc(f.phone),
      (f.balance.vegetableAmountPaise / 100).toFixed(2),
      (f.balance.totalAdvancePaise / 100).toFixed(2),
      (f.balance.totalSaplingDuePaise / 100).toFixed(2),
      (f.balance.netBalancePaise / 100).toFixed(2),
    ].join(',');
  });

  const csv = [header, ...rows].join('\n');
  const dir = getBackupDir();
  const file = new File(dir, `farmers-export-${Date.now()}.csv`);
  file.write(csv);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export Farmers CSV',
    });
  }
}

export async function exportFarmersPdf(): Promise<void> {
  const list = listFarmersWithBalance();
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const bodyRows = list
    .map(
      (f) => `
      <tr>
        <td>${esc(f.name)}</td>
        <td>${esc(f.village || '-')}</td>
        <td>${esc(f.phone || '-')}</td>
        <td class="num">${formatRupees(f.balance.vegetableAmountPaise)}</td>
        <td class="num">${formatRupees(f.balance.totalAdvancePaise)}</td>
        <td class="num">${formatRupees(f.balance.totalSaplingDuePaise)}</td>
        <td class="num"><strong>${formatRupees(f.balance.netBalancePaise)}</strong></td>
      </tr>
    `,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Helvetica, Arial, sans-serif; padding: 24px; color: #0F172A; }
    h1 { color: #1D4ED8; font-size: 20px; margin-bottom: 4px; }
    .sub { color: #64748B; font-size: 12px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #1D4ED8; color: #FFF; padding: 8px; text-align: left; }
    td { border-bottom: 1px solid #E2E8F0; padding: 8px; }
    .num { text-align: right; }
  </style>
</head>
<body>
  <h1>Transport Manager — Farmer Balances</h1>
  <div class="sub">Generated on ${formatDate(new Date())}</div>
  <table>
    <thead>
      <tr>
        <th>Farmer</th><th>Village</th><th>Phone</th>
        <th class="num">Vegetables</th><th class="num">Advances</th>
        <th class="num">Saplings</th><th class="num">Net Balance</th>
      </tr>
    </thead>
    <tbody>${bodyRows || '<tr><td colspan="7">No farmers</td></tr>'}</tbody>
  </table>
</body>
</html>`;

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Export Farmers PDF',
    });
  }
}
