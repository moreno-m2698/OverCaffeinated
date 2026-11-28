// User preset repository tests (feature 003a acceptance criteria 4 and 5, rule L3). They run only in
// jest-expo's Node project, because they use node:sqlite (003a PD1).

import { migrate } from '@/data/db/migrations';
import { readRows } from '@/data/db/testing/inspect';
import { createTestDatabase, type TestDatabase } from '@/data/db/testing/nodeSqliteDatabase';
import { createRepositories } from '@/data/repositories';
import type { NewUserPreset } from '@/data/types';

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
    uuid: () => `preset-${++uuidCount}`,
    onWrite: () => {
      writes += 1;
    },
  });
});

afterEach(async () => {
  await db.close();
});

const espresso: NewUserPreset = { name: 'Home espresso', servingLabel: 'double shot', caffeineMg: 130 };

describe('user presets', () => {
  it('003a-4 (feature 4): softDelete hides a user preset from reads but keeps the row, and restore brings it back; both change updated_at', async () => {
    const preset = await repos.userPresets.add(espresso);

    clock = BASE + 1000;
    await repos.userPresets.softDelete(preset.id);
    expect(await repos.userPresets.list()).toEqual([]);
    const afterDelete = await readRows(db, 'user_presets');
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0]).toMatchObject({ id: preset.id, deleted_at: BASE + 1000, updated_at: BASE + 1000 });

    clock = BASE + 2000;
    await repos.userPresets.restore(preset.id);
    const restored = await repos.userPresets.list();
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ id: preset.id, kind: 'user', deletedAt: null, updatedAt: BASE + 2000 });
    const afterRestore = await readRows(db, 'user_presets');
    expect(afterRestore[0]).toMatchObject({ deleted_at: null, updated_at: BASE + 2000 });
  });

  it('003a-5 (feature 5): rejects an empty or 61-character name, naming the field', async () => {
    await expect(repos.userPresets.add({ name: '  ', caffeineMg: 95 })).rejects.toThrow(/name/);
    await expect(repos.userPresets.add({ name: 'a'.repeat(61), caffeineMg: 95 })).rejects.toThrow(/name/);
  });

  it('003a-5 (feature 5): rejects a 41-character serving label and a bad amount, naming the field', async () => {
    await expect(
      repos.userPresets.add({ name: 'Tea', servingLabel: 'x'.repeat(41), caffeineMg: 47 }),
    ).rejects.toThrow(/servingLabel/);
    for (const caffeineMg of [0, -1, NaN, Infinity]) {
      await expect(repos.userPresets.add({ name: 'Tea', caffeineMg })).rejects.toThrow(/caffeineMg/);
    }
    await expect(
      repos.userPresets.add({ name: 'Tea', volumeMl: 0, mgPer100ml: 30 }),
    ).rejects.toThrow(/volumeMl/);
    await expect(
      repos.userPresets.add({ name: 'Tea', volumeMl: 250, mgPer100ml: -1 }),
    ).rejects.toThrow(/mgPer100ml/);
  });

  it('003a-5 (feature 5): accepts 5,000 mg, computes the total in volume form, trims the name, and stores an empty serving label as null', async () => {
    const big = await repos.userPresets.add({ name: 'Big', caffeineMg: 5000 });
    expect(big).toMatchObject({ caffeineMg: 5000, volumeMl: null, mgPer100ml: null });

    const brewed = await repos.userPresets.add({
      name: '  Brewed coffee ',
      servingLabel: '  ',
      volumeMl: 473.176,
      mgPer100ml: 33.81,
    });
    expect(brewed.name).toBe('Brewed coffee');
    expect(brewed.servingLabel).toBeNull();
    expect(brewed.caffeineMg).toBeCloseTo(160, 0);
    expect(brewed.mgPer100ml).toBe(33.81);
  });

  it('lists non-deleted presets alphabetically, ignoring case', async () => {
    await repos.userPresets.add({ name: 'banana tea', caffeineMg: 20 });
    await repos.userPresets.add({ name: 'Apple soda', caffeineMg: 30 });
    const cherry = await repos.userPresets.add({ name: 'cherry cola', caffeineMg: 40 });
    await repos.userPresets.softDelete(cherry.id);

    expect((await repos.userPresets.list()).map((preset) => preset.name)).toEqual([
      'Apple soda',
      'banana tea',
    ]);
  });

  it('update replaces the fields and keeps id and createdAt', async () => {
    const preset = await repos.userPresets.add(espresso);
    clock = BASE + 7000;
    const updated = await repos.userPresets.update(preset.id, { name: 'Ristretto', caffeineMg: 90 });
    expect(updated).toMatchObject({
      id: preset.id,
      name: 'Ristretto',
      caffeineMg: 90,
      servingLabel: null,
      createdAt: BASE,
      updatedAt: BASE + 7000,
    });
  });

  it('update throws, naming the ID, for an unknown or deleted preset', async () => {
    const preset = await repos.userPresets.add(espresso);
    await expect(repos.userPresets.update('no-such-preset', espresso)).rejects.toThrow('no-such-preset');
    await repos.userPresets.softDelete(preset.id);
    await expect(repos.userPresets.update(preset.id, espresso)).rejects.toThrow(preset.id);
  });

  it('calls onWrite exactly once per successful write, and not on no-ops or failures', async () => {
    const preset = await repos.userPresets.add(espresso);
    expect(writes).toBe(1);

    await expect(repos.userPresets.add({ name: '', caffeineMg: 1 })).rejects.toThrow(/name/);
    expect(writes).toBe(1);

    await repos.userPresets.update(preset.id, espresso);
    expect(writes).toBe(2);

    await repos.userPresets.softDelete(preset.id);
    expect(writes).toBe(3);
    await repos.userPresets.softDelete(preset.id);
    expect(writes).toBe(3);

    await repos.userPresets.restore(preset.id);
    expect(writes).toBe(4);
    await repos.userPresets.restore(preset.id);
    expect(writes).toBe(4);

    await repos.userPresets.list();
    expect(writes).toBe(4);
  });

  it('L3: updating or deleting a user preset leaves drinks logged from it unchanged', async () => {
    const preset = await repos.userPresets.add(espresso);
    await repos.drinks.add({
      name: 'Home espresso',
      takenAt: BASE,
      presetId: preset.id,
      servingLabel: 'double shot',
      caffeineMg: 130,
    });
    const drinksBefore = await readRows(db, 'drinks');

    clock = BASE + 1000;
    await repos.userPresets.update(preset.id, { name: 'Renamed', caffeineMg: 999 });
    await repos.userPresets.softDelete(preset.id);

    expect(await readRows(db, 'drinks')).toEqual(drinksBefore);
    const [drink] = await repos.drinks.listInRange({ start: BASE - 1, end: BASE + 1 });
    expect(drink).toMatchObject({ name: 'Home espresso', caffeineMg: 130, presetId: preset.id });
  });
});
