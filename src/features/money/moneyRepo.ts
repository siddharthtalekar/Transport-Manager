import { and, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { recordAuditSync } from '@/db/audit';
import { farmers, payments } from '@/db/schema';
import { listFarmersWithBalance } from '@/features/farmers/farmersRepo';
import { generateId } from '@/utils/uuid';

export type PaymentMode = 'cash' | 'upi' | 'bank';
export type PaymentType = 'advance' | 'recovery' | 'settlement';

export interface MoneyDashboard {
  totalAdvanceGivenPaise: number;
  totalPendingRecoveryPaise: number;
  totalPayablePaise: number;
}

export interface LedgerEntry {
  id: string;
  farmerId: string;
  farmerName: string;
  type: PaymentType;
  amountPaise: number;
  mode: PaymentMode;
  payDate: string;
  note: string | null;
  /** Signed impact on farmer balance */
  signedPaise: number;
  runningBalancePaise: number;
}

export function getMoneyDashboard(): MoneyDashboard {
  const allFarmers = listFarmersWithBalance();
  let totalAdvanceGivenPaise = 0;
  let totalPendingRecoveryPaise = 0;
  let totalPayablePaise = 0;

  for (const f of allFarmers) {
    totalAdvanceGivenPaise += f.balance.totalAdvancePaise;
    if (f.balance.netBalancePaise < 0) {
      totalPendingRecoveryPaise += Math.abs(f.balance.netBalancePaise);
    } else if (f.balance.netBalancePaise > 0) {
      totalPayablePaise += f.balance.netBalancePaise;
    }
  }

  return {
    totalAdvanceGivenPaise,
    totalPendingRecoveryPaise,
    totalPayablePaise,
  };
}

export function createPayment(input: {
  farmerId: string;
  type: PaymentType;
  amountPaise: number;
  mode: PaymentMode;
  payDate: string;
  note: string;
}): string {
  const id = generateId();
  const safeAmount = Math.max(0, Math.round(input.amountPaise));
  const nowIso = new Date().toISOString();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO payments (id, farmer_id, type, amount_paise, mode, pay_date, note, is_deleted, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        input.farmerId,
        input.type,
        safeAmount,
        input.mode,
        input.payDate,
        input.note.trim() || null,
        nowIso,
      ],
    );
    recordAuditSync({
      tableName: 'payments',
      recordId: id,
      action: 'insert',
      newValue: { ...input, amountPaise: safeAmount },
    });
  });

  return id;
}

export function softDeletePayment(paymentId: string): void {
  const existing = db.select().from(payments).where(eq(payments.id, paymentId)).get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE payments SET is_deleted = 1 WHERE id = ?`, [paymentId]);
    recordAuditSync({
      tableName: 'payments',
      recordId: paymentId,
      action: 'delete',
      oldValue: { isDeleted: false },
      newValue: { isDeleted: true },
    });
  });
}

export function saveSettlementRecord(input: {
  farmerId: string;
  periodFrom: string;
  periodTo: string;
  vegAmountPaise: number;
  advanceDeductedPaise: number;
  saplingDeductedPaise: number;
  transportPaise: number;
  netPaidPaise: number;
  mode: PaymentMode;
  payDate: string;
  status: 'pending' | 'partial' | 'complete';
  paymentType: 'settlement' | 'recovery';
}): string {
  const settlementId = generateId();
  const nowIso = new Date().toISOString();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO settlements
       (id, farmer_id, period_from, period_to, veg_amount_paise, advance_deducted_paise, sapling_deducted_paise, transport_paise, net_paid_paise, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        settlementId,
        input.farmerId,
        input.periodFrom,
        input.periodTo,
        Math.round(input.vegAmountPaise),
        Math.round(input.advanceDeductedPaise),
        Math.round(input.saplingDeductedPaise),
        Math.round(input.transportPaise),
        Math.round(input.netPaidPaise),
        input.status,
        nowIso,
      ],
    );
    recordAuditSync({
      tableName: 'settlements',
      recordId: settlementId,
      action: 'insert',
      newValue: input,
    });

    if (input.netPaidPaise > 0) {
      const paymentId = generateId();
      sqlite.runSync(
        `INSERT INTO payments (id, farmer_id, type, amount_paise, mode, pay_date, note, is_deleted, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          paymentId,
          input.farmerId,
          input.paymentType,
          Math.round(input.netPaidPaise),
          input.mode,
          input.payDate,
          `Settlement (${input.status})`,
          nowIso,
        ],
      );
      recordAuditSync({
        tableName: 'payments',
        recordId: paymentId,
        action: 'insert',
        newValue: {
          farmerId: input.farmerId,
          type: input.paymentType,
          amountPaise: Math.round(input.netPaidPaise),
          settlementId,
        },
      });
    }
  });

  return settlementId;
}

export function listPaymentLedger(farmerIdFilter?: string): LedgerEntry[] {
  const rows = db
    .select({
      id: payments.id,
      farmerId: payments.farmerId,
      farmerName: farmers.name,
      type: payments.type,
      amountPaise: payments.amountPaise,
      mode: payments.mode,
      payDate: payments.payDate,
      note: payments.note,
      createdAt: payments.createdAt,
    })
    .from(payments)
    .innerJoin(farmers, eq(payments.farmerId, farmers.id))
    .where(and(eq(payments.isDeleted, false), eq(farmers.isDeleted, false)))
    .orderBy(payments.payDate, payments.createdAt)
    .all();

  const filtered =
    farmerIdFilter && farmerIdFilter !== 'all'
      ? rows.filter((r) => r.farmerId === farmerIdFilter)
      : rows;

  // Compute running balance chronologically, then return newest-first
  let running = 0;
  const computed: LedgerEntry[] = filtered.map((r) => {
    const type = (r.type as PaymentType) ?? 'advance';
    const signedPaise = type === 'recovery' ? r.amountPaise : -r.amountPaise;
    running += signedPaise;
    return {
      id: r.id,
      farmerId: r.farmerId,
      farmerName: r.farmerName,
      type,
      amountPaise: r.amountPaise,
      mode: (r.mode as PaymentMode) ?? 'cash',
      payDate: r.payDate,
      note: r.note,
      signedPaise,
      runningBalancePaise: running,
    };
  });

  return computed.reverse();
}
