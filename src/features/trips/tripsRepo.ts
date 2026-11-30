import { and, desc, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { farmers, tripItems, trips, vegetables } from '@/db/schema';
import { recordAuditSync } from '@/db/audit';
import { generateId } from '@/utils/uuid';
import {
  computeItemAmountPaise,
  computeQualityAmountPaise,
  summarizeTripItems,
  type TripStatus,
  type TripSummary,
} from './tripCalculations';

export interface TripListItem {
  id: string;
  tripDate: string;
  vehicleNo: string;
  driver: string;
  destination: string;
  defaultBhadaPerCratePaise: number;
  status: TripStatus;
  totalCrates: number;
  totalAmountPaise: number;
  totalBhadaPaise: number;
  itemCount: number;
}

export interface TripItemView {
  id: string;
  tripId: string;
  farmerId: string;
  farmerName: string;
  farmerVillage: string;
  vegetableId: string;
  vegetableNameEn: string;
  vegetableNameMr: string;
  vegetableNameHi: string;
  crates: number;
  bigCrates: number;
  smallCrates: number;
  ratePerCratePaise: number;
  smallRatePerCratePaise: number;
  amountPaise: number;
  bhadaPerCratePaise: number;
  bhadaPaise: number;
}

export interface TripDetail {
  id: string;
  tripDate: string;
  vehicleNo: string;
  driver: string;
  destination: string;
  defaultBhadaPerCratePaise: number;
  status: TripStatus;
  createdAt: string;
  items: TripItemView[];
  summary: TripSummary;
}

export interface FarmerOption {
  id: string;
  name: string;
  village: string;
  phone: string;
}

export interface VegetableOption {
  id: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  unit: string;
}

export function getLocalizedVegetableName(
  veg: { nameEn: string; nameMr: string; nameHi: string },
  lang: string,
): string {
  if (lang === 'mr' && veg.nameMr.trim().length > 0) return veg.nameMr;
  if (lang === 'hi' && veg.nameHi.trim().length > 0) return veg.nameHi;
  return veg.nameEn;
}

export function listTrips(statusFilter?: TripStatus | 'all'): TripListItem[] {
  const whereClause =
    statusFilter && statusFilter !== 'all'
      ? and(eq(trips.isDeleted, false), eq(trips.status, statusFilter))
      : eq(trips.isDeleted, false);

  const tripRows = db
    .select()
    .from(trips)
    .where(whereClause)
    .orderBy(desc(trips.tripDate), desc(trips.createdAt))
    .all();

  const allItems = db.select().from(tripItems).all();
  const aggByTrip = new Map<
    string,
    { totalCrates: number; totalAmountPaise: number; totalBhadaPaise: number; itemCount: number }
  >();

  for (const item of allItems) {
    const prev = aggByTrip.get(item.tripId);
    if (prev) {
      prev.totalCrates += item.crates;
      prev.totalAmountPaise += item.amountPaise;
      prev.totalBhadaPaise += item.bhadaPaise;
      prev.itemCount += 1;
    } else {
      aggByTrip.set(item.tripId, {
        totalCrates: item.crates,
        totalAmountPaise: item.amountPaise,
        totalBhadaPaise: item.bhadaPaise,
        itemCount: 1,
      });
    }
  }

  return tripRows.map((row) => {
    const agg = aggByTrip.get(row.id);
    return {
      id: row.id,
      tripDate: row.tripDate,
      vehicleNo: row.vehicleNo,
      driver: row.driver,
      destination: row.destination,
      defaultBhadaPerCratePaise: row.defaultBhadaPerCratePaise ?? 0,
      status: (row.status as TripStatus) ?? 'draft',
      totalCrates: agg?.totalCrates ?? 0,
      totalAmountPaise: agg?.totalAmountPaise ?? 0,
      totalBhadaPaise: agg?.totalBhadaPaise ?? 0,
      itemCount: agg?.itemCount ?? 0,
    };
  });
}

export function getTripDetail(tripId: string, lang: string): TripDetail | null {
  const trip = db
    .select()
    .from(trips)
    .where(and(eq(trips.id, tripId), eq(trips.isDeleted, false)))
    .get();

  if (!trip) return null;

  const joined = db
    .select({
      id: tripItems.id,
      tripId: tripItems.tripId,
      farmerId: tripItems.farmerId,
      farmerName: farmers.name,
      farmerVillage: farmers.village,
      vegetableId: tripItems.vegetableId,
      vegetableNameEn: vegetables.nameEn,
      vegetableNameMr: vegetables.nameMr,
      vegetableNameHi: vegetables.nameHi,
      crates: tripItems.crates,
      bigCrates: tripItems.bigCrates,
      smallCrates: tripItems.smallCrates,
      ratePerCratePaise: tripItems.ratePerCratePaise,
      smallRatePerCratePaise: tripItems.smallRatePerCratePaise,
      amountPaise: tripItems.amountPaise,
      bhadaPerCratePaise: tripItems.bhadaPerCratePaise,
      bhadaPaise: tripItems.bhadaPaise,
    })
    .from(tripItems)
    .innerJoin(farmers, eq(tripItems.farmerId, farmers.id))
    .innerJoin(vegetables, eq(tripItems.vegetableId, vegetables.id))
    .where(eq(tripItems.tripId, tripId))
    .all();

  const summary = summarizeTripItems(
    joined.map((item) => ({
      farmerId: item.farmerId,
      farmerName: item.farmerName,
      farmerVillage: item.farmerVillage,
      vegetableId: item.vegetableId,
      vegetableName: getLocalizedVegetableName(
        {
          nameEn: item.vegetableNameEn,
          nameMr: item.vegetableNameMr,
          nameHi: item.vegetableNameHi,
        },
        lang,
      ),
      crates: item.crates,
      amountPaise: item.amountPaise,
      bhadaPaise: item.bhadaPaise,
    })),
  );

  return {
    id: trip.id,
    tripDate: trip.tripDate,
    vehicleNo: trip.vehicleNo,
    driver: trip.driver,
    destination: trip.destination,
    defaultBhadaPerCratePaise: trip.defaultBhadaPerCratePaise ?? 0,
    status: (trip.status as TripStatus) ?? 'draft',
    createdAt: trip.createdAt,
    items: joined,
    summary,
  };
}

export interface CreateTripInput {
  tripDate: string;
  vehicleNo: string;
  driver: string;
  destination: string;
  defaultBhadaPerCratePaise?: number;
}

export function createTrip(input: CreateTripInput): string {
  const id = generateId();
  const nowIso = new Date().toISOString();
  const safeBhada = Math.max(0, Math.round(input.defaultBhadaPerCratePaise ?? 0));

  sqlite.withTransactionSync(() => {
    // Automatically end any currently open trips when starting a new trip
    const openTrips = db
      .select({ id: trips.id, status: trips.status })
      .from(trips)
      .where(and(eq(trips.isDeleted, false)))
      .all()
      .filter((tRow) => tRow.status !== 'settled');

    for (const open of openTrips) {
      sqlite.runSync(`UPDATE trips SET status = 'settled' WHERE id = ?`, [open.id]);
      recordAuditSync({
        tableName: 'trips',
        recordId: open.id,
        action: 'update',
        oldValue: { status: open.status },
        newValue: { status: 'settled', reason: 'auto_ended_on_new_trip' },
      });
    }

    sqlite.runSync(
      `INSERT INTO trips (id, trip_date, vehicle_no, driver, destination, default_bhada_per_crate_paise, status, is_deleted, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', 0, ?)`,
      [
        id,
        input.tripDate.trim(),
        input.vehicleNo.trim().toUpperCase(),
        input.driver.trim(),
        input.destination.trim(),
        safeBhada,
        nowIso,
      ],
    );
    recordAuditSync({
      tableName: 'trips',
      recordId: id,
      action: 'insert',
      newValue: { ...input, defaultBhadaPerCratePaise: safeBhada, status: 'draft' },
    });
  });

  return id;
}

export function updateTrip(tripId: string, input: CreateTripInput): void {
  const existing = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!existing) return;
  const safeBhada = Math.max(
    0,
    Math.round(input.defaultBhadaPerCratePaise ?? existing.defaultBhadaPerCratePaise ?? 0),
  );

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `UPDATE trips SET trip_date = ?, vehicle_no = ?, driver = ?, destination = ?, default_bhada_per_crate_paise = ? WHERE id = ?`,
      [
        input.tripDate.trim(),
        input.vehicleNo.trim().toUpperCase(),
        input.driver.trim(),
        input.destination.trim(),
        safeBhada,
        tripId,
      ],
    );
    recordAuditSync({
      tableName: 'trips',
      recordId: tripId,
      action: 'update',
      oldValue: {
        tripDate: existing.tripDate,
        vehicleNo: existing.vehicleNo,
        driver: existing.driver,
        destination: existing.destination,
        defaultBhadaPerCratePaise: existing.defaultBhadaPerCratePaise,
      },
      newValue: { ...input, defaultBhadaPerCratePaise: safeBhada },
    });
  });
}

export function updateTripStatus(tripId: string, newStatus: TripStatus): void {
  const existing = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE trips SET status = ? WHERE id = ?`, [newStatus, tripId]);
    recordAuditSync({
      tableName: 'trips',
      recordId: tripId,
      action: 'update',
      oldValue: { status: existing.status },
      newValue: { status: newStatus },
    });
  });
}

export function softDeleteTrip(tripId: string): void {
  const existing = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE trips SET is_deleted = 1 WHERE id = ?`, [tripId]);
    recordAuditSync({
      tableName: 'trips',
      recordId: tripId,
      action: 'delete',
      oldValue: { isDeleted: false },
      newValue: { isDeleted: true },
    });
  });
}

export interface TripItemInput {
  tripId: string;
  farmerId: string;
  vegetableId: string;
  bigCrates: number;
  smallCrates: number;
  ratePerCratePaise: number;
  smallRatePerCratePaise: number;
  bhadaPerCratePaise: number;
}

export function addTripItem(input: TripItemInput): string {
  const id = generateId();
  const big = Math.max(0, Math.round(input.bigCrates));
  const small = Math.max(0, Math.round(input.smallCrates));
  const crates = big + small;
  const amountPaise = computeQualityAmountPaise(
    big,
    input.ratePerCratePaise,
    small,
    input.smallRatePerCratePaise,
  );
  const bhadaPaise = computeItemAmountPaise(crates, input.bhadaPerCratePaise);

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO trip_items
       (id, trip_id, farmer_id, vegetable_id, crates, big_crates, small_crates, rate_per_crate_paise, small_rate_per_crate_paise, amount_paise, bhada_per_crate_paise, bhada_paise)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.tripId,
        input.farmerId,
        input.vegetableId,
        crates,
        big,
        small,
        Math.round(input.ratePerCratePaise),
        Math.round(input.smallRatePerCratePaise),
        amountPaise,
        Math.round(input.bhadaPerCratePaise),
        bhadaPaise,
      ],
    );
    recordAuditSync({
      tableName: 'trip_items',
      recordId: id,
      action: 'insert',
      newValue: { ...input, crates, amountPaise, bhadaPaise },
    });
  });

  return id;
}

export function updateTripItem(
  itemId: string,
  input: Omit<TripItemInput, 'tripId'>,
): void {
  const existing = db.select().from(tripItems).where(eq(tripItems.id, itemId)).get();
  if (!existing) return;

  const big = Math.max(0, Math.round(input.bigCrates));
  const small = Math.max(0, Math.round(input.smallCrates));
  const crates = big + small;
  const amountPaise = computeQualityAmountPaise(
    big,
    input.ratePerCratePaise,
    small,
    input.smallRatePerCratePaise,
  );
  const bhadaPaise = computeItemAmountPaise(crates, input.bhadaPerCratePaise);

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `UPDATE trip_items
       SET farmer_id = ?, vegetable_id = ?, crates = ?, big_crates = ?, small_crates = ?,
           rate_per_crate_paise = ?, small_rate_per_crate_paise = ?, amount_paise = ?,
           bhada_per_crate_paise = ?, bhada_paise = ?
       WHERE id = ?`,
      [
        input.farmerId,
        input.vegetableId,
        crates,
        big,
        small,
        Math.round(input.ratePerCratePaise),
        Math.round(input.smallRatePerCratePaise),
        amountPaise,
        Math.round(input.bhadaPerCratePaise),
        bhadaPaise,
        itemId,
      ],
    );
    recordAuditSync({
      tableName: 'trip_items',
      recordId: itemId,
      action: 'update',
      oldValue: existing,
      newValue: { ...input, crates, amountPaise, bhadaPaise },
    });
  });
}

export function applyTripBhada(tripId: string, bhadaPerCratePaise: number): void {
  const safeRate = Math.max(0, Math.round(bhadaPerCratePaise));
  const items = db.select().from(tripItems).where(eq(tripItems.tripId, tripId)).all();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `UPDATE trips SET default_bhada_per_crate_paise = ? WHERE id = ?`,
      [safeRate, tripId],
    );
    for (const item of items) {
      const bhadaPaise = computeItemAmountPaise(item.crates, safeRate);
      sqlite.runSync(
        `UPDATE trip_items SET bhada_per_crate_paise = ?, bhada_paise = ? WHERE id = ?`,
        [safeRate, bhadaPaise, item.id],
      );
      recordAuditSync({
        tableName: 'trip_items',
        recordId: item.id,
        action: 'update',
        oldValue: {
          bhadaPerCratePaise: item.bhadaPerCratePaise,
          bhadaPaise: item.bhadaPaise,
        },
        newValue: {
          bhadaPerCratePaise: safeRate,
          bhadaPaise,
        },
      });
    }
  });
}

export function deleteTripItem(itemId: string): void {
  const existing = db.select().from(tripItems).where(eq(tripItems.id, itemId)).get();
  if (!existing) return;

  sqlite.withTransactionSync(() => {
    sqlite.runSync(`DELETE FROM trip_items WHERE id = ?`, [itemId]);
    recordAuditSync({
      tableName: 'trip_items',
      recordId: itemId,
      action: 'delete',
      oldValue: existing,
    });
  });
}

export function applyMarketRates(
  tripId: string,
  ratesByVegetablePaise: Record<string, { bigRatePaise: number; smallRatePaise: number }>,
): void {
  const existingTrip = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!existingTrip) return;

  const items = db.select().from(tripItems).where(eq(tripItems.tripId, tripId)).all();

  sqlite.withTransactionSync(() => {
    for (const item of items) {
      const rateObj = ratesByVegetablePaise[item.vegetableId];
      if (!rateObj) continue;
      const safeBigRate = Math.max(0, Math.round(rateObj.bigRatePaise));
      const safeSmallRate = Math.max(0, Math.round(rateObj.smallRatePaise));
      const big = item.bigCrates > 0 || item.smallCrates > 0 ? item.bigCrates : item.crates;
      const small = item.smallCrates;
      const amountPaise = computeQualityAmountPaise(big, safeBigRate, small, safeSmallRate);

      sqlite.runSync(
        `UPDATE trip_items
         SET rate_per_crate_paise = ?, small_rate_per_crate_paise = ?, amount_paise = ?
         WHERE id = ?`,
        [safeBigRate, safeSmallRate, amountPaise, item.id],
      );
      recordAuditSync({
        tableName: 'trip_items',
        recordId: item.id,
        action: 'update',
        oldValue: {
          ratePerCratePaise: item.ratePerCratePaise,
          smallRatePerCratePaise: item.smallRatePerCratePaise,
          amountPaise: item.amountPaise,
        },
        newValue: {
          ratePerCratePaise: safeBigRate,
          smallRatePerCratePaise: safeSmallRate,
          amountPaise,
        },
      });
    }
  });
}

export function listActiveFarmers(): FarmerOption[] {
  return db
    .select({
      id: farmers.id,
      name: farmers.name,
      village: farmers.village,
      phone: farmers.phone,
    })
    .from(farmers)
    .where(eq(farmers.isDeleted, false))
    .orderBy(farmers.name)
    .all();
}

export function quickCreateFarmer(input: {
  name: string;
  village: string;
  phone: string;
}): string {
  const id = generateId();
  const nowIso = new Date().toISOString();

  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO farmers (id, name, phone, village, address, is_deleted, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', 0, ?, ?)`,
      [id, input.name.trim(), input.phone.trim(), input.village.trim(), nowIso, nowIso],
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

export function listActiveVegetables(): VegetableOption[] {
  return db
    .select({
      id: vegetables.id,
      nameEn: vegetables.nameEn,
      nameMr: vegetables.nameMr,
      nameHi: vegetables.nameHi,
      unit: vegetables.unit,
    })
    .from(vegetables)
    .where(eq(vegetables.isActive, true))
    .orderBy(vegetables.nameEn)
    .all();
}
