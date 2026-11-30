import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

// ---------------------------------------------------------------------------
// farmers
// ---------------------------------------------------------------------------
export const farmers = sqliteTable(
  'farmers',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    village: text('village').notNull().default(''),
    address: text('address').notNull().default(''),
    photoPath: text('photo_path'),
    notes: text('notes'),
    isDeleted: integer('is_deleted', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (t) => [
    index('idx_farmers_village').on(t.village),
    index('idx_farmers_is_deleted').on(t.isDeleted),
  ],
);

// ---------------------------------------------------------------------------
// vegetables
// ---------------------------------------------------------------------------
export const vegetables = sqliteTable('vegetables', {
  id: text('id').primaryKey(),
  nameEn: text('name_en').notNull(),
  nameMr: text('name_mr').notNull().default(''),
  nameHi: text('name_hi').notNull().default(''),
  unit: text('unit').notNull().default('crates'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

// ---------------------------------------------------------------------------
// sapling_types
// ---------------------------------------------------------------------------
export const saplingTypes = sqliteTable('sapling_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  defaultPricePaise: integer('default_price_paise').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

// ---------------------------------------------------------------------------
// markets
// ---------------------------------------------------------------------------
export const markets = sqliteTable('markets', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  bhadaPerCratePaise: integer('bhada_per_crate_paise').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

// ---------------------------------------------------------------------------
// trips
// ---------------------------------------------------------------------------
export const trips = sqliteTable(
  'trips',
  {
    id: text('id').primaryKey(),
    tripDate: text('trip_date').notNull(),
    vehicleNo: text('vehicle_no').notNull().default(''),
    driver: text('driver').notNull().default(''),
    destination: text('destination').notNull().default(''),
    defaultBhadaPerCratePaise: integer('default_bhada_per_crate_paise').notNull().default(0),
    /** draft | loaded | sold | settled */
    status: text('status').notNull().default('draft'),
    isDeleted: integer('is_deleted', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    index('idx_trips_trip_date').on(t.tripDate),
    index('idx_trips_status').on(t.status),
  ],
);

// ---------------------------------------------------------------------------
// trip_items
// ---------------------------------------------------------------------------
export const tripItems = sqliteTable(
  'trip_items',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id),
    farmerId: text('farmer_id')
      .notNull()
      .references(() => farmers.id),
    vegetableId: text('vegetable_id')
      .notNull()
      .references(() => vegetables.id),
    crates: integer('crates').notNull().default(0),
    bigCrates: integer('big_crates').notNull().default(0),
    smallCrates: integer('small_crates').notNull().default(0),
    /** Rate stored as paise; 0 means not set yet */
    ratePerCratePaise: integer('rate_per_crate_paise').notNull().default(0),
    smallRatePerCratePaise: integer('small_rate_per_crate_paise').notNull().default(0),
    /** Computed after sale: (bigCrates × bigRate) + (smallCrates × smallRate) */
    amountPaise: integer('amount_paise').notNull().default(0),
    /** Transport charge (bhada) per crate in paise */
    bhadaPerCratePaise: integer('bhada_per_crate_paise').notNull().default(0),
    /** Computed bhada: crates × bhadaPerCratePaise */
    bhadaPaise: integer('bhada_paise').notNull().default(0),
  },
  (t) => [
    index('idx_trip_items_trip_id').on(t.tripId),
    index('idx_trip_items_farmer_id').on(t.farmerId),
  ],
);

// ---------------------------------------------------------------------------
// payments  (advances given to farmer and cash recovered from farmer)
// ---------------------------------------------------------------------------
export const payments = sqliteTable(
  'payments',
  {
    id: text('id').primaryKey(),
    farmerId: text('farmer_id')
      .notNull()
      .references(() => farmers.id),
    /**
     * type:
     *   'advance'   – money given to farmer (increases what farmer owes)
     *   'recovery'  – money received from farmer (decreases what farmer owes)
     *   'settlement'– formal settlement payment
     */
    type: text('type').notNull(),
    /** Positive for advance (money out), positive for recovery (money in).
     *  Sign is determined by type, not by value. */
    amountPaise: integer('amount_paise').notNull(),
    /** cash | upi | bank */
    mode: text('mode').notNull().default('cash'),
    payDate: text('pay_date').notNull(),
    note: text('note'),
    isDeleted: integer('is_deleted', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    index('idx_payments_farmer_id').on(t.farmerId),
    index('idx_payments_pay_date').on(t.payDate),
    index('idx_payments_type').on(t.type),
  ],
);

// ---------------------------------------------------------------------------
// sapling_distributions
// ---------------------------------------------------------------------------
export const saplingDistributions = sqliteTable(
  'sapling_distributions',
  {
    id: text('id').primaryKey(),
    farmerId: text('farmer_id')
      .notNull()
      .references(() => farmers.id),
    saplingTypeId: text('sapling_type_id')
      .notNull()
      .references(() => saplingTypes.id),
    quantity: integer('quantity').notNull(),
    pricePerUnitPaise: integer('price_per_unit_paise').notNull(),
    /** quantity × pricePerUnitPaise — stored for quick read but always verifiable */
    totalPaise: integer('total_paise').notNull(),
    distDate: text('dist_date').notNull(),
    photoPath: text('photo_path'),
    paidInCash: integer('paid_in_cash', { mode: 'boolean' }).notNull().default(false),
    isDeleted: integer('is_deleted', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    index('idx_sapling_dist_farmer_id').on(t.farmerId),
    index('idx_sapling_dist_dist_date').on(t.distDate),
  ],
);

// ---------------------------------------------------------------------------
// settlements
// ---------------------------------------------------------------------------
export const settlements = sqliteTable(
  'settlements',
  {
    id: text('id').primaryKey(),
    farmerId: text('farmer_id')
      .notNull()
      .references(() => farmers.id),
    periodFrom: text('period_from').notNull(),
    periodTo: text('period_to').notNull(),
    vegAmountPaise: integer('veg_amount_paise').notNull().default(0),
    advanceDeductedPaise: integer('advance_deducted_paise').notNull().default(0),
    saplingDeductedPaise: integer('sapling_deducted_paise').notNull().default(0),
    transportPaise: integer('transport_paise').notNull().default(0),
    netPaidPaise: integer('net_paid_paise').notNull().default(0),
    /** pending | partial | complete */
    status: text('status').notNull().default('pending'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [index('idx_settlements_farmer_id').on(t.farmerId)],
);

// ---------------------------------------------------------------------------
// audit_log
// ---------------------------------------------------------------------------
export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    tableName: text('table_name').notNull(),
    recordId: text('record_id').notNull(),
    /** insert | update | delete */
    action: text('action').notNull(),
    oldValue: text('old_value'),
    newValue: text('new_value'),
    timestamp: text('timestamp').notNull().default(now),
  },
  (t) => [
    index('idx_audit_table_name').on(t.tableName),
    index('idx_audit_record_id').on(t.recordId),
    index('idx_audit_timestamp').on(t.timestamp),
  ],
);

// ---------------------------------------------------------------------------
// app_meta  (key-value store: business profile, language pref, last backup, etc.)
// ---------------------------------------------------------------------------
export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
