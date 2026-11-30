// The settings repository (feature 004 rules G1–G3, decision D2). Settings are key-value rows in
// the `settings` table. Writes don't go through commitWrite, so they never bump the data version
// (004 PD2, G5).

import type { RepositoryDeps, SettingsRepository } from '@/data/types';
import { isValidSetting, settingsFromStored } from '@/domain/settings';
import type { ClockTime, InstantSettingKey, Settings } from '@/domain/types';

/** A row of the `settings` table, with snake_case columns. */
interface SettingRow {
  key: string;
  value: string;
}

const SETTING_KEYS: readonly (keyof Settings)[] = [
  'bedtime',
  'sleepMinutes',
  'sleepThresholdMg',
  'dailyLimitMg',
  'volumeUnit',
  'profile',
];

function isSettingKey(key: string): key is keyof Settings {
  return (SETTING_KEYS as readonly string[]).includes(key);
}

// 004 PD3: an upsert. A new row is inserted, and an existing row gets the new value and time.
const UPSERT_SQL = `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`;

/** Throws unless `value` is allowed for `key`, so nothing is written for a bad value (G2). */
function checkValue<K extends keyof Settings>(key: K, value: unknown): void {
  if (!isValidSetting(key, value)) {
    throw new Error(`Setting "${key}" can't be set to ${JSON.stringify(value) ?? String(value)}.`);
  }
}

/** Throws for a key that's saved alone; bedtime and sleep duration save together (004 D4). */
function checkInstantKey(key: string): void {
  if (key === 'bedtime' || key === 'sleepMinutes' || !isSettingKey(key)) {
    throw new Error(`Setting "${key}" can't be saved on its own. Use confirmSleep for bedtime and sleep duration.`);
  }
}

export function createSettingsRepository(deps: RepositoryDeps): SettingsRepository {
  // Upserts one setting on `db` (the database or a transaction's adapter), stamped with the clock.
  const upsert = (
    db: Pick<RepositoryDeps['db'], 'run'>,
    key: keyof Settings,
    value: unknown,
  ): Promise<void> => db.run(UPSERT_SQL, [key, JSON.stringify(value), deps.now()]);

  return {
    async get(): Promise<Settings> {
      const rows = await deps.db.all<SettingRow>('SELECT key, value FROM settings');
      const stored: Partial<Record<keyof Settings, unknown>> = {};
      for (const row of rows) {
        if (!isSettingKey(row.key)) {
          continue;
        }
        try {
          stored[row.key] = JSON.parse(row.value);
        } catch {
          // G2: unreadable JSON counts as invalid. Use the default, and leave the row in place.
          console.warn(`Ignoring unreadable stored setting "${row.key}"; using the default.`);
        }
      }
      return settingsFromStored(stored);
    },

    async set<K extends InstantSettingKey>(key: K, value: Settings[K]): Promise<void> {
      checkInstantKey(key);
      checkValue(key, value);
      await upsert(deps.db, key, value);
    },

    async confirmSleep(bedtime: ClockTime, sleepMinutes: number): Promise<void> {
      if (bedtime === null || !isValidSetting('bedtime', bedtime)) {
        throw new Error(`Setting "bedtime" can't be set to ${JSON.stringify(bedtime)}.`);
      }
      checkValue('sleepMinutes', sleepMinutes);
      await deps.db.transaction(async (tx) => {
        await upsert(tx, 'bedtime', bedtime);
        await upsert(tx, 'sleepMinutes', sleepMinutes);
      });
    },

    async clearBedtime(): Promise<void> {
      await upsert(deps.db, 'bedtime', null);
    },
  };
}
