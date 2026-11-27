import { and, desc, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { recordAuditSync } from '@/db/audit';
import { farmers, saplingDistributions, saplingTypes } from '@/db/schema';
import { calcSaplingTotal } from '@/domain/money';
import { generateId } from '@/utils/uuid';

export interface SaplingTypeItem {
  id: string;
  name: string;
  defaultPricePaise: number;
  isActive: boolean;
}

export interface SaplingDistributionView {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerVillage: string;
  saplingTypeId: string;
  saplingTypeName: string;
  quantity: number;
  pricePerUnitPaise: number;
  totalPaise: number;
  distDate: string;
  photoPath: string | null;
  paidInCash: boolean;
}

export function listSaplingTypes(includeInactive = false): SaplingTypeItem[] {
  const rows = includeInactive
    ? db.select().from(saplingTypes).orderBy(saplingTypes.name).all()
    : db
        .select()
        .from(saplingTypes)
        .where(eq(saplingTypes.isActive, true))
        .orderBy(saplingTypes.name)
        .all();

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    defaultPricePaise: r.defaultPricePaise,
    isActive: r.isActive,
  }));
}

export function createSaplingType(name: string, defaultPricePaise: number): string {
  const id = generateId();
  const safePrice = Math.max(0, Math.round(defaultPricePaise));

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO sapling_types (id, name, default_price_paise, is_active) VALUES (?, ?, ?, 1)`,
      [id, name.trim(), safePrice],
    );
    recordAuditSync({
      tableName: 'sapling_types',
      recordId: id,
      action: 'insert',
      newValue: { name: name.trim(), defaultPricePaise: safePrice },
    });
  });

  return id;
}

export function updateSaplingType(
  id: string,
  name: string,
  defaultPricePaise: number,
  isActive: boolean,
): void {
  const existing = db.select().from(saplingTypes).where(eq(saplingTypes.id, id)).get();
  if (!existing) return;
  const safePrice = Math.max(0, Math.round(defaultPricePaise));

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `UPDATE sapling_types SET name = ?, default_price_paise = ?, is_active = ? WHERE id = ?`,
      [name.trim(), safePrice, isActive ? 1 : 0, id],
    );
    recordAuditSync({
      tableName: 'sapling_types',
      recordId: id,
      action: 'update',
      oldValue: existing,
      newValue: { name: name.trim(), defaultPricePaise: safePrice, isActive },
    });
  });
}

export function listSaplingDistributions(filter?: {
  farmerId?: string;
  saplingTypeId?: string;
}): SaplingDistributionView[] {
  const rows = db
    .select({
      id: saplingDistributions.id,
      farmerId: saplingDistributions.farmerId,
      farmerName: farmers.name,
      farmerVillage: farmers.village,
      saplingTypeId: saplingDistributions.saplingTypeId,
      saplingTypeName: saplingTypes.name,
      quantity: saplingDistributions.quantity,
      pricePerUnitPaise: saplingDistributions.pricePerUnitPaise,
      totalPaise: saplingDistributions.totalPaise,
      distDate: saplingDistributions.distDate,
      photoPath: saplingDistributions.photoPath,
      paidInCash: saplingDistributions.paidInCash,
    })
    .from(saplingDistributions)
    .innerJoin(farmers, eq(saplingDistributions.farmerId, farmers.id))
    .innerJoin(saplingTypes, eq(saplingDistributions.saplingTypeId, saplingTypes.id))
    .where(and(eq(saplingDistributions.isDeleted, false), eq(farmers.isDeleted, false)))
    .orderBy(desc(saplingDistributions.distDate))
    .all();

  return rows.filter((r) => {
    if (filter?.farmerId && filter.farmerId !== 'all' && r.farmerId !== filter.farmerId) {
      return false;
    }
    if (
      filter?.saplingTypeId &&
      filter.saplingTypeId !== 'all' &&
      r.saplingTypeId !== filter.saplingTypeId
    ) {
      return false;
    }
    return true;
  });
}

export interface DistributeSaplingInput {
  farmerId: string;
  saplingTypeId: string;
  quantity: number;
  pricePerUnitPaise: number;
  distDate: string;
  photoPath: string | null;
  paidInCash: boolean;
}

export function createSaplingDistribution(input: DistributeSaplingInput): string {
  const id = generateId();
  const qty = Math.round(input.quantity);
  const price = Math.round(input.pricePerUnitPaise);
  const totalPaise = calcSaplingTotal(qty, price);

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO sapling_distributions
       (id, farmer_id, sapling_type_id, quantity, price_per_unit_paise, total_paise, dist_date, photo_path, paid_in_cash, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        id,
        input.farmerId,
        input.saplingTypeId,
        qty,
        price,
        totalPaise,
        input.distDate,
        input.photoPath,
        input.paidInCash ? 1 : 0,
      ],
    );
    recordAuditSync({
      tableName: 'sapling_distributions',
      recordId: id,
      action: 'insert',
      newValue: { ...input, totalPaise },
    });
  });

  return id;
}

export function softDeleteSaplingDistribution(id: string): void {
  const existing = db
    .select()
    .from(saplingDistributions)
    .where(eq(saplingDistributions.id, id))
    .get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE sapling_distributions SET is_deleted = 1 WHERE id = ?`, [id]);
    recordAuditSync({
      tableName: 'sapling_distributions',
      recordId: id,
      action: 'delete',
      oldValue: { isDeleted: false },
      newValue: { isDeleted: true },
    });
  });
}
