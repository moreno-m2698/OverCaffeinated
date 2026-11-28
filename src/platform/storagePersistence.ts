// Native (iOS and Android) adapter for persistent storage (feature 003 rule S3, decision D19).
// Native storage is already permanent: the operating system keeps the app's documents folder,
// so every function here reports that the question doesn't apply. The web adapter is in
// storagePersistence.web.ts.

/** Whether the browser keeps this origin's storage permanently (rule S3). Native is always 'unsupported'. */
export type PersistentStorageStatus = 'granted' | 'denied' | 'unsupported';

/** Checks the status without prompting the user (rule S3). Native returns 'unsupported'. */
export async function persistentStorageStatus(): Promise<PersistentStorageStatus> {
  return 'unsupported';
}

/** Asks the browser to keep this origin's storage (rule S3). Native returns 'unsupported'. */
export async function requestPersistentStorage(): Promise<PersistentStorageStatus> {
  return 'unsupported';
}

/** Whether the user dismissed the storage notice (feature behavior 29). Native has no notice, so it counts as dismissed. */
export function isStorageNoticeDismissed(): boolean {
  return true;
}

/** Remembers that the user dismissed the storage notice (feature behavior 29). Native does nothing. */
export function dismissStorageNotice(): void {}
