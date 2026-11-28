// The drink log's repository (feature 003a A1, A4, A5; feature rules S4, S9, S10, L3).

import type { SqlDatabase } from '@/data/db/sql';
import { commitWrite, validateDrink, validatePositiveInteger, validateTime } from '@/data/repositoryHelpers';
import type { DrinkEntry, DrinkRepository, NewDrink, RepositoryDeps } from '@/data/types';
import type { EpochMs, TimeRange } from '@/domain/types';

/** A row of the `drinks` table, with snake_case columns. */
interface DrinkRow {
  id: string;
  name: string;
  caffeine_mg: number;
  taken_at: number;
  preset_id: string | null;
  serving_label: string | null;
  volume_ml: number | null;
  mg_per_100ml: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

const DRINK_COLUMNS = `id, name, caffeine_mg, taken_at, preset_id, serving_label, volume_ml, mg_per_100ml,
  created_at, updated_at, deleted_at`;

function toEntry(row: DrinkRow): DrinkEntry {
  return {
    id: row.id,
    name: row.name,
    caffeineMg: row.caffeine_mg,
    takenAt: row.taken_at,
    presetId: row.preset_id,
    servingLabel: row.serving_label,
    volumeMl: row.volume_ml,
    mgPer100ml: row.mg_per_100ml,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

/** The row with this ID, deleted or not. Throws if there's no such row. */
async function findDrinkRow(tx: SqlDatabase, id: string): Promise<DrinkRow> {
  const row = await tx.get<DrinkRow>(`SELECT ${DRINK_COLUMNS} FROM drinks WHERE id = ?`, [id]);
  if (!row) {
    throw new Error(`No drink with id ${id}.`);
  }
  return row;
}

/** The live row with this ID. Throws if it's unknown or deleted. */
async function findLiveDrinkRow(tx: SqlDatabase, id: string): Promise<DrinkRow> {
  const row = await findDrinkRow(tx, id);
  if (row.deleted_at !== null) {
    throw new Error(`Drink ${id} is deleted.`);
  }
  return row;
}

/** Inserts a complete drink row. */
async function insertDrinkRow(db: SqlDatabase, row: DrinkRow): Promise<void> {
  await db.run(
    `INSERT INTO drinks (${DRINK_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.name,
      row.caffeine_mg,
      row.taken_at,
      row.preset_id,
      row.serving_label,
      row.volume_ml,
      row.mg_per_100ml,
      row.created_at,
      row.updated_at,
      row.deleted_at,
    ],
  );
}

export function createDrinkRepository(deps: RepositoryDeps): DrinkRepository {
  return {
    async add(drink: NewDrink): Promise<DrinkEntry> {
      const valid = validateDrink(drink);
      const now = deps.now();
      const row: DrinkRow = {
        id: deps.uuid(),
        name: valid.name,
        caffeine_mg: valid.caffeineMg,
        taken_at: valid.takenAt,
        preset_id: valid.presetId,
        serving_label: valid.servingLabel,
        volume_ml: valid.volumeMl,
        mg_per_100ml: valid.mgPer100ml,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await insertDrinkRow(deps.db, row);
      deps.onWrite();
      return toEntry(row);
    },

    async update(id: string, drink: NewDrink): Promise<DrinkEntry> {
      const valid = validateDrink(drink);
      return commitWrite(deps, async (tx) => {
        await findLiveDrinkRow(tx, id);
        await tx.run(
          `UPDATE drinks SET name = ?, caffeine_mg = ?, taken_at = ?, preset_id = ?, serving_label = ?,
             volume_ml = ?, mg_per_100ml = ?, updated_at = ?
           WHERE id = ?`,
          [
            valid.name,
            valid.caffeineMg,
            valid.takenAt,
            valid.presetId,
            valid.servingLabel,
            valid.volumeMl,
            valid.mgPer100ml,
            deps.now(),
            id,
          ],
        );
        const updated = await findDrinkRow(tx, id);
        return { changed: true, value: toEntry(updated) };
      });
    },

    async softDelete(id: string): Promise<void> {
      await commitWrite(deps, async (tx) => {
        const row = await findDrinkRow(tx, id);
        if (row.deleted_at !== null) {
          return { changed: false, value: undefined };
        }
        const now = deps.now();
        await tx.run('UPDATE drinks SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
        return { changed: true, value: undefined };
      });
    },

    async restore(id: string): Promise<void> {
      await commitWrite(deps, async (tx) => {
        const row = await findDrinkRow(tx, id);
        if (row.deleted_at === null) {
          return { changed: false, value: undefined };
        }
        await tx.run('UPDATE drinks SET deleted_at = NULL, updated_at = ? WHERE id = ?', [deps.now(), id]);
        return { changed: true, value: undefined };
      });
    },

    async listInRange({ start, end }: TimeRange): Promise<DrinkEntry[]> {
      const rows = await deps.db.all<DrinkRow>(
        `SELECT ${DRINK_COLUMNS} FROM drinks
         WHERE deleted_at IS NULL AND taken_at >= ? AND taken_at < ?
         ORDER BY taken_at ASC, created_at ASC`,
        [start, end],
      );
      return rows.map(toEntry);
    },

    async recentPresetIds(since: EpochMs, limit: number): Promise<string[]> {
      const validSince = validateTime('since', since);
      const validLimit = validatePositiveInteger('limit', limit);
      const rows = await deps.db.all<{ preset_id: string }>(
        `SELECT preset_id FROM drinks
         WHERE deleted_at IS NULL AND preset_id IS NOT NULL AND taken_at >= ?
         GROUP BY preset_id
         ORDER BY MAX(taken_at) DESC, preset_id ASC
         LIMIT ?`,
        [validSince, validLimit],
      );
      return rows.map((row) => row.preset_id);
    },

    async logAgain(id: string, at: EpochMs): Promise<DrinkEntry> {
      const takenAt = validateTime('at', at);
      return commitWrite(deps, async (tx) => {
        const source = await findLiveDrinkRow(tx, id);
        const now = deps.now();
        const row: DrinkRow = {
          id: deps.uuid(),
          name: source.name,
          caffeine_mg: source.caffeine_mg,
          taken_at: takenAt,
          preset_id: source.preset_id,
          serving_label: source.serving_label,
          volume_ml: source.volume_ml,
          mg_per_100ml: source.mg_per_100ml,
          created_at: now,
          updated_at: now,
          deleted_at: null,
        };
        await insertDrinkRow(tx, row);
        return { changed: true, value: toEntry(row) };
      });
    },
  };
}
