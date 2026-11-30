// Settings repository tests (feature 004 acceptance criteria 2, 3, and 5, rules G1–G3, G5). They
// run only in jest-expo's Node project, because they use node:sqlite (003a PD1).

import { migrate } from '@/data/db/migrations';
import type { SqlDatabase } from '@/data/db/sql';
import { readRows } from '@/data/db/testing/inspect';
import { createTestDatabase, type TestDatabase } from '@/data/db/testing/nodeSqliteDatabase';
import { createSettingsRepository } from '@/data/settings';
import type { RepositoryDeps, SettingsRepository } from '@/data/types';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import type { InstantSettingKey, Settings } from '@/domain/types';

const BASE = 1_800_000_000_000;

let db: TestDatabase;
let clock: number;
let onWrite: jest.Mock;
let repo: SettingsRepository;

/** Calls `set` with a value the type doesn't allow, the way a bad caller would. */
function setUnchecked(key: string, value: unknown): Promise<void> {
  const untyped = repo.set as unknown as (key: string, value: unknown) => Promise<void>;
  return untyped(key, value);
}

/** Inserts a raw row, as a manual edit or an old bug could leave it. */
async function insertRaw(key: string, value: string): Promise<void> {
  await db.run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [key, value, 1]);
}

beforeEach(async () => {
  db = createTestDatabase();
  await migrate(db);
  clock = BASE;
  onWrite = jest.fn();
  repo = createSettingsRepository(makeDeps(db));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  jest.restoreAllMocks();
  await db.close();
});

function makeDeps(database: SqlDatabase): RepositoryDeps {
  return {
    db: database,
    now: () => clock,
    uuid: () => 'unused',
    onWrite,
  };
}

describe('settings repository', () => {
  it('004-2 (G2): an empty table gives the defaults', async () => {
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
    expect(await readRows(db, 'settings')).toEqual([]);
  });

  it('004-2 (G1, G2): each instant setting round-trips through set and get, including null', async () => {
    const cases: { [K in InstantSettingKey]: Settings[K][] } = {
      sleepThresholdMg: [5, 40, 150],
      dailyLimitMg: [50, 400, 1000],
      volumeUnit: ['ml', 'floz', null],
      profile: ['faster', 'average', 'slower'],
    };
    for (const [key, values] of Object.entries(cases) as [InstantSettingKey, unknown[]][]) {
      for (const value of values) {
        await repo.set(key, value as never);
        expect((await repo.get())[key]).toEqual(value);
      }
    }
  });

  it('004-2 (G2): confirmSleep and clearBedtime round-trip bedtime and duration', async () => {
    await repo.confirmSleep({ hour: 22, minute: 30 }, 480);
    expect(await repo.get()).toEqual({ ...DEFAULT_SETTINGS, bedtime: { hour: 22, minute: 30 }, sleepMinutes: 480 });

    await repo.clearBedtime();
    expect(await repo.get()).toEqual({ ...DEFAULT_SETTINGS, bedtime: null, sleepMinutes: 480 });
  });

  it('004-2 (G3): set back to the default stores the default value', async () => {
    await repo.set('dailyLimitMg', 600);
    await repo.set('dailyLimitMg', DEFAULT_SETTINGS.dailyLimitMg);
    expect((await repo.get()).dailyLimitMg).toBe(DEFAULT_SETTINGS.dailyLimitMg);
  });

  it('004-2 (G2): invalid instant values throw and store nothing', async () => {
    await expect(repo.set('sleepThresholdMg', 7)).rejects.toThrow('sleepThresholdMg');
    await expect(repo.set('sleepThresholdMg', 155)).rejects.toThrow();
    await expect(repo.set('dailyLimitMg', 1010)).rejects.toThrow();
    await expect(repo.set('dailyLimitMg', 60)).rejects.toThrow();
    await expect(setUnchecked('volumeUnit', 'cups')).rejects.toThrow('volumeUnit');
    await expect(repo.set('profile', 'fast' as Settings['profile'])).rejects.toThrow('profile');
    await expect(repo.set('profile', 'toString' as Settings['profile'])).rejects.toThrow('profile');
    await expect(repo.set('profile', null as unknown as Settings['profile'])).rejects.toThrow('profile');
    await expect(setUnchecked('unknownKey', 1)).rejects.toThrow('unknownKey');
    expect(await readRows(db, 'settings')).toEqual([]);
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('004-2 (G2): set refuses bedtime and sleep duration, which save only through confirmSleep', async () => {
    await expect(setUnchecked('bedtime', { hour: 7, minute: 0 })).rejects.toThrow('confirmSleep');
    await expect(setUnchecked('sleepMinutes', 480)).rejects.toThrow('confirmSleep');
    expect(await readRows(db, 'settings')).toEqual([]);
  });

  it('004-2 (G2): confirmSleep rejects an off-step bedtime, an off-range duration, or a null bedtime, and stores nothing', async () => {
    await expect(repo.confirmSleep({ hour: 7, minute: 3 }, 480)).rejects.toThrow('bedtime');
    await expect(repo.confirmSleep({ hour: 24, minute: 0 }, 480)).rejects.toThrow('bedtime');
    await expect(repo.confirmSleep(null as never, 480)).rejects.toThrow('bedtime');
    await expect(repo.confirmSleep({ hour: 7, minute: 0 }, 482)).rejects.toThrow('sleepMinutes');
    await expect(repo.confirmSleep({ hour: 7, minute: 0 }, 1445)).rejects.toThrow('sleepMinutes');
    await expect(repo.confirmSleep({ hour: 7, minute: 0 }, -5)).rejects.toThrow('sleepMinutes');

    expect(await readRows(db, 'settings')).toEqual([]);
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('004-2 (G2): a bad duration leaves an existing bedtime and duration as they were', async () => {
    await repo.confirmSleep({ hour: 23, minute: 0 }, 360);
    const before = await readRows(db, 'settings');

    await expect(repo.confirmSleep({ hour: 1, minute: 0 }, 482)).rejects.toThrow();

    expect(await readRows(db, 'settings')).toEqual(before);
  });

  it('004-2 (G5): confirmSleep stores both rows in one transaction, so a failed second write stores neither', async () => {
    // Fail the duration write, the second statement inside the transaction.
    const failingDb: SqlDatabase = {
      ...db,
      transaction: (fn) =>
        db.transaction((tx) =>
          fn({
            ...tx,
            run: async (sql, params) => {
              if (params?.[0] === 'sleepMinutes') {
                throw new Error('disk full');
              }
              return tx.run(sql, params);
            },
            transaction: tx.transaction,
          }),
        ),
    };
    const failingRepo = createSettingsRepository(makeDeps(failingDb));

    await expect(failingRepo.confirmSleep({ hour: 22, minute: 30 }, 480)).rejects.toThrow('disk full');

    expect(await readRows(db, 'settings')).toEqual([]);
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('004-2 (G2): clearBedtime keeps the sleep duration', async () => {
    await repo.confirmSleep({ hour: 22, minute: 30 }, 300);
    await repo.clearBedtime();

    const settings = await repo.get();
    expect(settings.bedtime).toBeNull();
    expect(settings.sleepMinutes).toBe(300);
  });

  it('004-2 (G2): a stored value that is not valid JSON warns, uses the default, and is not deleted', async () => {
    await insertRaw('sleepThresholdMg', 'not json');

    expect((await repo.get()).sleepThresholdMg).toBe(DEFAULT_SETTINGS.sleepThresholdMg);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('sleepThresholdMg'));
    expect(await readRows(db, 'settings')).toEqual([
      { key: 'sleepThresholdMg', value: 'not json', updated_at: 1 },
    ]);
  });

  it('004-2 (G2): stored values out of range or off the step warn, use the default, and are not deleted', async () => {
    await insertRaw('sleepThresholdMg', '999');
    await insertRaw('dailyLimitMg', '1010');
    await insertRaw('volumeUnit', '"cups"');
    await insertRaw('sleepMinutes', '482');
    await insertRaw('bedtime', '{"hour":7,"minute":3}');
    const before = await readRows(db, 'settings');

    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
    expect(console.warn).toHaveBeenCalledTimes(5);
    expect(await readRows(db, 'settings')).toEqual(before);
  });

  it('007 M6 (G1, G2): a stored profile survives reopening the repository', async () => {
    await repo.set('profile', 'slower');
    expect(await readRows(db, 'settings')).toEqual([
      { key: 'profile', value: '"slower"', updated_at: BASE },
    ]);

    // A new repository over the same database stands in for reopening the app.
    const reopened = createSettingsRepository(makeDeps(db));
    expect((await reopened.get()).profile).toBe('slower');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('007 M6 (G2): an invalid stored profile falls back to average with a warning, and the row is kept', async () => {
    await insertRaw('profile', '"fast"');
    const before = await readRows(db, 'settings');

    expect((await repo.get()).profile).toBe('average');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('profile'));
    expect(await readRows(db, 'settings')).toEqual(before);
  });

  it('004-2 (G2): a stored bedtime off the 5-minute step falls back to Not set', async () => {
    await insertRaw('bedtime', '{"hour":7,"minute":3}');
    expect((await repo.get()).bedtime).toBeNull();
  });

  it('004-2 (G2): a valid stored value is used, and a missing key gets its default', async () => {
    await insertRaw('sleepThresholdMg', '45');
    const settings = await repo.get();
    expect(settings.sleepThresholdMg).toBe(45);
    expect(settings.dailyLimitMg).toBe(DEFAULT_SETTINGS.dailyLimitMg);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('004-2 (G1): every write stamps updated_at with the current time, and each write changes it', async () => {
    clock = BASE;
    await repo.set('sleepThresholdMg', 20);
    expect(await readRows(db, 'settings')).toEqual([
      { key: 'sleepThresholdMg', value: '20', updated_at: BASE },
    ]);

    clock = BASE + 1000;
    await repo.set('sleepThresholdMg', 25);
    expect(await readRows(db, 'settings')).toEqual([
      { key: 'sleepThresholdMg', value: '25', updated_at: BASE + 1000 },
    ]);

    clock = BASE + 2000;
    await repo.confirmSleep({ hour: 6, minute: 0 }, 420);
    const rows = await readRows(db, 'settings');
    // Rows come back in insertion order. An upsert keeps an existing row's place.
    expect(rows).toEqual([
      { key: 'sleepThresholdMg', value: '25', updated_at: BASE + 1000 },
      { key: 'bedtime', value: '{"hour":6,"minute":0}', updated_at: BASE + 2000 },
      { key: 'sleepMinutes', value: '420', updated_at: BASE + 2000 },
    ]);

    clock = BASE + 3000;
    await repo.clearBedtime();
    expect((await readRows(db, 'settings')).find((row) => row.key === 'bedtime')).toEqual({
      key: 'bedtime',
      value: 'null',
      updated_at: BASE + 3000,
    });
  });

  it('004-2 (G5): settings writes never call onWrite, so they never bump the data version', async () => {
    await repo.set('volumeUnit', 'floz');
    await repo.set('sleepThresholdMg', 30);
    await repo.confirmSleep({ hour: 22, minute: 0 }, 480);
    await repo.clearBedtime();
    await expect(repo.set('dailyLimitMg', 5)).rejects.toThrow();

    expect(onWrite).not.toHaveBeenCalled();
  });
});
