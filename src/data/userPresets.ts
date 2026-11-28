// The user presets' repository (feature 003a A1, A4, A5; feature rules S4, S9, S10, L3).
// Changing or deleting a preset never touches the drinks logged from it (rule L3): drink rows
// copy their values and don't read this table.

import type { SqlDatabase } from '@/data/db/sql';
import { commitWrite, validateAmount, validateName, validateServingLabel } from '@/data/repositoryHelpers';
import type { NewUserPreset, RepositoryDeps, UserPresetRepository } from '@/data/types';
import type { UserPreset } from '@/domain/presets/types';

/** A row of the `user_presets` table, with snake_case columns. */
interface UserPresetRow {
  id: string;
  name: string;
  caffeine_mg: number;
  serving_label: string | null;
  volume_ml: number | null;
  mg_per_100ml: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

const USER_PRESET_COLUMNS = `id, name, caffeine_mg, serving_label, volume_ml, mg_per_100ml,
  created_at, updated_at, deleted_at`;

function toPreset(row: UserPresetRow): UserPreset {
  return {
    kind: 'user',
    id: row.id,
    name: row.name,
    caffeineMg: row.caffeine_mg,
    servingLabel: row.serving_label,
    volumeMl: row.volume_ml,
    mgPer100ml: row.mg_per_100ml,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

/** The row with this ID, deleted or not. Throws if there's no such row. */
async function findUserPresetRow(tx: SqlDatabase, id: string): Promise<UserPresetRow> {
  const row = await tx.get<UserPresetRow>(
    `SELECT ${USER_PRESET_COLUMNS} FROM user_presets WHERE id = ?`,
    [id],
  );
  if (!row) {
    throw new Error(`No user preset with id ${id}.`);
  }
  return row;
}

/** Inserts a complete user preset row. */
async function insertUserPresetRow(db: SqlDatabase, row: UserPresetRow): Promise<void> {
  await db.run(
    `INSERT INTO user_presets (${USER_PRESET_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.name,
      row.caffeine_mg,
      row.serving_label,
      row.volume_ml,
      row.mg_per_100ml,
      row.created_at,
      row.updated_at,
      row.deleted_at,
    ],
  );
}

export function createUserPresetRepository(deps: RepositoryDeps): UserPresetRepository {
  return {
    async list(): Promise<UserPreset[]> {
      const rows = await deps.db.all<UserPresetRow>(
        `SELECT ${USER_PRESET_COLUMNS} FROM user_presets
         WHERE deleted_at IS NULL
         ORDER BY name COLLATE NOCASE, created_at`,
      );
      return rows.map(toPreset);
    },

    async add(preset: NewUserPreset): Promise<UserPreset> {
      const name = validateName(preset.name);
      const servingLabel = validateServingLabel(preset.servingLabel);
      const amount = validateAmount(preset);
      const now = deps.now();
      const row: UserPresetRow = {
        id: deps.uuid(),
        name,
        caffeine_mg: amount.caffeineMg,
        serving_label: servingLabel,
        volume_ml: amount.volumeMl,
        mg_per_100ml: amount.mgPer100ml,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      await insertUserPresetRow(deps.db, row);
      deps.onWrite();
      return toPreset(row);
    },

    async update(id: string, preset: NewUserPreset): Promise<UserPreset> {
      const name = validateName(preset.name);
      const servingLabel = validateServingLabel(preset.servingLabel);
      const amount = validateAmount(preset);
      return commitWrite(deps, async (tx) => {
        const current = await findUserPresetRow(tx, id);
        if (current.deleted_at !== null) {
          throw new Error(`User preset ${id} is deleted.`);
        }
        await tx.run(
          `UPDATE user_presets SET name = ?, caffeine_mg = ?, serving_label = ?, volume_ml = ?,
             mg_per_100ml = ?, updated_at = ?
           WHERE id = ?`,
          [name, amount.caffeineMg, servingLabel, amount.volumeMl, amount.mgPer100ml, deps.now(), id],
        );
        const updated = await findUserPresetRow(tx, id);
        return { changed: true, value: toPreset(updated) };
      });
    },

    async softDelete(id: string): Promise<void> {
      await commitWrite(deps, async (tx) => {
        const row = await findUserPresetRow(tx, id);
        if (row.deleted_at !== null) {
          return { changed: false, value: undefined };
        }
        const now = deps.now();
        await tx.run('UPDATE user_presets SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
        return { changed: true, value: undefined };
      });
    },

    async restore(id: string): Promise<void> {
      await commitWrite(deps, async (tx) => {
        const row = await findUserPresetRow(tx, id);
        if (row.deleted_at === null) {
          return { changed: false, value: undefined };
        }
        await tx.run('UPDATE user_presets SET deleted_at = NULL, updated_at = ? WHERE id = ?', [
          deps.now(),
          id,
        ]);
        return { changed: true, value: undefined };
      });
    },
  };
}
