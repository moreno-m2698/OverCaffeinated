// Hidden built-in presets (feature 003a A3, A4, A5; feature rule S10). At most one live row per
// preset ID, which the unique partial index also enforces.

import type { SqlDatabase } from '@/data/db/sql';
import { commitWrite } from '@/data/repositoryHelpers';
import type { HiddenPresetRepository, RepositoryDeps } from '@/data/types';

/** A row of the `hidden_builtin_presets` table, with snake_case columns. */
interface HiddenPresetRow {
  id: string;
  preset_id: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function validatePresetId(presetId: unknown): string {
  if (typeof presetId !== 'string' || presetId === '') {
    throw new Error('presetId must be a non-empty text ID');
  }
  return presetId;
}

async function findLiveRow(tx: SqlDatabase, presetId: string): Promise<HiddenPresetRow | null> {
  return tx.get<HiddenPresetRow>(
    'SELECT id, preset_id, created_at, updated_at, deleted_at FROM hidden_builtin_presets WHERE preset_id = ? AND deleted_at IS NULL',
    [presetId],
  );
}

export function createHiddenPresetRepository(deps: RepositoryDeps): HiddenPresetRepository {
  return {
    async list(): Promise<string[]> {
      const rows = await deps.db.all<{ preset_id: string }>(
        'SELECT preset_id FROM hidden_builtin_presets WHERE deleted_at IS NULL ORDER BY preset_id',
      );
      return rows.map((row) => row.preset_id);
    },

    async hide(presetId: string): Promise<void> {
      const validId = validatePresetId(presetId);
      await commitWrite(deps, async (tx) => {
        if (await findLiveRow(tx, validId)) {
          return { changed: false, value: undefined };
        }
        const now = deps.now();
        // Restore the most recently changed soft-deleted row for this preset, if there is one.
        const previous = await tx.get<HiddenPresetRow>(
          `SELECT id, preset_id, created_at, updated_at, deleted_at FROM hidden_builtin_presets
           WHERE preset_id = ? AND deleted_at IS NOT NULL
           ORDER BY updated_at DESC, created_at DESC
           LIMIT 1`,
          [validId],
        );
        if (previous) {
          await tx.run('UPDATE hidden_builtin_presets SET deleted_at = NULL, updated_at = ? WHERE id = ?', [
            now,
            previous.id,
          ]);
        } else {
          await tx.run(
            `INSERT INTO hidden_builtin_presets (id, preset_id, created_at, updated_at, deleted_at)
             VALUES (?, ?, ?, ?, NULL)`,
            [deps.uuid(), validId, now, now],
          );
        }
        return { changed: true, value: undefined };
      });
    },

    async show(presetId: string): Promise<void> {
      const validId = validatePresetId(presetId);
      await commitWrite(deps, async (tx) => {
        const live = await findLiveRow(tx, validId);
        if (!live) {
          return { changed: false, value: undefined };
        }
        const now = deps.now();
        await tx.run('UPDATE hidden_builtin_presets SET deleted_at = ?, updated_at = ? WHERE id = ?', [
          now,
          now,
          live.id,
        ]);
        return { changed: true, value: undefined };
      });
    },
  };
}
