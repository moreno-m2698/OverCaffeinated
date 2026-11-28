// Contract: the small database interface migrations and repositories use (feature 003 spec,
// "Contracts"). The app implements it over expo-sqlite; tests implement it over node:sqlite.
// Written by the orchestrator. Read-only to subagents.

export type SqlValue = string | number | null;

export interface SqlDatabase {
  /** Runs one or more statements with no parameters and no result. */
  exec(sql: string): Promise<void>;
  /** Runs one statement with parameters and no result. */
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  /** Runs a query and returns every row. */
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  /** Runs a query and returns the first row, or null. */
  get<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  /**
   * Runs `fn` in one transaction. It commits if `fn` resolves and rolls back if it rejects,
   * then rethrows. Nothing else runs on the database until it finishes (003a PD2).
   */
  transaction(fn: (tx: SqlDatabase) => Promise<void>): Promise<void>;
}
