// Hidden built-in preset tests (feature 003a acceptance criteria 4 and 9). They run only in
// jest-expo's Node project, because they use node:sqlite (003a PD1).

import { migrate } from '@/data/db/migrations';
import { readRows } from '@/data/db/testing/inspect';
import { createTestDatabase, type TestDatabase } from '@/data/db/testing/nodeSqliteDatabase';
import { createRepositories } from '@/data/repositories';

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
    uuid: () => `hidden-${++uuidCount}`,
    onWrite: () => {
      writes += 1;
    },
  });
});

afterEach(async () => {
  await db.close();
});

describe('hidden presets', () => {
  it('003a-4 (feature 4): show soft-deletes a hidden row but keeps it, and hide restores it; both change updated_at', async () => {
    await repos.hiddenPresets.hide('espresso');
    const [hidden] = await readRows(db, 'hidden_builtin_presets');

    clock = BASE + 1000;
    await repos.hiddenPresets.show('espresso');
    expect(await repos.hiddenPresets.list()).toEqual([]);
    expect(await readRows(db, 'hidden_builtin_presets')).toEqual([
      { ...hidden, deleted_at: BASE + 1000, updated_at: BASE + 1000 },
    ]);

    clock = BASE + 2000;
    await repos.hiddenPresets.hide('espresso');
    expect(await repos.hiddenPresets.list()).toEqual(['espresso']);
    expect(await readRows(db, 'hidden_builtin_presets')).toEqual([
      { ...hidden, deleted_at: null, updated_at: BASE + 2000 },
    ]);
  });

  it('003a-9 (A3): hiding twice leaves one live row, and listing returns sorted preset IDs', async () => {
    await repos.hiddenPresets.hide('espresso');
    await repos.hiddenPresets.hide('espresso');
    await repos.hiddenPresets.hide('cola');

    expect(await repos.hiddenPresets.list()).toEqual(['cola', 'espresso']);
    const live = (await readRows(db, 'hidden_builtin_presets')).filter((row) => row.deleted_at === null);
    expect(live).toHaveLength(2);
  });

  it('003a-9 (A3): show soft-deletes the live row, and hiding after show restores the same row ID', async () => {
    await repos.hiddenPresets.hide('espresso');
    const [first] = await readRows(db, 'hidden_builtin_presets');

    await repos.hiddenPresets.show('espresso');
    expect(await repos.hiddenPresets.list()).toEqual([]);
    const afterShow = await readRows(db, 'hidden_builtin_presets');
    expect(afterShow).toHaveLength(1);
    expect(afterShow[0]).toMatchObject({ id: first?.id, deleted_at: expect.any(Number) });

    await repos.hiddenPresets.hide('espresso');
    expect(await repos.hiddenPresets.list()).toEqual(['espresso']);
    const afterHide = await readRows(db, 'hidden_builtin_presets');
    expect(afterHide).toHaveLength(1);
    expect(afterHide[0]).toMatchObject({ id: first?.id, deleted_at: null });
  });

  it('003a-9 (A3): hiding when several deleted rows exist restores the most recently updated one', async () => {
    const insert = (id: string, updatedAt: number) =>
      db.run(
        'INSERT INTO hidden_builtin_presets (id, preset_id, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?)',
        [id, 'espresso', BASE, updatedAt, BASE],
      );
    await insert('older', BASE + 1);
    await insert('newer', BASE + 2);

    clock = BASE + 3;
    await repos.hiddenPresets.hide('espresso');

    const rows = await readRows(db, 'hidden_builtin_presets');
    expect(rows.find((row) => row.id === 'newer')).toMatchObject({ deleted_at: null, updated_at: BASE + 3 });
    expect(rows.find((row) => row.id === 'older')).toMatchObject({ deleted_at: BASE });
  });

  it('003a-9 (A3): hiding or showing twice in a row is harmless', async () => {
    await repos.hiddenPresets.show('never-hidden');
    expect(await repos.hiddenPresets.list()).toEqual([]);
    expect(writes).toBe(0);

    await repos.hiddenPresets.hide('espresso');
    await repos.hiddenPresets.show('espresso');
    await repos.hiddenPresets.show('espresso');
    expect(await repos.hiddenPresets.list()).toEqual([]);
    expect(writes).toBe(2);
  });

  it('rejects an empty preset ID, naming the field', async () => {
    await expect(repos.hiddenPresets.hide('')).rejects.toThrow(/presetId/);
    await expect(repos.hiddenPresets.show('')).rejects.toThrow(/presetId/);
    expect(writes).toBe(0);
  });

  it('calls onWrite exactly once per write that changes something', async () => {
    await repos.hiddenPresets.hide('espresso');
    expect(writes).toBe(1);
    await repos.hiddenPresets.hide('espresso');
    expect(writes).toBe(1);
    await repos.hiddenPresets.show('espresso');
    expect(writes).toBe(2);
    await repos.hiddenPresets.show('espresso');
    expect(writes).toBe(2);
    await repos.hiddenPresets.list();
    expect(writes).toBe(2);
  });
});
