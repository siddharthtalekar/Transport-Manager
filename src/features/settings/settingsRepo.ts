import { eq } from 'drizzle-orm';
import { db, sqlite } from '@/db/client';
import { recordAuditSync } from '@/db/audit';
import { vegetables } from '@/db/schema';
import { getMeta } from '@/utils/backup';
import { generateId } from '@/utils/uuid';

export interface BusinessProfile {
  name: string;
  phone: string;
  logoPath: string | null;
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
