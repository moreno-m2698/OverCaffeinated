// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The database, migrations,
// and repositories are replaced with fakes, so no SQLite engine is needed.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import type { SqlDatabase } from '@/data/db/sql';
import { migrate } from '@/data/db/migrations';
import { createRepositories } from '@/data/repositories';
import {
  StorageProvider,
  type PersistentStorageResult,
  type StorageErrorProps,
  useDataVersion,
  useDrinks,
  useHiddenPresets,
  useOptionalStorage,
  usePersistentStorageResult,
  useUserPresets,
} from '@/data/StorageProvider';
import type { DrinkRepository, RepositoryDeps } from '@/data/types';

jest.mock('@/data/db/expoSqlite', () => ({
  openAppDatabase: jest.fn(() => Promise.reject(new Error('not used in tests'))),
}));

jest.mock('@/data/db/migrations', () => ({
  migrate: jest.fn(),
}));

jest.mock('@/data/repositories', () => ({
  createRepositories: jest.fn(),
}));

const migrateMock = migrate as jest.MockedFunction<typeof migrate>;
const createRepositoriesMock = createRepositories as jest.MockedFunction<typeof createRepositories>;

const fakeDb = { name: 'fake-db' } as unknown as SqlDatabase;

/** Captured by the createRepositories mock so tests can trigger writes. */
let lastDeps: RepositoryDeps | null = null;
/** The fake drink repository from the last successful open. */
let fakeDrinks: DrinkRepository | null = null;

function fakeRepositories(deps: RepositoryDeps) {
  const drinks: DrinkRepository = {
    add: jest.fn(async (drink) => {
      deps.onWrite();
      return {
        id: 'drink-1',
        name: drink.name,
        caffeineMg: 'caffeineMg' in drink ? drink.caffeineMg : 0,
        takenAt: drink.takenAt,
        presetId: null,
        servingLabel: null,
        volumeMl: null,
        mgPer100ml: null,
        createdAt: 0,
        updatedAt: 0,
        deletedAt: null,
      };
    }),
    update: jest.fn(),
    softDelete: jest.fn(),
    restore: jest.fn(),
    listInRange: jest.fn(async () => []),
    recentPresetIds: jest.fn(async () => []),
    logAgain: jest.fn(),
  };
  return {
    drinks,
    userPresets: { list: jest.fn(), add: jest.fn(), update: jest.fn(), softDelete: jest.fn(), restore: jest.fn() },
    hiddenPresets: { list: jest.fn(), hide: jest.fn(), show: jest.fn() },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  lastDeps = null;
  fakeDrinks = null;
  migrateMock.mockResolvedValue({ from: 0, to: 2 });
  createRepositoriesMock.mockImplementation((deps) => {
    lastDeps = deps;
    const repos = fakeRepositories(deps);
    fakeDrinks = repos.drinks;
    return repos;
  });
});

/** Renders the children a test passes, with a loading text and a retry button for errors. */
function ErrorView({ kind, errorText, onRetry }: StorageErrorProps) {
  return (
    <>
      <Text>{`error: ${kind}`}</Text>
      <Text>{errorText}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={onRetry}>
        <Text>Try again</Text>
      </Pressable>
    </>
  );
}

async function renderProvider(
  children: React.ReactNode,
  options: {
    open?: () => Promise<SqlDatabase>;
    requestPersistence?: () => Promise<PersistentStorageResult>;
  } = {},
) {
  await render(
    <StorageProvider
      renderLoading={() => <Text>Loading app</Text>}
      renderError={(props) => <ErrorView {...props} />}
      open={options.open ?? (async () => fakeDb)}
      now={() => 1_000}
      uuid={() => 'uuid-1'}
      requestPersistence={options.requestPersistence ?? (async () => 'unsupported')}>
      {children}
    </StorageProvider>,
  );
}

function ChildText() {
  return <Text>App ready</Text>;
}

/** Shows the data version, and captures the drink repository for the test to call. */
function VersionProbe() {
  const version = useDataVersion();
  const drinks = useDrinks();
  return <Text>{`version ${version} ${drinks ? 'has drinks' : ''}`}</Text>;
}

describe('StorageProvider startup', () => {
  it('shows the loading state, then the children after open and migrate succeed', async () => {
    let resolveOpen: (db: SqlDatabase) => void = () => {};
    const open = () => new Promise<SqlDatabase>((resolve) => { resolveOpen = resolve; });

    await renderProvider(<ChildText />, { open });

    expect(screen.getByText('Loading app')).toBeTruthy();
    expect(screen.queryByText('App ready')).toBeNull();

    await act(async () => {
      resolveOpen(fakeDb);
    });

    expect(await screen.findByText('App ready')).toBeTruthy();
    expect(screen.queryByText('Loading app')).toBeNull();
    expect(migrateMock).toHaveBeenCalledWith(fakeDb);
    expect(createRepositoriesMock).toHaveBeenCalledTimes(1);
  });

  it('shows the storage-unavailable error for a second tab or private window', async () => {
    await renderProvider(<ChildText />, {
      open: async () => {
        throw new Error('No modification allowed');
      },
    });

    expect(await screen.findByText('error: storage-unavailable')).toBeTruthy();
    expect(screen.getByText('No modification allowed')).toBeTruthy();
    expect(screen.queryByText('App ready')).toBeNull();
  });

  it('shows the newer-database error for a NewerDatabaseError', async () => {
    migrateMock.mockRejectedValueOnce(new NewerDatabaseError(3, 2));

    await renderProvider(<ChildText />);

    expect(await screen.findByText('error: newer-database')).toBeTruthy();
    expect(screen.getByText("Database version 3 is newer than this app's latest migration (2).")).toBeTruthy();
    expect(screen.queryByText('App ready')).toBeNull();
  });

  it('shows the unknown error for anything else', async () => {
    await renderProvider(<ChildText />, {
      open: async () => {
        throw new Error('disk on fire');
      },
    });

    expect(await screen.findByText('error: unknown')).toBeTruthy();
    expect(screen.getByText('disk on fire')).toBeTruthy();
  });

  it('re-opens the database when Try again is pressed, then shows the children', async () => {
    const open = jest.fn(async (): Promise<SqlDatabase> => fakeDb);
    open.mockRejectedValueOnce(new Error('No modification allowed'));

    await renderProvider(<ChildText />, { open });

    expect(await screen.findByText('error: storage-unavailable')).toBeTruthy();
    expect(open).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });

    expect(await screen.findByText('App ready')).toBeTruthy();
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe('persistence request (rule S3)', () => {
  it('calls requestPersistence exactly once after a successful open', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageResult> => 'granted');

    await renderProvider(<ChildText />, { requestPersistence });

    expect(await screen.findByText('App ready')).toBeTruthy();
    expect(requestPersistence).toHaveBeenCalledTimes(1);
  });

  it('does not call requestPersistence when the open fails', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageResult> => 'granted');

    await renderProvider(<ChildText />, {
      open: async () => {
        throw new Error('disk on fire');
      },
      requestPersistence,
    });

    expect(await screen.findByText('error: unknown')).toBeTruthy();
    expect(requestPersistence).not.toHaveBeenCalled();
  });

  it('keeps a failed persistence request from affecting storage', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageResult> => {
      throw new Error('navigator.storage is broken');
    });

    await renderProvider(<ChildText />, { requestPersistence });

    expect(await screen.findByText('App ready')).toBeTruthy();
    expect(screen.queryByText(/error:/)).toBeNull();
  });
});

describe('hooks', () => {
  it('increases useDataVersion after a write through a repository hook', async () => {
    function Writer() {
      const drinks = useDrinks();
      return (
        <>
          <VersionProbe />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add drink"
            onPress={() => {
              void drinks.add({ name: 'Test drink', caffeineMg: 95, takenAt: 1_000 });
            }}>
            <Text>Add drink</Text>
          </Pressable>
        </>
      );
    }

    await renderProvider(<Writer />);
    expect(await screen.findByText('version 0 has drinks')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Add drink' }));
    });

    expect(await screen.findByText('version 1 has drinks')).toBeTruthy();
    expect(fakeDrinks?.add).toHaveBeenCalledTimes(1);
  });

  it('increases useDataVersion when the repositories report a write directly', async () => {
    await renderProvider(<VersionProbe />);
    expect(await screen.findByText('version 0 has drinks')).toBeTruthy();

    await act(async () => {
      lastDeps?.onWrite();
      lastDeps?.onWrite();
    });

    expect(await screen.findByText('version 2 has drinks')).toBeTruthy();
  });

  it('returns the persistence result once the request resolves', async () => {
    function PersistenceProbe() {
      const result = usePersistentStorageResult();
      return <Text>{`persistence ${result ?? 'pending'}`}</Text>;
    }

    await renderProvider(<PersistenceProbe />, {
      requestPersistence: async () => 'denied',
    });

    expect(await screen.findByText('persistence denied')).toBeTruthy();
  });

  it('returns working repositories for the preset hooks', async () => {
    function PresetProbe() {
      const userPresets = useUserPresets();
      const hiddenPresets = useHiddenPresets();
      return <Text>{userPresets && hiddenPresets ? 'presets ready' : 'missing'}</Text>;
    }

    await renderProvider(<PresetProbe />);

    expect(await screen.findByText('presets ready')).toBeTruthy();
  });

  it.each([
    ['useDrinks', () => useDrinks()],
    ['useUserPresets', () => useUserPresets()],
    ['useHiddenPresets', () => useHiddenPresets()],
    ['useDataVersion', () => useDataVersion()],
    ['usePersistentStorageResult', () => usePersistentStorageResult()],
  ])('%s throws outside a ready provider', async (name, callHook) => {
    function Outside() {
      callHook();
      return null;
    }
    // The render error is expected, so keep React's console output out of the test log.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(async () => render(<Outside />)).rejects.toThrow(
        `${name} must be used inside a ready <StorageProvider>`,
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  it('useOptionalStorage returns null outside a ready provider instead of throwing', async () => {
    function Optional() {
      return <Text>{useOptionalStorage() === null ? 'no storage' : 'storage'}</Text>;
    }

    await render(<Optional />);

    expect(screen.getByText('no storage')).toBeTruthy();
  });
});
