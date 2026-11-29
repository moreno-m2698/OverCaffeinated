import { MIGRATIONS, migrate } from '@/data/db/migrations';
import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import type { SqlDatabase, SqlValue } from '@/data/db/sql';
import { createTestDatabase, type TestDatabase } from '@/data/db/testing/nodeSqliteDatabase';
import {
  readRows,
  readSchema,
  readUserTables,
  readUserVersion,
  type SchemaObject,
} from '@/data/db/testing/inspect';
import type { Migration } from '@/data/types';

const LATEST = MIGRATIONS.length;

interface Column {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
}

async function readColumns(db: SqlDatabase, table: string): Promise<Column[]> {
  const rows = await db.all<Column & { cid: number }>(`PRAGMA table_info("${table}")`);
  return rows.map(({ name, type, notnull, dflt_value, pk }) => ({ name, type, notnull, dflt_value, pk }));
}

interface IndexInfo {
  name: string;
  unique: number;
  origin: string;
  partial: number;
}

/** Indexes created by CREATE INDEX (origin 'c'), not the implicit primary-key indexes. */
async function readCreatedIndexes(db: SqlDatabase, table: string): Promise<IndexInfo[]> {
  const indexes = await db.all<IndexInfo>(`PRAGMA index_list("${table}")`);
  return indexes.filter((index) => index.origin === 'c');
}

const EXPECTED_DRINK_COLUMNS: Column[] = [
  { name: 'id', type: 'TEXT', notnull: 1, dflt_value: null, pk: 1 },
  { name: 'name', type: 'TEXT', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'caffeine_mg', type: 'REAL', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'taken_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'preset_id', type: 'TEXT', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'serving_label', type: 'TEXT', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'volume_ml', type: 'REAL', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'mg_per_100ml', type: 'REAL', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'created_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'updated_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'deleted_at', type: 'INTEGER', notnull: 0, dflt_value: null, pk: 0 },
];

const EXPECTED_USER_PRESET_COLUMNS: Column[] = [
  { name: 'id', type: 'TEXT', notnull: 1, dflt_value: null, pk: 1 },
  { name: 'name', type: 'TEXT', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'caffeine_mg', type: 'REAL', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'serving_label', type: 'TEXT', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'volume_ml', type: 'REAL', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'mg_per_100ml', type: 'REAL', notnull: 0, dflt_value: null, pk: 0 },
  { name: 'created_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'updated_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'deleted_at', type: 'INTEGER', notnull: 0, dflt_value: null, pk: 0 },
];

const EXPECTED_HIDDEN_COLUMNS: Column[] = [
  { name: 'id', type: 'TEXT', notnull: 1, dflt_value: null, pk: 1 },
  { name: 'preset_id', type: 'TEXT', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'created_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'updated_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'deleted_at', type: 'INTEGER', notnull: 0, dflt_value: null, pk: 0 },
];

const EXPECTED_SETTINGS_COLUMNS: Column[] = [
  { name: 'key', type: 'TEXT', notnull: 1, dflt_value: null, pk: 1 },
  { name: 'value', type: 'TEXT', notnull: 1, dflt_value: null, pk: 0 },
  { name: 'updated_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
];

const EXPECTED_TABLES = ['drinks', 'hidden_builtin_presets', 'settings', 'user_presets'];

/** Index SQL as SQLite stores it, so the partial and unique clauses are checked too. */
const EXPECTED_INDEX_SQL: Record<string, string> = {
  drinks_taken_at: 'CREATE INDEX drinks_taken_at ON drinks (taken_at) WHERE deleted_at IS NULL',
  user_presets_name: 'CREATE INDEX user_presets_name ON user_presets (name) WHERE deleted_at IS NULL',
  hidden_builtin_presets_preset_id:
    'CREATE UNIQUE INDEX hidden_builtin_presets_preset_id\n          ON hidden_builtin_presets (preset_id) WHERE deleted_at IS NULL',
};

async function expectLatestSchema(db: SqlDatabase): Promise<void> {
  expect(await readUserVersion(db)).toBe(LATEST);
  expect(await readUserTables(db)).toEqual(EXPECTED_TABLES);
  expect(await readColumns(db, 'drinks')).toEqual(EXPECTED_DRINK_COLUMNS);
  expect(await readColumns(db, 'user_presets')).toEqual(EXPECTED_USER_PRESET_COLUMNS);
  expect(await readColumns(db, 'hidden_builtin_presets')).toEqual(EXPECTED_HIDDEN_COLUMNS);
  expect(await readColumns(db, 'settings')).toEqual(EXPECTED_SETTINGS_COLUMNS);

  const indexes = [
    ...(await readCreatedIndexes(db, 'drinks')),
    ...(await readCreatedIndexes(db, 'user_presets')),
    ...(await readCreatedIndexes(db, 'hidden_builtin_presets')),
    ...(await readCreatedIndexes(db, 'settings')),
  ];
  expect(indexes.map((index) => index.name).sort()).toEqual(Object.keys(EXPECTED_INDEX_SQL).sort());

  const sqlRows = await db.all<{ name: string; sql: string }>(
    "SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL",
  );
  const sqlByName = Object.fromEntries(sqlRows.map((row) => [row.name, row.sql]));
  for (const [name, sql] of Object.entries(EXPECTED_INDEX_SQL)) {
    expect(sqlByName[name]).toBe(sql);
  }

  const hidden = await readCreatedIndexes(db, 'hidden_builtin_presets');
  expect(hidden).toEqual([expect.objectContaining({ name: 'hidden_builtin_presets_preset_id', unique: 1, partial: 1 })]);
  const drinks = await readCreatedIndexes(db, 'drinks');
  expect(drinks).toEqual([expect.objectContaining({ name: 'drinks_taken_at', unique: 0, partial: 1 })]);
  const presets = await readCreatedIndexes(db, 'user_presets');
  expect(presets).toEqual([expect.objectContaining({ name: 'user_presets_name', unique: 0, partial: 1 })]);
}

async function insertSampleDrinks(db: SqlDatabase): Promise<void> {
  const insert =
    'INSERT INTO drinks (id, name, caffeine_mg, taken_at, preset_id, serving_label, volume_ml, mg_per_100ml, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const rows: SqlValue[][] = [
    // A custom drink: every optional column is NULL.
    ['drink-custom', 'Custom shot', 75, 1_700_000_000_000, null, null, null, null, 1_700_000_000_000, 1_700_000_000_000, null],
    // A preset drink with a serving label and volume × concentration inputs.
    ['drink-preset', 'Cola', 34.08, 1_700_003_600_000, 'cola-can', '12 oz can', 355, 9.6, 1_700_003_600_000, 1_700_003_600_000, null],
    // A soft-deleted drink with a fractional amount.
    ['drink-deleted', 'Old tea', 47.5, 1_700_007_200_000, null, '16 oz mug', null, null, 1_700_007_200_000, 1_700_009_000_000, 1_700_009_000_000],
  ];
  for (const row of rows) {
    await db.run(insert, row);
  }
}

async function insertSamplePresets(db: SqlDatabase): Promise<void> {
  const insertUser =
    'INSERT INTO user_presets (id, name, caffeine_mg, serving_label, volume_ml, mg_per_100ml, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const userRows: SqlValue[][] = [
    // A live preset by caffeine amount, with a serving label.
    ['user-live', 'Morning shot', 150, 'shot', null, null, 1_700_000_000_000, 1_700_000_000_000, null],
    // A live preset by volume × concentration.
    ['user-volume', 'Cold brew', 180, '12 oz', 355, 50.7, 1_700_000_100_000, 1_700_000_100_000, null],
    // A soft-deleted preset.
    ['user-deleted', 'Retired mix', 40, null, null, null, 1_700_000_200_000, 1_700_000_300_000, 1_700_000_300_000],
  ];
  for (const row of userRows) {
    await db.run(insertUser, row);
  }

  const insertHidden =
    'INSERT INTO hidden_builtin_presets (id, preset_id, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?)';
  const hiddenRows: SqlValue[][] = [
    // A hidden built-in preset that's still hidden.
    ['hidden-live', 'espresso', 1_700_000_000_000, 1_700_000_000_000, null],
    // A built-in preset that was shown again.
    ['hidden-shown', 'cola', 1_700_000_100_000, 1_700_000_200_000, 1_700_000_200_000],
  ];
  for (const row of hiddenRows) {
    await db.run(insertHidden, row);
  }
}

/** A migration that does nothing, for testing the list checks. */
function noopMigration(version: number): Migration {
  return { version, name: `noop-${version}`, async up() {} };
}

describe('migrations (feature 003a T1)', () => {
  let db: TestDatabase;

  beforeEach(() => {
    db = createTestDatabase();
  });

  afterEach(async () => {
    await db.close();
  });

  test('003a-1 (feature 1): an empty database migrates to the latest version with the full schema', async () => {
    expect(await migrate(db)).toEqual({ from: 0, to: LATEST });
    await expectLatestSchema(db);
  });

  test('003a-1 (feature 1): a version-1 database with sample drinks keeps every drink unchanged and gains the version-2 tables', async () => {
    await migrate(db, MIGRATIONS.slice(0, 1));
    expect(await readUserVersion(db)).toBe(1);
    await insertSampleDrinks(db);
    const before = await readRows(db, 'drinks');
    expect(before).toHaveLength(3);

    expect(await migrate(db)).toEqual({ from: 1, to: LATEST });

    expect(await readRows(db, 'drinks')).toEqual(before);
    await expectLatestSchema(db);
  });

  // Starts at 0 for an empty database (covered by the empty test above too). Each older version
  // with rows is checked with its own sample rows: drinks from version 1, and presets from version 2
  // (the tables don't exist before their migrations).
  describe.each(Array.from({ length: LATEST }, (_, version) => version))(
    '003a-1 (feature 1): migrating from version %i',
    (from) => {
      test('keeps every row of every existing table unchanged and reaches the same schema as an empty database', async () => {
        const fresh = createTestDatabase();
        await migrate(fresh);
        const expectedSchema: SchemaObject[] = await readSchema(fresh);
        await fresh.close();

        if (from > 0) {
          await migrate(db, MIGRATIONS.slice(0, from));
        }
        if (from >= 1) {
          await insertSampleDrinks(db);
        }
        if (from >= 2) {
          await insertSamplePresets(db);
        }
        const tables = await readUserTables(db);
        const before = Object.fromEntries(
          await Promise.all(tables.map(async (table) => [table, await readRows(db, table)] as const)),
        );

        expect(await migrate(db)).toEqual({ from, to: LATEST });

        for (const table of tables) {
          expect(await readRows(db, table)).toEqual(before[table]);
        }
        expect(await readSchema(db)).toEqual(expectedSchema);
        await expectLatestSchema(db);
      });
    },
  );

  test('003a-2 (feature 2): a migration that throws partway leaves user_version and the schema as they were', async () => {
    await migrate(db);
    const schemaBefore = await readSchema(db);
    expect(await readUserVersion(db)).toBe(LATEST);

    const failing: Migration = {
      version: LATEST + 1,
      name: 'throwaway-failing',
      async up(tx) {
        await tx.exec('CREATE TABLE throwaway (id TEXT PRIMARY KEY NOT NULL)');
        throw new Error('simulated failure');
      },
    };

    await expect(migrate(db, [...MIGRATIONS, failing])).rejects.toThrow('simulated failure');

    expect(await readUserVersion(db)).toBe(LATEST);
    expect(await readSchema(db)).toEqual(schemaBefore);
    expect(await readUserTables(db)).not.toContain('throwaway');
  });

  test('003a-2 (feature 2): a failing first migration on an empty database leaves version 0 and no tables', async () => {
    const failing: Migration = {
      version: 1,
      name: 'first-failing',
      async up(tx) {
        await tx.exec('CREATE TABLE half_made (id TEXT PRIMARY KEY NOT NULL)');
        throw new Error('simulated failure');
      },
    };

    await expect(migrate(db, [failing])).rejects.toThrow('simulated failure');

    expect(await readUserVersion(db)).toBe(0);
    expect(await readUserTables(db)).toEqual([]);
  });

  test('003a-3 (feature 3): a database newer than the latest migration throws NewerDatabaseError and writes nothing', async () => {
    await migrate(db);
    await db.exec(`PRAGMA user_version = ${LATEST + 1}`);
    const schemaBefore = await readSchema(db);

    let caught: unknown;
    try {
      await migrate(db);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NewerDatabaseError);
    const error = caught as NewerDatabaseError;
    expect(error.name).toBe('NewerDatabaseError');
    expect(error.found).toBe(LATEST + 1);
    expect(error.latest).toBe(LATEST);
    expect(await readUserVersion(db)).toBe(LATEST + 1);
    expect(await readSchema(db)).toEqual(schemaBefore);
  });

  test('003a-1 (feature 1): running migrate on a current database is a no-op the second time', async () => {
    expect(await migrate(db)).toEqual({ from: 0, to: LATEST });
    const schemaBefore = await readSchema(db);

    expect(await migrate(db)).toEqual({ from: LATEST, to: LATEST });

    expect(await readUserVersion(db)).toBe(LATEST);
    expect(await readSchema(db)).toEqual(schemaBefore);
  });

  test('003a-1 (feature 1): the hidden-preset unique index allows a second row for a preset only after the first is soft-deleted', async () => {
    await migrate(db);
    const insert = 'INSERT INTO hidden_builtin_presets (id, preset_id, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?)';

    await db.run(insert, ['hidden-1', 'preset-a', 1, 1, null]);
    await expect(db.run(insert, ['hidden-2', 'preset-a', 2, 2, null])).rejects.toThrow(/UNIQUE constraint failed/);

    // A different preset is fine while the first is live.
    await db.run(insert, ['hidden-3', 'preset-b', 2, 2, null]);

    // Soft-deleting the live row frees the preset ID for a new live row.
    await db.run('UPDATE hidden_builtin_presets SET deleted_at = 5, updated_at = 5 WHERE id = ?', ['hidden-1']);
    await db.run(insert, ['hidden-2', 'preset-a', 6, 6, null]);

    // Soft-deleted rows never conflict with each other.
    await db.run(insert, ['hidden-4', 'preset-a', 7, 7, 7]);
    await db.run(insert, ['hidden-5', 'preset-a', 8, 8, 8]);

    const liveRows = await db.all<{ id: string }>(
      'SELECT id FROM hidden_builtin_presets WHERE deleted_at IS NULL AND preset_id = ? ORDER BY id',
      ['preset-a'],
    );
    expect(liveRows).toEqual([{ id: 'hidden-2' }]);
  });

  test.each([
    ['a gap', [noopMigration(1), noopMigration(3)]],
    ['a duplicate', [noopMigration(1), noopMigration(1)]],
    ['a list that does not start at 1', [noopMigration(2)]],
    ['an out-of-order list', [noopMigration(2), noopMigration(1)]],
    ['an empty list', []],
  ])('003a-1 (feature 1, S5): an invalid migration list with %s throws and changes nothing', async (_label, list) => {
    await expect(migrate(db, list)).rejects.toThrow();
    expect(await readUserVersion(db)).toBe(0);
    expect(await readUserTables(db)).toEqual([]);
  });
});
