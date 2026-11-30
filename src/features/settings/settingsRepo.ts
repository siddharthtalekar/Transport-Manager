import { eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { recordAuditSync } from '@/db/audit';
import { markets, vegetables } from '@/db/schema';
import { getMeta } from '@/utils/backup';
import { generateId } from '@/utils/uuid';

export interface BusinessProfile {
  name: string;
  phone: string;
  vehicleNo: string;
  logoPath: string | null;
}

export interface MarketMasterItem {
  id: string;
  name: string;
  bhadaPerCratePaise: number;
  isActive: boolean;
}

export interface VegetableMasterItem {
  id: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  isActive: boolean;
}

export function getBusinessProfile(): BusinessProfile {
  return {
    name: getMeta('business_name') ?? '',
    phone: getMeta('business_phone') ?? '',
    vehicleNo: getMeta('business_vehicle_no') ?? '',
    logoPath: getMeta('business_logo'),
  };
}

export function saveBusinessProfile(profile: BusinessProfile): void {
  sqlite.withTransactionSync(() => {
    sqlite.runSync(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('business_name', ?)`, [
      profile.name.trim(),
    ]);
    sqlite.runSync(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('business_phone', ?)`, [
      profile.phone.trim(),
    ]);
    sqlite.runSync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('business_vehicle_no', ?)`,
      [profile.vehicleNo.trim().toUpperCase()],
    );
    if (profile.logoPath) {
      sqlite.runSync(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('business_logo', ?)`, [
        profile.logoPath,
      ]);
    } else {
      sqlite.runSync(`DELETE FROM app_meta WHERE key = 'business_logo'`);
    }
    recordAuditSync({
      tableName: 'app_meta',
      recordId: 'business_profile',
      action: 'update',
      newValue: profile,
    });
  });
}

export function saveLanguagePreference(lang: string): void {
  sqlite.runSync(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('app_language', ?)`, [lang]);
}

export function getLanguagePreference(): string | null {
  return getMeta('app_language');
}

export function listAllVegetables(): VegetableMasterItem[] {
  return db
    .select({
      id: vegetables.id,
      nameEn: vegetables.nameEn,
      nameMr: vegetables.nameMr,
      nameHi: vegetables.nameHi,
      isActive: vegetables.isActive,
    })
    .from(vegetables)
    .orderBy(vegetables.nameEn)
    .all();
}

export function createVegetable(input: {
  nameEn: string;
  nameMr: string;
  nameHi: string;
}): string {
  const id = generateId();
  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO vegetables (id, name_en, name_mr, name_hi, unit, is_active) VALUES (?, ?, ?, ?, 'crates', 1)`,
      [id, input.nameEn.trim(), input.nameMr.trim(), input.nameHi.trim()],
    );
    recordAuditSync({
      tableName: 'vegetables',
      recordId: id,
      action: 'insert',
      newValue: input,
    });
  });
  return id;
}

export function toggleVegetableActive(id: string, isActive: boolean): void {
  const existing = db.select().from(vegetables).where(eq(vegetables.id, id)).get();
  if (!existing) return;
  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE vegetables SET is_active = ? WHERE id = ?`, [isActive ? 1 : 0, id]);
    recordAuditSync({
      tableName: 'vegetables',
      recordId: id,
      action: 'update',
      oldValue: { isActive: existing.isActive },
      newValue: { isActive },
    });
  });
}

export function listMarkets(includeInactive = false): MarketMasterItem[] {
  const rows = includeInactive
    ? db.select().from(markets).orderBy(markets.name).all()
    : db
        .select()
        .from(markets)
        .where(eq(markets.isActive, true))
        .orderBy(markets.name)
        .all();

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    bhadaPerCratePaise: r.bhadaPerCratePaise,
    isActive: r.isActive,
  }));
}

export function createMarket(name: string, bhadaPerCratePaise = 0): string {
  const id = generateId();
  const safeBhada = Math.max(0, Math.round(bhadaPerCratePaise));
  sqlite.withTransactionSync(() => {
    sqlite.runSync(
      `INSERT INTO markets (id, name, bhada_per_crate_paise, is_active) VALUES (?, ?, ?, 1)`,
      [id, name.trim(), safeBhada],
    );
    recordAuditSync({
      tableName: 'markets',
      recordId: id,
      action: 'insert',
      newValue: { name: name.trim(), bhadaPerCratePaise: safeBhada },
    });
  });
  return id;
}

export function toggleMarketActive(id: string, isActive: boolean): void {
  const existing = db.select().from(markets).where(eq(markets.id, id)).get();
  if (!existing) return;
  sqlite.withTransactionSync(() => {
    sqlite.runSync(`UPDATE markets SET is_active = ? WHERE id = ?`, [isActive ? 1 : 0, id]);
    recordAuditSync({
      tableName: 'markets',
      recordId: id,
      action: 'update',
      oldValue: { isActive: existing.isActive },
      newValue: { isActive },
    });
  });
}

export function removeMarket(id: string): void {
  const existing = db.select().from(markets).where(eq(markets.id, id)).get();
  if (!existing) return;
  sqlite.withTransactionSync(() => {
    sqlite.runSync(`DELETE FROM markets WHERE id = ?`, [id]);
    recordAuditSync({
      tableName: 'markets',
      recordId: id,
      action: 'delete',
      oldValue: existing,
    });
  });
}
