// Helpers the repositories share: validation (feature rule S9, S10, S11) and the write path
// (003a A4). Kept apart from repositories.ts so the repository modules don't import it back.

import type { SqlDatabase } from '@/data/db/sql';
import type { NewDrink, RepositoryDeps } from '@/data/types';

export const NAME_MAX_LENGTH = 60;
export const SERVING_LABEL_MAX_LENGTH = 40;

/** Trims a name and checks it's 1–60 characters (rule S9). */
export function validateName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  const length = Array.from(trimmed).length;
  if (length === 0 || length > NAME_MAX_LENGTH) {
    throw new Error(`name must be 1–${NAME_MAX_LENGTH} characters`);
  }
  return trimmed;
}

/** Trims a serving label. Empty becomes null. Longer than 40 characters is an error (rule S9). */
export function validateServingLabel(label: unknown): string | null {
  if (label === undefined || label === null) {
    return null;
  }
  if (typeof label !== 'string') {
    throw new Error('servingLabel must be text');
  }
  const trimmed = label.trim();
  if (trimmed === '') {
    return null;
  }
  if (Array.from(trimmed).length > SERVING_LABEL_MAX_LENGTH) {
    throw new Error(`servingLabel must be ${SERVING_LABEL_MAX_LENGTH} characters or fewer`);
  }
  return trimmed;
}

/** A finite number greater than 0 (rules S9 and S11: no upper limit). */
export function validatePositive(field: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${field} must be a finite number greater than 0`);
  }
  return value;
}

/** A finite integer, such as an epoch-ms time (rules S8 and S9). */
export function validateTime(field: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error(`${field} must be a whole number of milliseconds`);
  }
  return value;
}

/** A positive integer, such as a result limit. */
export function validatePositiveInteger(field: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${field} must be a positive whole number`);
  }
  return value;
}

export interface ValidAmount {
  caffeineMg: number;
  volumeMl: number | null;
  mgPer100ml: number | null;
}

/**
 * Checks either form of an amount (rules S9, S10, S11). With volume and concentration, the total is
 * computed as volume × concentration / 100, and the volume fields are kept. With the total form,
 * both volume fields are null.
 */
export function validateAmount(input: {
  caffeineMg?: unknown;
  volumeMl?: unknown;
  mgPer100ml?: unknown;
}): ValidAmount {
  if (input.volumeMl !== undefined) {
    const volumeMl = validatePositive('volumeMl', input.volumeMl);
    const mgPer100ml = validatePositive('mgPer100ml', input.mgPer100ml);
    const caffeineMg = validatePositive('caffeineMg', (volumeMl * mgPer100ml) / 100);
    return { caffeineMg, volumeMl, mgPer100ml };
  }
  return { caffeineMg: validatePositive('caffeineMg', input.caffeineMg), volumeMl: null, mgPer100ml: null };
}

export interface ValidDrink {
  name: string;
  takenAt: number;
  presetId: string | null;
  servingLabel: string | null;
  caffeineMg: number;
  volumeMl: number | null;
  mgPer100ml: number | null;
}

/** Checks a drink to add or update (rules S9, S10, S11). Nothing is written if this throws. */
export function validateDrink(drink: NewDrink): ValidDrink {
  const name = validateName(drink.name);
  const takenAt = validateTime('takenAt', drink.takenAt);
  const presetId = drink.presetId ?? null;
  if (presetId !== null && (typeof presetId !== 'string' || presetId === '')) {
    throw new Error('presetId must be a non-empty text ID or null');
  }
  const servingLabel = validateServingLabel(drink.servingLabel);
  const amount = validateAmount(drink);
  return { name, takenAt, presetId, servingLabel, ...amount };
}

export interface WriteResult<T> {
  /** False when the write changed nothing, so onWrite isn't called. */
  changed: boolean;
  value: T;
}

/**
 * Runs `work` in one transaction (003a A4). Calls onWrite once after it commits, but only if the
 * write changed something. A throw rolls back and skips onWrite. Inside `work`, use only `tx`.
 */
export async function commitWrite<T>(
  deps: RepositoryDeps,
  work: (tx: SqlDatabase) => Promise<WriteResult<T>>,
): Promise<T> {
  const box: { result: WriteResult<T> | null } = { result: null };
  await deps.db.transaction(async (tx) => {
    box.result = await work(tx);
  });
  const result = box.result;
  if (result === null) {
    throw new Error('The write finished without a result.');
  }
  if (result.changed) {
    deps.onWrite();
  }
  return result.value;
}
