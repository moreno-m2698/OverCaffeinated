// Sorts storage open failures into the kinds the storage error screen explains (003a rule A2).
import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import type { StorageErrorKind } from '@/data/types';

// Error names and messages that the browser check (feature 003 spec D2) recorded for a second
// tab or a private window. Safari reports the same error for both, so one kind covers them all.
// Matching ignores case.
const UNAVAILABLE_NAMES = ['NoModificationAllowedError', 'InvalidStateError', 'SecurityError'];
const UNAVAILABLE_MESSAGES = [
  'no modification allowed', // Firefox, second tab
  'invalid state', // Safari, second tab and private window
  'security error', // Firefox, private window
  'access handles cannot be created', // Chrome, second tab
];

/** Classifies an error thrown while opening or migrating the database (003a A2). */
export function classifyStorageError(error: unknown): StorageErrorKind {
  if (error instanceof NewerDatabaseError) {
    return 'newer-database';
  }

  const { name, message } = describeError(error);
  if (name === 'NewerDatabaseError') {
    return 'newer-database';
  }

  const lowerName = name.toLowerCase();
  const lowerMessage = message.toLowerCase();
  const unavailable =
    UNAVAILABLE_NAMES.some((known) => lowerName === known.toLowerCase()) ||
    UNAVAILABLE_MESSAGES.some((known) => lowerMessage.includes(known));

  return unavailable ? 'storage-unavailable' : 'unknown';
}

/**
 * Pulls a name and a message out of anything that was thrown: an Error, a DOMException,
 * an object with those fields, a plain string, or nothing at all.
 */
function describeError(error: unknown): { name: string; message: string } {
  if (typeof error === 'string') {
    return { name: '', message: error };
  }
  if (typeof error === 'object' && error !== null) {
    const { name, message } = error as { name?: unknown; message?: unknown };
    return {
      name: typeof name === 'string' ? name : '',
      message: typeof message === 'string' ? message : '',
    };
  }
  return { name: '', message: '' };
}
