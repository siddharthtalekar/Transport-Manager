import { sqlite } from './client';
import { generateId } from '@/utils/uuid';

export type AuditAction = 'insert' | 'update' | 'delete';

export interface AuditEntryInput {
  tableName: string;
  recordId: string;
  action: AuditAction;
  oldValue?: unknown;
  newValue?: unknown;
}

/**
 * Insert an audit_log record using the synchronous SQLite handle so it runs
 * safely inside `sqlite.withTransactionSync(...)`.
 */
export function recordAuditSync(entry: AuditEntryInput): void {
  const id = generateId();
  const oldJson = entry.oldValue !== undefined ? JSON.stringify(entry.oldValue) : null;
  const newJson = entry.newValue !== undefined ? JSON.stringify(entry.newValue) : null;

  sqlite.runSync(
    `INSERT INTO audit_log (id, table_name, record_id, action, old_value, new_value)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, entry.tableName, entry.recordId, entry.action, oldJson, newJson],
  );
}
