// The only file that imports expo-sqlite (feature 003a rule A6). It uses the async API only
// (feature 003 rule S2): on the web, the sync API needs cross-origin isolation, which the
// app doesn't send. Lint blocks any call to a method whose name ends in "Sync".
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { SqlDatabase, SqlValue } from '@/data/db/sql';

const DATABASE_NAME = 'overcaffeinated.db';

/**
 * Opens the app's database and returns it as a `SqlDatabase`.
 *
 * Every operation goes through one promise queue (003a PD2). expo-sqlite can't run an
 * exclusive transaction on the web, so without the queue, two async calls could interleave
 * inside a transaction. `transaction()` holds the queue until it commits or rolls back.
 */
export async function openAppDatabase(): Promise<SqlDatabase> {
  const raw = await openDatabaseAsync(DATABASE_NAME);
  return createQueuedDatabase(raw);
}

function createQueuedDatabase(raw: SQLiteDatabase): SqlDatabase {
  // Each queued step waits for the previous one. The queue never rejects, so one failed
  // step doesn't block the steps after it.
  let queue: Promise<unknown> = Promise.resolve();
  const noop = () => undefined;

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.then(noop, noop);
    return result;
  }

  const direct = createDirectDatabase(raw);

  return {
    exec: (sql) => enqueue(() => direct.exec(sql)),
    run: (sql, params) => enqueue(() => direct.run(sql, params)),
    all: (sql, params) => enqueue(() => direct.all(sql, params)),
    get: (sql, params) => enqueue(() => direct.get(sql, params)),
    transaction: (fn) =>
      enqueue(async () => {
        await raw.execAsync('BEGIN');
        try {
          // Inside the transaction, `fn` gets the direct database. Calling the outer database
          // from inside `fn` would wait on the queue this transaction holds, so it would deadlock.
          await fn(direct);
          await raw.execAsync('COMMIT');
        } catch (error) {
          // If ROLLBACK itself fails, the original error is still the one to report.
          await raw.execAsync('ROLLBACK').catch(noop);
          throw error;
        }
      }),
  };
}

/** Runs each call straight on expo-sqlite, with no queue. Its `transaction` just runs `fn`. */
function createDirectDatabase(raw: SQLiteDatabase): SqlDatabase {
  const direct: SqlDatabase = {
    exec: (sql) => raw.execAsync(sql),
    run: async (sql, params) => {
      await raw.runAsync(sql, toBindParams(params));
    },
    all: <T>(sql: string, params?: readonly SqlValue[]) =>
      raw.getAllAsync<T>(sql, toBindParams(params)),
    get: <T>(sql: string, params?: readonly SqlValue[]) =>
      raw.getFirstAsync<T>(sql, toBindParams(params)),
    transaction: (fn) => fn(direct),
  };
  return direct;
}

/** Positional parameters, as a mutable array for expo-sqlite. */
function toBindParams(params: readonly SqlValue[] | undefined): SqlValue[] {
  return params ? [...params] : [];
}
