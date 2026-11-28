// Test-only SqlDatabase over Node.js's built-in node:sqlite (feature 003a PD1). Nothing in the app
// imports this file. It wraps the synchronous API in Promises and runs one call at a time, the same
// way the expo-sqlite adapter does (PD2).

import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlValue } from '@/data/db/sql';

export interface TestDatabase extends SqlDatabase {
  /** Closes the in-memory database. */
  close(): Promise<void>;
}

type Schedule = <T>(work: () => T | Promise<T>) => Promise<T>;
type TransactionFn = (fn: (tx: SqlDatabase) => Promise<void>) => Promise<void>;

/** Creates an empty in-memory database. Each test should create its own. */
export function createTestDatabase(): TestDatabase {
  const native = new DatabaseSync(':memory:');

  // Calls run one after another. A transaction holds the queue until it commits or rolls back.
  let queue: Promise<unknown> = Promise.resolve();
  const queued: Schedule = <T>(work: () => T | Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  };
  // The transaction's own adapter runs right away, because the transaction already holds the queue.
  const immediate: Schedule = (work) => Promise.resolve().then(work);

  const makeAdapter = (schedule: Schedule, transaction: TransactionFn): SqlDatabase => ({
    exec: (sql: string) =>
      schedule(() => {
        native.exec(sql);
      }),
    run: (sql: string, params: readonly SqlValue[] = []) =>
      schedule(() => {
        native.prepare(sql).run(...params);
      }),
    all: <T>(sql: string, params: readonly SqlValue[] = []) =>
      schedule(() => native.prepare(sql).all(...params).map((row) => ({ ...row }) as T)),
    get: <T>(sql: string, params: readonly SqlValue[] = []) =>
      schedule(() => {
        const row = native.prepare(sql).get(...params);
        return row ? ({ ...row } as T) : null;
      }),
    transaction,
  });

  // A nested transaction() on the transaction's adapter just runs fn. There's no nested BEGIN.
  const txAdapter: SqlDatabase = makeAdapter(immediate, (fn) => fn(txAdapter));

  // Don't call transaction() on the outer database from inside fn. It waits for the queue, which the
  // transaction is holding, so it never finishes. Use the tx argument instead.
  const rootTransaction: TransactionFn = (fn) =>
    queued(async () => {
      native.exec('BEGIN');
      try {
        await fn(txAdapter);
        native.exec('COMMIT');
      } catch (error) {
        native.exec('ROLLBACK');
        throw error;
      }
    });

  const root = makeAdapter(queued, rootTransaction);
  return {
    ...root,
    close: () =>
      queued(() => {
        native.close();
      }),
  };
}
