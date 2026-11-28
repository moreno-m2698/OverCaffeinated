// Drink repository tests (feature 003a acceptance criteria 4–8, and the drink side of 5). They run
// only in jest-expo's Node project, because they use node:sqlite (003a PD1).

import { migrate } from '@/data/db/migrations';
import { readRows } from '@/data/db/testing/inspect';
import { createTestDatabase, type TestDatabase } from '@/data/db/testing/nodeSqliteDatabase';
import { createRepositories } from '@/data/repositories';
import type { DrinkEntry, NewDrink } from '@/data/types';

const DAY = 24 * 60 * 60 * 1000;
const BASE = 1_800_000_000_000;

let db: TestDatabase;
let clock: number;
let uuidCount: number;
let writes: number;
let repos: ReturnType<typeof createRepositories>;

beforeEach(async () => {
  db = createTestDatabase();
  await migrate(db);
  clock = BASE;
  uuidCount = 0;
  writes = 0;
  repos = createRepositories({
    db,
    now: () => clock,
    uuid: () => `drink-${++uuidCount}`,
    onWrite: () => {
      writes += 1;
    },
  });
});

afterEach(async () => {
  await db.close();
});

/** Adds a total-form drink and returns it. */
function addTotal(overrides: Partial<{ name: string; takenAt: number; presetId: string | null; caffeineMg: number }> = {}) {
  return repos.drinks.add({
    name: 'Coffee',
    takenAt: BASE,
    caffeineMg: 95,
    ...overrides,
  });
}

describe('drinks', () => {
  it('003a-4 (feature 4): softDelete hides a drink from reads but keeps the row, and restore brings it back; both change updated_at', async () => {
    const drink = await addTotal();
    const range = { start: BASE - DAY, end: BASE + DAY };

    clock = BASE + 1000;
    await repos.drinks.softDelete(drink.id);

    expect(await repos.drinks.listInRange(range)).toEqual([]);
    const afterDelete = await readRows(db, 'drinks');
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0]).toMatchObject({ id: drink.id, deleted_at: BASE + 1000, updated_at: BASE + 1000 });

    clock = BASE + 2000;
    await repos.drinks.restore(drink.id);

    const restored = await repos.drinks.listInRange(range);
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ id: drink.id, deletedAt: null, updatedAt: BASE + 2000 });
    const afterRestore = await readRows(db, 'drinks');
    expect(afterRestore[0]).toMatchObject({ deleted_at: null, updated_at: BASE + 2000 });
  });

  it('003a-5 (feature 5): rejects an empty or whitespace-only name, naming the field', async () => {
    await expect(addTotal({ name: '' })).rejects.toThrow(/name/);
    await expect(addTotal({ name: '   ' })).rejects.toThrow(/name/);
  });

  it('003a-5 (feature 5): rejects a 61-character name, naming the field', async () => {
    await expect(addTotal({ name: 'a'.repeat(61) })).rejects.toThrow(/name/);
    expect(await addTotal({ name: 'a'.repeat(60) })).toMatchObject({ name: 'a'.repeat(60) });
  });

  it('003a-5 (feature 5): rejects a 41-character serving label, naming the field', async () => {
    await expect(
      repos.drinks.add({ name: 'Tea', takenAt: BASE, caffeineMg: 47, servingLabel: 'x'.repeat(41) }),
    ).rejects.toThrow(/servingLabel/);
  });

  it.each([0, -1, NaN, Infinity])('003a-5 (feature 5): rejects caffeineMg %p, naming the field', async (mg) => {
    await expect(addTotal({ caffeineMg: mg })).rejects.toThrow(/caffeineMg/);
  });

  it('003a-5 (feature 5): rejects a non-integer takenAt, naming the field', async () => {
    await expect(addTotal({ takenAt: BASE + 0.5 })).rejects.toThrow(/takenAt/);
    await expect(addTotal({ takenAt: NaN })).rejects.toThrow(/takenAt/);
  });

  it.each([0, -5])('003a-5 (feature 5): rejects volumeMl %p, naming the field', async (volumeMl) => {
    await expect(
      repos.drinks.add({ name: 'Tea', takenAt: BASE, volumeMl, mgPer100ml: 30 }),
    ).rejects.toThrow(/volumeMl/);
  });

  it.each([0, -1])('003a-5 (feature 5): rejects mgPer100ml %p, naming the field', async (mgPer100ml) => {
    await expect(
      repos.drinks.add({ name: 'Tea', takenAt: BASE, volumeMl: 250, mgPer100ml }),
    ).rejects.toThrow(/mgPer100ml/);
  });

  it('003a-5 (feature 5): accepts a 5,000 mg drink', async () => {
    const drink = await addTotal({ caffeineMg: 5000 });
    expect(drink.caffeineMg).toBe(5000);
  });

  it('003a-5 (feature 5): stores 16 fl oz (473.176 mL) at 33.81 mg per 100 mL as about 160 mg', async () => {
    const drink = await repos.drinks.add({
      name: 'Brewed coffee',
      takenAt: BASE,
      volumeMl: 473.176,
      mgPer100ml: 33.81,
    });
    expect(drink.caffeineMg).toBeCloseTo(160, 0);
    expect(drink.volumeMl).toBe(473.176);
    expect(drink.mgPer100ml).toBe(33.81);
    const [row] = await readRows(db, 'drinks');
    expect(row?.caffeine_mg).toBeCloseTo(160, 0);
  });

  it('003a-5 (feature 5): stores 250 mL at 32 mg per 100 mL as 80 mg', async () => {
    const drink = await repos.drinks.add({ name: 'Tea', takenAt: BASE, volumeMl: 250, mgPer100ml: 32 });
    expect(drink.caffeineMg).toBeCloseTo(80, 9);
  });

  it('003a-5 (feature 5): trims the name and stores an empty serving label as null', async () => {
    const drink = await repos.drinks.add({
      name: '  Green tea \n',
      takenAt: BASE,
      caffeineMg: 28,
      servingLabel: '   ',
    });
    expect(drink.name).toBe('Green tea');
    expect(drink.servingLabel).toBeNull();
    const [row] = await readRows(db, 'drinks');
    expect(row).toMatchObject({ name: 'Green tea', serving_label: null });
  });

  it('003a-6 (feature 6): listInRange includes start, excludes end, orders by takenAt then createdAt, and skips deleted drinks', async () => {
    const start = BASE;
    const end = BASE + 1000;
    const add = async (name: string, takenAt: number) => {
      clock += 1;
      return repos.drinks.add({ name, takenAt, caffeineMg: 10 });
    };
    await add('before', start - 1);
    await add('start', start);
    await add('mid', start + 500);
    await add('mid-later-created', start + 500);
    const deleted = await add('deleted', start + 200);
    await add('last', end - 1);
    await add('end', end);
    await repos.drinks.softDelete(deleted.id);

    const names = (drinks: DrinkEntry[]) => drinks.map((drink) => drink.name);
    expect(names(await repos.drinks.listInRange({ start, end }))).toEqual([
      'start',
      'mid',
      'mid-later-created',
      'last',
    ]);
  });

  it('003a-7 (A1): recentPresetIds returns distinct presets by latest use, newest first', async () => {
    await addTotal({ name: 'A', presetId: 'a', takenAt: BASE - 2 * DAY });
    await addTotal({ name: 'B', presetId: 'b', takenAt: BASE - DAY });
    await addTotal({ name: 'A again', presetId: 'a', takenAt: BASE });

    expect(await repos.drinks.recentPresetIds(BASE - 30 * DAY, 10)).toEqual(['a', 'b']);
  });

  it('003a-7 (A1): recentPresetIds matches the spec example: A today, B yesterday, A two days ago, C 31 days ago gives [A, B] since 30 days ago', async () => {
    await addTotal({ name: 'A', presetId: 'A', takenAt: BASE });
    await addTotal({ name: 'B', presetId: 'B', takenAt: BASE - DAY });
    await addTotal({ name: 'A', presetId: 'A', takenAt: BASE - 2 * DAY });
    await addTotal({ name: 'C', presetId: 'C', takenAt: BASE - 31 * DAY });

    expect(await repos.drinks.recentPresetIds(BASE - 30 * DAY, 5)).toEqual(['A', 'B']);
  });

  it('003a-7 (A1): recentPresetIds respects the limit', async () => {
    await addTotal({ presetId: 'p1', takenAt: BASE - 3 * DAY });
    await addTotal({ presetId: 'p2', takenAt: BASE - 2 * DAY });
    await addTotal({ presetId: 'p3', takenAt: BASE - DAY });

    expect(await repos.drinks.recentPresetIds(BASE - 30 * DAY, 2)).toEqual(['p3', 'p2']);
    await expect(repos.drinks.recentPresetIds(BASE - 30 * DAY, 0)).rejects.toThrow(/limit/);
  });

  it('003a-7 (A1): recentPresetIds ignores deleted drinks and drinks without a preset', async () => {
    const deleted = await addTotal({ presetId: 'gone', takenAt: BASE });
    await repos.drinks.softDelete(deleted.id);
    await addTotal({ presetId: null, takenAt: BASE });
    await addTotal({ takenAt: BASE });
    await addTotal({ presetId: 'kept', takenAt: BASE - DAY });

    expect(await repos.drinks.recentPresetIds(BASE - 30 * DAY, 10)).toEqual(['kept']);
  });

  it('003a-8 (A1): logAgain copies every field except id, takenAt, and the timestamps, and leaves the original unchanged', async () => {
    const original = await repos.drinks.add({
      name: 'Brewed coffee',
      takenAt: BASE - DAY,
      presetId: 'brewed',
      servingLabel: '16 oz mug',
      volumeMl: 473.176,
      mgPer100ml: 33.81,
    });
    const before = (await readRows(db, 'drinks')).find((row) => row.id === original.id);

    clock = BASE + 5000;
    const copy = await repos.drinks.logAgain(original.id, BASE + 4000);

    expect(copy.id).not.toBe(original.id);
    expect(copy).toMatchObject({
      name: 'Brewed coffee',
      caffeineMg: original.caffeineMg,
      presetId: 'brewed',
      servingLabel: '16 oz mug',
      volumeMl: 473.176,
      mgPer100ml: 33.81,
      takenAt: BASE + 4000,
      createdAt: BASE + 5000,
      updatedAt: BASE + 5000,
      deletedAt: null,
    });
    const after = (await readRows(db, 'drinks')).find((row) => row.id === original.id);
    expect(after).toEqual(before);
  });

  it('003a-8 (A1): logAgain throws for a deleted drink and for an unknown ID, naming the ID', async () => {
    const drink = await addTotal();
    await repos.drinks.softDelete(drink.id);
    await expect(repos.drinks.logAgain(drink.id, BASE)).rejects.toThrow(drink.id);
    await expect(repos.drinks.logAgain('no-such-drink', BASE)).rejects.toThrow('no-such-drink');
  });

  it('update replaces the fields and keeps id and createdAt', async () => {
    const drink = await addTotal({ name: 'Old', caffeineMg: 50 });
    clock = BASE + 9000;
    const updated = await repos.drinks.update(drink.id, {
      name: 'New',
      takenAt: BASE + 1,
      presetId: 'p',
      servingLabel: 'cup',
      volumeMl: 200,
      mgPer100ml: 25,
    });
    expect(updated).toMatchObject({
      id: drink.id,
      name: 'New',
      caffeineMg: 50,
      takenAt: BASE + 1,
      presetId: 'p',
      servingLabel: 'cup',
      volumeMl: 200,
      mgPer100ml: 25,
      createdAt: BASE,
      updatedAt: BASE + 9000,
    });
  });

  it('update throws, naming the ID, for an unknown or deleted drink', async () => {
    const drink = await addTotal();
    await expect(repos.drinks.update('no-such-drink', { name: 'x', takenAt: BASE, caffeineMg: 1 })).rejects.toThrow(
      'no-such-drink',
    );
    await repos.drinks.softDelete(drink.id);
    await expect(repos.drinks.update(drink.id, { name: 'x', takenAt: BASE, caffeineMg: 1 })).rejects.toThrow(
      drink.id,
    );
  });

  it('calls onWrite exactly once per successful write, and not on reads, no-ops, or failures', async () => {
    const range = { start: 0, end: BASE + DAY };
    const drink = await addTotal();
    expect(writes).toBe(1);

    const bad: NewDrink = { name: 'Bad', takenAt: BASE, caffeineMg: 0 };
    await expect(repos.drinks.add(bad)).rejects.toThrow(/caffeineMg/);
    expect(writes).toBe(1);

    await repos.drinks.update(drink.id, { name: 'Coffee', takenAt: BASE, caffeineMg: 95 });
    expect(writes).toBe(2);

    await repos.drinks.softDelete(drink.id);
    expect(writes).toBe(3);

    await repos.drinks.softDelete(drink.id);
    expect(writes).toBe(3);

    await repos.drinks.restore(drink.id);
    expect(writes).toBe(4);

    await repos.drinks.restore(drink.id);
    expect(writes).toBe(4);

    await repos.drinks.logAgain(drink.id, BASE + 1);
    expect(writes).toBe(5);

    await expect(repos.drinks.update('no-such-drink', bad)).rejects.toThrow();
    await expect(repos.drinks.softDelete('no-such-drink')).rejects.toThrow();
    await expect(repos.drinks.logAgain('no-such-drink', BASE)).rejects.toThrow();
    expect(writes).toBe(5);

    await repos.drinks.listInRange(range);
    await repos.drinks.recentPresetIds(0, 5);
    expect(writes).toBe(5);
  });
});
