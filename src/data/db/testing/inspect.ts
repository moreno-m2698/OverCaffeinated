// Test helpers that read a database's version, schema, and rows. Test-only (feature 003a PD1).

import type { SqlDatabase, SqlValue } from '@/data/db/sql';

export async function readUserVersion(db: SqlDatabase): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  if (!row) {
    throw new Error('PRAGMA user_version returned no row.');
  }
  return row.user_version;
}

export interface SchemaObject {
  type: string;
  name: string;
  tableName: string;
  sql: string | null;
}

/** Every object in sqlite_master (tables, indexes, and their SQL), sorted by type and name. */
export async function readSchema(db: SqlDatabase): Promise<SchemaObject[]> {
  const rows = await db.all<{ type: string; name: string; tbl_name: string; sql: string | null }>(
    'SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name',
  );
  return rows.map((row) => ({ type: row.type, name: row.name, tableName: row.tbl_name, sql: row.sql }));
}

/** Names of the user tables (not SQLite's own), sorted. */
export async function readUserTables(db: SqlDatabase): Promise<string[]> {
  const rows = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return rows.map((row) => row.name);
}

/** Every row of a table, in rowid order, with every column. */
export async function readRows(db: SqlDatabase, table: string): Promise<Record<string, SqlValue>[]> {
  return db.all<Record<string, SqlValue>>(`SELECT * FROM "${table}" ORDER BY rowid`);
}
