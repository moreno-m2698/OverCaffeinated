// Web adapter for persistent storage (feature 003 rule S3). Asks the browser to keep this
// origin's storage, so it isn't cleared under pressure. Native has its own file.

/** Asks the browser to keep this origin's storage. Returns 'unsupported' if the browser has no way to ask. */
export async function requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'> {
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
