import { and, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { recordAuditSync } from '@/db/audit';
import {
  farmers,
  payments,
  saplingDistributions,
  saplingTypes,
  settlements,
  tripItems,
  trips,
  vegetables,
} from '@/db/schema';
import { calcFarmerBalance, type FarmerBalance } from '@/domain/money';
import { generateId } from '@/utils/uuid';
import { getLocalizedVegetableName } from '@/features/trips/tripsRepo';

export interface FarmerWithBalance {
  id: string;
  name: string;
  phone: string;
  village: string;
  address: string;
  photoPath: string | null;
  notes: string | null;
  balance: FarmerBalance;
}

export interface FarmerHistoryEntry {
  id: string;
  date: string;
  kind: 'trip' | 'advance' | 'recovery' | 'settlement' | 'sapling';
  title: string;
  subtitle: string;
  amountPaise: number;
  /** positive = credit to farmer, negative = debit/deduction */
  signedPaise: number;
}

export interface FarmerProfileData {
  farmer: FarmerWithBalance;
  history: FarmerHistoryEntry[];
}

export interface FarmerInput {
  name: string;
  phone: string;
  village: string;
  address: string;
  photoPath: string | null;
  notes: string;
}

export function getFarmerBalanceFromDb(farmerId: string): FarmerBalance {
  const vegRows = db
    .select({
      amountPaise: tripItems.amountPaise,
      tripDeleted: trips.isDeleted,
    })
    .from(tripItems)
    .innerJoin(trips, eq(tripItems.tripId, trips.id))
    .where(eq(tripItems.farmerId, farmerId))
    .all()
    .filter((r) => !r.tripDeleted);

  const payRows = db
    .select()
    .from(payments)
    .where(and(eq(payments.farmerId, farmerId), eq(payments.isDeleted, false)))
    .all();

  const sapRows = db
    .select()
    .from(saplingDistributions)
    .where(
      and(
        eq(saplingDistributions.farmerId, farmerId),
        eq(saplingDistributions.isDeleted, false),
      ),
    )
    .all();

  const settleRows = db
    .select({
      advanceDeductedPaise: settlements.advanceDeductedPaise,
      saplingDeductedPaise: settlements.saplingDeductedPaise,
    })
    .from(settlements)
    .where(eq(settlements.farmerId, farmerId))
    .all();

  return calcFarmerBalance(
    vegRows.map((v) => ({ amountPaise: v.amountPaise })),
    payRows.map((p) => ({
      type: p.type as 'advance' | 'recovery' | 'settlement',
      amountPaise: p.amountPaise,
      isDeleted: p.isDeleted,
    })),
    sapRows.map((s) => ({
      totalPaise: s.totalPaise,
      paidInCash: s.paidInCash,
      isDeleted: s.isDeleted,
    })),
    settleRows,
  );
}

export function listFarmersWithBalance(): FarmerWithBalance[] {
  const rows = db
    .select()
    .from(farmers)
    .where(eq(farmers.isDeleted, false))
    .orderBy(farmers.name)
    .all();

  return rows.map((f) => ({
    id: f.id,
    name: f.name,
    phone: f.phone,
    village: f.village,
    address: f.address,
    photoPath: f.photoPath,
    notes: f.notes,
    balance: getFarmerBalanceFromDb(f.id),
  }));
}

export function listUniqueVillages(): string[] {
  const rows = db
    .select({ village: farmers.village })
    .from(farmers)
    .where(eq(farmers.isDeleted, false))
    .all();

  const set = new Set<string>();
  for (const r of rows) {
    const v = r.village.trim();
    if (v.length > 0) set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function checkDuplicateFarmer(
  name: string,
  village: string,
  phone: string,
  excludeId?: string,
): boolean {
  const norm = (s: string) => s.trim().toLowerCase();
  const rows = db.select().from(farmers).where(eq(farmers.isDeleted, false)).all();
  return rows.some(
    (f) =>
      f.id !== excludeId &&
      norm(f.name) === norm(name) &&
      norm(f.village) === norm(village) &&
      norm(f.phone) === norm(phone),
  );
}

export function createFarmer(input: FarmerInput): string {
  const id = generateId();
  const nowIso = new Date().toISOString();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO farmers (id, name, phone, village, address, photo_path, notes, is_deleted, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.phone.trim(),
        input.village.trim(),
        input.address.trim(),
        input.photoPath,
        input.notes.trim() || null,
        nowIso,
        nowIso,
      ],
    );
    recordAuditSync({
      tableName: 'farmers',
      recordId: id,
      action: 'insert',
      newValue: input,
    });
  });

  return id;
}

export function updateFarmer(farmerId: string, input: FarmerInput): void {
  const existing = db.select().from(farmers).where(eq(farmers.id, farmerId)).get();
  if (!existing) return;
  const nowIso = new Date().toISOString();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `UPDATE farmers
       SET name = ?, phone = ?, village = ?, address = ?, photo_path = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.name.trim(),
        input.phone.trim(),
        input.village.trim(),
        input.address.trim(),
        input.photoPath,
        input.notes.trim() || null,
        nowIso,
        farmerId,
      ],
    );
    recordAuditSync({
      tableName: 'farmers',
      recordId: farmerId,
      action: 'update',
      oldValue: existing,
      newValue: input,
    });
  });
}

export function softDeleteFarmer(farmerId: string): void {
  const existing = db.select().from(farmers).where(eq(farmers.id, farmerId)).get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE farmers SET is_deleted = 1, updated_at = ? WHERE id = ?`, [
      new Date().toISOString(),
      farmerId,
    ]);
    recordAuditSync({
      tableName: 'farmers',
      recordId: farmerId,
      action: 'delete',
      oldValue: { isDeleted: false },
      newValue: { isDeleted: true },
    });
  });
}

export function getFarmerProfile(farmerId: string, lang: string): FarmerProfileData | null {
  const row = db
    .select()
    .from(farmers)
    .where(and(eq(farmers.id, farmerId), eq(farmers.isDeleted, false)))
    .get();
  if (!row) return null;

  const balance = getFarmerBalanceFromDb(farmerId);
  const history: FarmerHistoryEntry[] = [];

  // 1. Trip items
  const tripRows = db
    .select({
      id: tripItems.id,
      tripDate: trips.tripDate,
      destination: trips.destination,
      tripDeleted: trips.isDeleted,
      crates: tripItems.crates,
      amountPaise: tripItems.amountPaise,
      vegEn: vegetables.nameEn,
      vegMr: vegetables.nameMr,
      vegHi: vegetables.nameHi,
    })
    .from(tripItems)
    .innerJoin(trips, eq(tripItems.tripId, trips.id))
    .innerJoin(vegetables, eq(tripItems.vegetableId, vegetables.id))
    .where(eq(tripItems.farmerId, farmerId))
    .all();

  for (const tRow of tripRows) {
    if (tRow.tripDeleted) continue;
    const vegName = getLocalizedVegetableName(
      { nameEn: tRow.vegEn, nameMr: tRow.vegMr, nameHi: tRow.vegHi },
      lang,
    );
    history.push({
      id: `trip-${tRow.id}`,
      date: tRow.tripDate,
      kind: 'trip',
      title: `${vegName} (${tRow.crates} crates)`,
      subtitle: tRow.destination || 'Trip',
      amountPaise: tRow.amountPaise,
      signedPaise: tRow.amountPaise,
    });
  }

  // 2. Payments
  const payRows = db
    .select()
    .from(payments)
    .where(and(eq(payments.farmerId, farmerId), eq(payments.isDeleted, false)))
    .all();

  for (const p of payRows) {
    const kind = (p.type as 'advance' | 'recovery' | 'settlement') ?? 'advance';
    const signedPaise = kind === 'recovery' ? p.amountPaise : -p.amountPaise;
    history.push({
      id: `pay-${p.id}`,
      date: p.payDate,
      kind,
      title: kind.toUpperCase(),
      subtitle: [p.mode.toUpperCase(), p.note].filter(Boolean).join(' · '),
      amountPaise: p.amountPaise,
      signedPaise,
    });
  }

  // 3. Saplings
  const sapRows = db
    .select({
      id: saplingDistributions.id,
      distDate: saplingDistributions.distDate,
      quantity: saplingDistributions.quantity,
      totalPaise: saplingDistributions.totalPaise,
      paidInCash: saplingDistributions.paidInCash,
      typeName: saplingTypes.name,
    })
    .from(saplingDistributions)
    .innerJoin(saplingTypes, eq(saplingDistributions.saplingTypeId, saplingTypes.id))
    .where(
      and(
        eq(saplingDistributions.farmerId, farmerId),
        eq(saplingDistributions.isDeleted, false),
      ),
    )
    .all();

  for (const s of sapRows) {
    history.push({
      id: `sap-${s.id}`,
      date: s.distDate,
      kind: 'sapling',
      title: `${s.typeName} × ${s.quantity}`,
      subtitle: s.paidInCash ? 'Paid in cash' : 'Added to account',
      amountPaise: s.totalPaise,
      signedPaise: s.paidInCash ? 0 : -s.totalPaise,
    });
  }

  history.sort((a, b) => b.date.localeCompare(a.date));

  return {
    farmer: {
      id: row.id,
      name: row.name,
      phone: row.phone,
      village: row.village,
      address: row.address,
      photoPath: row.photoPath,
      notes: row.notes,
      balance,
    },
    history,
  };
}
