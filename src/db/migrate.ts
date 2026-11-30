import { sqlite } from './client';

/**
 * Run all pending SQLite migrations in order.
 * Called once at app startup before any screen renders.
 *
 * We use a hand-managed migration system (migration SQL files in /migrations/)
 * and track applied versions in the app_meta table.
 */
export async function runMigrations(): Promise<void> {
  // Ensure app_meta exists first (bootstrapping)
  sqlite.execSync(`
    CREATE TABLE IF NOT EXISTS app_meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Read current schema version
  const versionRow = sqlite.getFirstSync<{ value: string }>(
    `SELECT value FROM app_meta WHERE key = 'schema_version'`,
  );
  const currentVersion = versionRow ? parseInt(versionRow.value, 10) : 0;

  // Run each migration in order
  const migrations = getMigrations();
  for (const migration of migrations) {
    if (migration.version > currentVersion) {
      sqlite.withTransactionSync(() => {
        for (const statement of migration.sql) {
          sqlite.execSync(statement);
        }
        sqlite.runSync(
          `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('schema_version', ?)`,
          [String(migration.version)],
        );
      });
    }
  }
}

interface Migration {
  version: number;
  sql: string[];
}

/** All migrations in ascending version order. Add new ones at the bottom only. */
function getMigrations(): Migration[] {
  return [
    {
      version: 1,
      sql: [
        // farmers
        `CREATE TABLE IF NOT EXISTS farmers (
          id          TEXT PRIMARY KEY,
          name        TEXT NOT NULL,
          phone       TEXT NOT NULL DEFAULT '',
          village     TEXT NOT NULL DEFAULT '',
          address     TEXT NOT NULL DEFAULT '',
          photo_path  TEXT,
          notes       TEXT,
          is_deleted  INTEGER NOT NULL DEFAULT 0,
          created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_farmers_village    ON farmers(village)`,
        `CREATE INDEX IF NOT EXISTS idx_farmers_is_deleted ON farmers(is_deleted)`,

        // vegetables
        `CREATE TABLE IF NOT EXISTS vegetables (
          id       TEXT PRIMARY KEY,
          name_en  TEXT NOT NULL,
          name_mr  TEXT NOT NULL DEFAULT '',
          name_hi  TEXT NOT NULL DEFAULT '',
          unit     TEXT NOT NULL DEFAULT 'crates',
          is_active INTEGER NOT NULL DEFAULT 1
        )`,

        // sapling_types
        `CREATE TABLE IF NOT EXISTS sapling_types (
          id                   TEXT PRIMARY KEY,
          name                 TEXT NOT NULL,
          default_price_paise  INTEGER NOT NULL DEFAULT 0,
          is_active            INTEGER NOT NULL DEFAULT 1
        )`,

        // trips
        `CREATE TABLE IF NOT EXISTS trips (
          id          TEXT PRIMARY KEY,
          trip_date   TEXT NOT NULL,
          vehicle_no  TEXT NOT NULL DEFAULT '',
          driver      TEXT NOT NULL DEFAULT '',
          destination TEXT NOT NULL DEFAULT '',
          status      TEXT NOT NULL DEFAULT 'draft',
          is_deleted  INTEGER NOT NULL DEFAULT 0,
          created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_trips_trip_date ON trips(trip_date)`,
        `CREATE INDEX IF NOT EXISTS idx_trips_status    ON trips(status)`,

        // trip_items
        `CREATE TABLE IF NOT EXISTS trip_items (
          id                  TEXT PRIMARY KEY,
          trip_id             TEXT NOT NULL REFERENCES trips(id),
          farmer_id           TEXT NOT NULL REFERENCES farmers(id),
          vegetable_id        TEXT NOT NULL REFERENCES vegetables(id),
          crates              INTEGER NOT NULL DEFAULT 0,
          rate_per_crate_paise INTEGER NOT NULL DEFAULT 0,
          amount_paise        INTEGER NOT NULL DEFAULT 0
        )`,
        `CREATE INDEX IF NOT EXISTS idx_trip_items_trip_id    ON trip_items(trip_id)`,
        `CREATE INDEX IF NOT EXISTS idx_trip_items_farmer_id  ON trip_items(farmer_id)`,

        // payments
        `CREATE TABLE IF NOT EXISTS payments (
          id           TEXT PRIMARY KEY,
          farmer_id    TEXT NOT NULL REFERENCES farmers(id),
          type         TEXT NOT NULL,
          amount_paise INTEGER NOT NULL,
          mode         TEXT NOT NULL DEFAULT 'cash',
          pay_date     TEXT NOT NULL,
          note         TEXT,
          is_deleted   INTEGER NOT NULL DEFAULT 0,
          created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_payments_farmer_id ON payments(farmer_id)`,
        `CREATE INDEX IF NOT EXISTS idx_payments_pay_date  ON payments(pay_date)`,
        `CREATE INDEX IF NOT EXISTS idx_payments_type      ON payments(type)`,

        // sapling_distributions
        `CREATE TABLE IF NOT EXISTS sapling_distributions (
          id                   TEXT PRIMARY KEY,
          farmer_id            TEXT NOT NULL REFERENCES farmers(id),
          sapling_type_id      TEXT NOT NULL REFERENCES sapling_types(id),
          quantity             INTEGER NOT NULL,
          price_per_unit_paise INTEGER NOT NULL,
          total_paise          INTEGER NOT NULL,
          dist_date            TEXT NOT NULL,
          photo_path           TEXT,
          paid_in_cash         INTEGER NOT NULL DEFAULT 0,
          is_deleted           INTEGER NOT NULL DEFAULT 0
        )`,
        `CREATE INDEX IF NOT EXISTS idx_sapling_dist_farmer_id ON sapling_distributions(farmer_id)`,
        `CREATE INDEX IF NOT EXISTS idx_sapling_dist_dist_date ON sapling_distributions(dist_date)`,

        // settlements
        `CREATE TABLE IF NOT EXISTS settlements (
          id                      TEXT PRIMARY KEY,
          farmer_id               TEXT NOT NULL REFERENCES farmers(id),
          period_from             TEXT NOT NULL,
          period_to               TEXT NOT NULL,
          veg_amount_paise        INTEGER NOT NULL DEFAULT 0,
          advance_deducted_paise  INTEGER NOT NULL DEFAULT 0,
          sapling_deducted_paise  INTEGER NOT NULL DEFAULT 0,
          transport_paise         INTEGER NOT NULL DEFAULT 0,
          net_paid_paise          INTEGER NOT NULL DEFAULT 0,
          status                  TEXT NOT NULL DEFAULT 'pending',
          created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_settlements_farmer_id ON settlements(farmer_id)`,

        // audit_log
        `CREATE TABLE IF NOT EXISTS audit_log (
          id          TEXT PRIMARY KEY,
          table_name  TEXT NOT NULL,
          record_id   TEXT NOT NULL,
          action      TEXT NOT NULL,
          old_value   TEXT,
          new_value   TEXT,
          timestamp   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        )`,
        `CREATE INDEX IF NOT EXISTS idx_audit_table_name ON audit_log(table_name)`,
        `CREATE INDEX IF NOT EXISTS idx_audit_record_id  ON audit_log(record_id)`,
        `CREATE INDEX IF NOT EXISTS idx_audit_timestamp  ON audit_log(timestamp)`,

        // Seed default vegetables
        `INSERT OR IGNORE INTO vegetables (id, name_en, name_mr, name_hi, unit) VALUES
          ('veg-001', 'Tomato',     'टोमॅटो',    'टमाटर',   'crates'),
          ('veg-002', 'Onion',      'कांदा',     'प्याज',   'crates'),
          ('veg-003', 'Potato',     'बटाटा',     'आलू',     'crates'),
          ('veg-004', 'Cabbage',    'कोबी',      'पत्तागोभी','crates'),
          ('veg-005', 'Cauliflower','फुलकोबी',   'फूलगोभी', 'crates'),
          ('veg-006', 'Brinjal',    'वांगी',     'बैंगन',   'crates'),
          ('veg-007', 'Bitter Gourd','कारले',    'करेला',   'crates'),
          ('veg-008', 'Lady Finger','भेंडी',     'भिंडी',   'crates')
        `,

        // Seed default sapling types
        `INSERT OR IGNORE INTO sapling_types (id, name, default_price_paise) VALUES
          ('sap-001', 'Tomato Sapling',     300),
          ('sap-002', 'Cabbage Sapling',    200),
          ('sap-003', 'Cauliflower Sapling',250),
          ('sap-004', 'Brinjal Sapling',    200)
        `,
      ],
    },
    {
      version: 2,
      sql: [
        `ALTER TABLE trip_items ADD COLUMN bhada_per_crate_paise INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE trip_items ADD COLUMN bhada_paise INTEGER NOT NULL DEFAULT 0`,
      ],
    },
    {
      version: 3,
      sql: [
        `CREATE TABLE IF NOT EXISTS markets (
          id        TEXT PRIMARY KEY,
          name      TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1
        )`,
        `INSERT OR IGNORE INTO markets (id, name) VALUES
          ('mkt-001', 'Pune Market'),
          ('mkt-002', 'Nashik Market'),
          ('mkt-003', 'Mumbai Vashi')
        `,
      ],
    },
    {
      version: 4,
      sql: [
        `ALTER TABLE trip_items ADD COLUMN big_crates INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE trip_items ADD COLUMN small_crates INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE trip_items ADD COLUMN small_rate_per_crate_paise INTEGER NOT NULL DEFAULT 0`,
        `UPDATE trip_items SET big_crates = crates WHERE big_crates = 0 AND crates > 0`,
      ],
    },
    {
      version: 5,
      sql: [
        `ALTER TABLE markets ADD COLUMN bhada_per_crate_paise INTEGER NOT NULL DEFAULT 0`,
        `ALTER TABLE trips ADD COLUMN default_bhada_per_crate_paise INTEGER NOT NULL DEFAULT 0`,
      ],
    },
  ];
}
