// Native (iOS and Android) adapter for persistent storage (feature 003 rule S3).
// Native storage is already persistent: the operating system keeps the app's documents folder,
// so there's nothing to request. The web adapter is in storagePersistence.web.ts.

/** Asks the browser to keep this origin's storage. Native returns 'unsupported' because it doesn't apply. */
export async function requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'> {
  return 'unsupported';
}
