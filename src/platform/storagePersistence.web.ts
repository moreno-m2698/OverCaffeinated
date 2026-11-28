// Web adapter for persistent storage (feature 003 rule S3, decision D19). It checks and asks the
// browser to keep this origin's storage, so it isn't cleared under pressure, and it remembers a
// dismissed storage notice in localStorage. Native has its own file.

/** Whether the browser keeps this origin's storage permanently (rule S3). */
export type PersistentStorageStatus = 'granted' | 'denied' | 'unsupported';

/** The localStorage key for a dismissed storage notice (rule S3). */
const NOTICE_DISMISSED_KEY = 'overcaffeinated.storageNoticeDismissed';

/**
 * Checks the status with navigator.storage.persisted(), which never prompts the user. Returns
 * 'unsupported' when the browser has no way to check, or when the check throws.
 */
export async function persistentStorageStatus(): Promise<PersistentStorageStatus> {
  try {
    if (typeof navigator.storage?.persisted !== 'function') {
      return 'unsupported';
    }
    const persisted = await navigator.storage.persisted();
    return persisted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/**
 * Asks the browser to keep this origin's storage with navigator.storage.persist(). The browser
 * may show a prompt (Firefox does). Returns 'unsupported' when the browser has no way to ask, or
 * when the request throws.
 */
export async function requestPersistentStorage(): Promise<PersistentStorageStatus> {
  try {
    if (typeof navigator.storage?.persist !== 'function') {
      return 'unsupported';
    }
    const granted = await navigator.storage.persist();
    return granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/** Whether the user dismissed the storage notice on this device. Any localStorage error counts as not dismissed. */
export function isStorageNoticeDismissed(): boolean {
  try {
    return localStorage.getItem(NOTICE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Remembers on this device that the user dismissed the storage notice. Storage errors are ignored. */
export function dismissStorageNotice(): void {
  try {
    localStorage.setItem(NOTICE_DISMISSED_KEY, '1');
  } catch {
    // The notice simply shows again next time, which is harmless.
  }
}
