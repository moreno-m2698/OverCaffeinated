// Migrations are never edited after they ship (feature rule S5). To change the schema, add a new
// migration at the end of the list instead.

import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import type { SqlDatabase } from '@/data/db/sql';
import type { Migration } from '@/data/types';

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'create-drinks',
    async up(tx) {
      await tx.exec(`
        CREATE TABLE drinks (
          id            TEXT PRIMARY KEY NOT NULL,
          name          TEXT NOT NULL,
          caffeine_mg   REAL NOT NULL,
          taken_at      INTEGER NOT NULL,
          preset_id     TEXT,
          serving_label TEXT,
          volume_ml     REAL,
          mg_per_100ml  REAL,
          created_at    INTEGER NOT NULL,
          updated_at    INTEGER NOT NULL,
          deleted_at    INTEGER
        );
        CREATE INDEX drinks_taken_at ON drinks (taken_at) WHERE deleted_at IS NULL;
      `);
    },
  },
  {
    version: 2,
    name: 'create-presets',
    async up(tx) {
      await tx.exec(`
        CREATE TABLE user_presets (
          id            TEXT PRIMARY KEY NOT NULL,
          name          TEXT NOT NULL,
          caffeine_mg   REAL NOT NULL,
          serving_label TEXT,
          volume_ml     REAL,
          mg_per_100ml  REAL,
          created_at    INTEGER NOT NULL,
          updated_at    INTEGER NOT NULL,
          deleted_at    INTEGER
        );
        CREATE INDEX user_presets_name ON user_presets (name) WHERE deleted_at IS NULL;
        CREATE TABLE hidden_builtin_presets (
          id          TEXT PRIMARY KEY NOT NULL,
          preset_id   TEXT NOT NULL,
          created_at  INTEGER NOT NULL,
          updated_at  INTEGER NOT NULL,
          deleted_at  INTEGER
        );
        CREATE UNIQUE INDEX hidden_builtin_presets_preset_id
          ON hidden_builtin_presets (preset_id) WHERE deleted_at IS NULL;
      `);
    },
  },
  {
    version: 3,
    name: 'create-settings',
    async up(tx) {
      // One row per setting, keyed by its name (004 D2). `value` holds JSON. No soft delete: a
      // setting is reset, never deleted (004 G3).
      await tx.exec(`
        CREATE TABLE settings (
          key         TEXT PRIMARY KEY NOT NULL,
          value       TEXT NOT NULL,
          updated_at  INTEGER NOT NULL
        );
      `);
    },
  },
];

/** Throws if a migration list isn't numbered 1, 2, 3, … in order with no gaps or duplicates. */
function checkMigrationList(migrations: readonly Migration[]): void {
  if (migrations.length === 0) {
    throw new Error('The migration list is empty. It needs at least migration 1.');
  }
  const seen = new Set<number>();
  migrations.forEach((migration, index) => {
    if (seen.has(migration.version)) {
      throw new Error(`Migration version ${migration.version} (${migration.name}) appears more than once.`);
    }
    seen.add(migration.version);
    const expected = index + 1;
    if (migration.version !== expected) {
      throw new Error(
        `Migration ${migration.name} has version ${migration.version}, but ${expected} was expected. Versions must start at 1 and count up by 1 with no gaps.`,
      );
    }
  });
}

async function readUserVersion(db: SqlDatabase): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  if (!row) {
    throw new Error('PRAGMA user_version returned no row.');
  }
  return row.user_version;
}

/**
 * Brings the database up to the latest migration (rule S5). Each pending migration runs in its own
 * transaction together with its `PRAGMA user_version` bump, so a failure leaves the database as it
 * was. Throws NewerDatabaseError, before changing anything, if the database is newer than the list (rule S7).
 */
export async function migrate(
  db: SqlDatabase,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<{ from: number; to: number }> {
  checkMigrationList(migrations);
  const latest = migrations.length;

  const from = await readUserVersion(db);
  if (from > latest) {
    throw new NewerDatabaseError(from, latest);
  }

  for (const migration of migrations) {
    if (migration.version <= from) {
      continue;
    }
    await db.transaction(async (tx) => {
      await migration.up(tx);
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }

  return { from, to: latest };
}
