// Tests the web adapter for persistent storage (feature 003 rule S3). The browser's
// navigator.storage and localStorage are stubbed, so the adapter's answers are checked
// without a real browser. The `.test.web.ts` name makes Jest run this file only in its web
// (jsdom) and node projects, and the import names the web file explicitly.
import {
  dismissStorageNotice,
  isStorageNoticeDismissed,
  persistentStorageStatus,
  requestPersistentStorage,
} from '@/platform/storagePersistence.web';

const NOTICE_KEY = 'overcaffeinated.storageNoticeDismissed';

type StorageManagerStub = { persisted?: jest.Mock; persist?: jest.Mock };

const originalStorageDescriptor = Object.getOwnPropertyDescriptor(navigator, 'storage');
const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

/** Replaces navigator.storage. `undefined` makes it missing, as in browsers without the API. */
function stubStorageManager(manager: StorageManagerStub | undefined) {
  Object.defineProperty(navigator, 'storage', { value: manager, configurable: true, writable: true });
}

/** Replaces localStorage with an in-memory fake, or with the given methods. */
function stubLocalStorage(methods: Partial<Pick<Storage, 'getItem' | 'setItem'>> = {}) {
  const values = new Map<string, string>();
  const fake = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    ...methods,
  };
  Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true, writable: true });
  return values;
}

afterEach(() => {
  if (originalStorageDescriptor) {
    Object.defineProperty(navigator, 'storage', originalStorageDescriptor);
  } else {
    delete (navigator as { storage?: unknown }).storage;
  }
  if (originalLocalStorageDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorageDescriptor);
  } else {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
  jest.restoreAllMocks();
});

describe('persistentStorageStatus (feature rule S3)', () => {
  it('reports granted when persisted() is true', async () => {
    stubStorageManager({ persisted: jest.fn(async () => true) });

    await expect(persistentStorageStatus()).resolves.toBe('granted');
  });

  it('reports denied when persisted() is false', async () => {
    stubStorageManager({ persisted: jest.fn(async () => false) });

    await expect(persistentStorageStatus()).resolves.toBe('denied');
  });

  it('003a-16 (feature 30): uses persisted() and never calls persist()', async () => {
    const persisted = jest.fn(async () => false);
    const persist = jest.fn(async () => true);
    stubStorageManager({ persisted, persist });

    await persistentStorageStatus();

    expect(persisted).toHaveBeenCalledTimes(1);
    expect(persist).not.toHaveBeenCalled();
  });

  it('reports unsupported when navigator.storage is missing', async () => {
    stubStorageManager(undefined);

    await expect(persistentStorageStatus()).resolves.toBe('unsupported');
  });

  it('reports unsupported when persisted() is missing', async () => {
    stubStorageManager({ persist: jest.fn(async () => true) });

    await expect(persistentStorageStatus()).resolves.toBe('unsupported');
  });

  it('reports unsupported when persisted() rejects', async () => {
    stubStorageManager({ persisted: jest.fn(async () => { throw new Error('boom'); }) });

    await expect(persistentStorageStatus()).resolves.toBe('unsupported');
  });

  it('reports unsupported when persisted() throws synchronously', async () => {
    stubStorageManager({
      persisted: jest.fn(() => {
        throw new Error('boom');
      }),
    });

    await expect(persistentStorageStatus()).resolves.toBe('unsupported');
  });
});

describe('requestPersistentStorage (feature rule S3)', () => {
  it('reports granted when persist() is true', async () => {
    stubStorageManager({ persist: jest.fn(async () => true) });

    await expect(requestPersistentStorage()).resolves.toBe('granted');
  });

  it('reports denied when persist() is false', async () => {
    stubStorageManager({ persist: jest.fn(async () => false) });

    await expect(requestPersistentStorage()).resolves.toBe('denied');
  });

  it('calls persist() and not persisted()', async () => {
    const persisted = jest.fn(async () => true);
    const persist = jest.fn(async () => true);
    stubStorageManager({ persisted, persist });

    await requestPersistentStorage();

    expect(persist).toHaveBeenCalledTimes(1);
    expect(persisted).not.toHaveBeenCalled();
  });

  it('reports unsupported when navigator.storage is missing', async () => {
    stubStorageManager(undefined);

    await expect(requestPersistentStorage()).resolves.toBe('unsupported');
  });

  it('reports unsupported when persist() is missing', async () => {
    stubStorageManager({ persisted: jest.fn(async () => true) });

    await expect(requestPersistentStorage()).resolves.toBe('unsupported');
  });

  it('reports unsupported when persist() rejects', async () => {
    stubStorageManager({ persist: jest.fn(async () => { throw new Error('boom'); }) });

    await expect(requestPersistentStorage()).resolves.toBe('unsupported');
  });
});

describe('storage notice dismissal (feature behavior 29)', () => {
  it('is not dismissed when nothing is stored', () => {
    stubLocalStorage();

    expect(isStorageNoticeDismissed()).toBe(false);
  });

  it('is dismissed after dismissStorageNotice, under the agreed key', () => {
    const values = stubLocalStorage();

    dismissStorageNotice();

    expect(values.get(NOTICE_KEY)).toBe('1');
    expect(isStorageNoticeDismissed()).toBe(true);
  });

  it('reads only the value "1" as dismissed', () => {
    const values = stubLocalStorage();
    values.set(NOTICE_KEY, '0');

    expect(isStorageNoticeDismissed()).toBe(false);
  });

  it('counts a localStorage read error as not dismissed', () => {
    stubLocalStorage({
      getItem: () => {
        throw new Error('storage is blocked');
      },
    });

    expect(isStorageNoticeDismissed()).toBe(false);
  });

  it('ignores a localStorage write error when dismissing', () => {
    stubLocalStorage({
      setItem: () => {
        throw new Error('quota exceeded');
      },
    });

    expect(() => dismissStorageNotice()).not.toThrow();
  });
});
