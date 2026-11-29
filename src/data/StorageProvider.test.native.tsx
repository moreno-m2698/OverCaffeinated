// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The database, migrations,
// and repositories are replaced with fakes, so no SQLite engine is needed.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';

import { NewerDatabaseError } from '@/data/db/NewerDatabaseError';
import type { SqlDatabase } from '@/data/db/sql';
import { migrate } from '@/data/db/migrations';
import { createRepositories } from '@/data/repositories';
import {
  StorageProvider,
  type PersistentStorage,
  type StorageErrorProps,
  useDataVersion,
  useDrinks,
  useHiddenPresets,
  useOptionalStorage,
  usePersistentStorage,
  useSettings,
  useUserPresets,
} from '@/data/StorageProvider';
import type { DrinkEntry, DrinkRepository, RepositoryDeps, SettingsValue } from '@/data/types';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import type { InstantSettingKey, Settings } from '@/domain/types';
import type { PersistentStorageStatus } from '@/platform/storagePersistence';

// The retry has its own tests (src/data/openWithRetry.test.ts). Here, open once so error
// paths show at once.
jest.mock('@/data/openWithRetry', () => ({
  openWithRetry: (open: () => Promise<unknown>) => open(),
}));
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
/** The drinks the fake database already holds at startup (the log's state before this session). */
let startingDrinks: DrinkEntry[] = [];

/** The settings the fake settings repository holds. Each test starts from the defaults. */
let storedSettings: Settings = { ...DEFAULT_SETTINGS };

/** A fake settings repository. Each method is a mock, so a test can make one call fail. */
interface FakeSettings {
  get: jest.Mock;
  set: jest.Mock;
  confirmSleep: jest.Mock;
  clearBedtime: jest.Mock;
}

let fakeSettings: FakeSettings;

function makeFakeSettings(): FakeSettings {
  return {
    get: jest.fn(async () => storedSettings),
    set: jest.fn(async (key: InstantSettingKey, value: Settings[InstantSettingKey]) => {
      storedSettings = { ...storedSettings, [key]: value } as Settings;
    }),
    confirmSleep: jest.fn(async (bedtime: Settings['bedtime'], sleepMinutes: number) => {
      storedSettings = { ...storedSettings, bedtime, sleepMinutes };
    }),
    clearBedtime: jest.fn(async () => {
      storedSettings = { ...storedSettings, bedtime: null };
    }),
  };
}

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
    listInRange: jest.fn(async () => startingDrinks),
    recentPresetIds: jest.fn(async () => []),
    logAgain: jest.fn(),
  };
  return {
    drinks,
    userPresets: { list: jest.fn(), add: jest.fn(), update: jest.fn(), softDelete: jest.fn(), restore: jest.fn() },
    hiddenPresets: { list: jest.fn(), hide: jest.fn(), show: jest.fn() },
    settings: fakeSettings,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  lastDeps = null;
  startingDrinks = [];
  storedSettings = { ...DEFAULT_SETTINGS };
  fakeSettings = makeFakeSettings();
  migrateMock.mockResolvedValue({ from: 0, to: 2 });
  createRepositoriesMock.mockImplementation((deps) => {
    lastDeps = deps;
    return fakeRepositories(deps);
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

type Status = () => Promise<PersistentStorageStatus>;

interface RenderOptions {
  open?: () => Promise<SqlDatabase>;
  checkPersistence?: Status;
  requestPersistence?: Status;
  isNoticeDismissed?: () => boolean;
  dismissNotice?: () => void;
}

async function renderProvider(children: React.ReactNode, options: RenderOptions = {}) {
  await render(
    <StorageProvider
      renderLoading={() => <Text>Loading app</Text>}
      renderError={(props) => <ErrorView {...props} />}
      open={options.open ?? (async () => fakeDb)}
      now={() => 1_000}
      uuid={() => 'uuid-1'}
      checkPersistence={options.checkPersistence ?? (async () => 'unsupported')}
      requestPersistence={options.requestPersistence ?? (async () => 'unsupported')}
      isNoticeDismissed={options.isNoticeDismissed ?? (() => false)}
      dismissNotice={options.dismissNotice ?? (() => {})}>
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

interface Captured {
  drinks: DrinkRepository;
  persistence: PersistentStorage;
}

/** The latest values the probe saw, so a test can call the drink and persistence functions. */
let captured: Captured | null = null;

function current(): Captured {
  if (!captured) {
    throw new Error('Probe has not rendered yet');
  }
  return captured;
}

/** Shows the persistence status, and captures the drinks and persistence values for the test. */
function Probe() {
  const drinks = useDrinks();
  const persistence = usePersistentStorage();
  useEffect(() => {
    captured = { drinks, persistence };
  });
  const notice = persistence.dismissed ? ', dismissed' : '';
  return <Text>{`status ${persistence.status ?? 'pending'}${notice}`}</Text>;
}

function drinkEntry(): DrinkEntry {
  return {
    id: 'existing-1',
    name: 'Brewed coffee',
    caffeineMg: 95,
    takenAt: 500,
    presetId: 'brewed-coffee-8floz',
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: null,
    mgPer100ml: null,
    createdAt: 500,
    updatedAt: 500,
    deletedAt: null,
  };
}

/** Logs one drink through the drink hook, as a screen would. */
async function logDrink() {
  await act(async () => {
    await current().drinks.add({ name: 'Test drink', caffeineMg: 95, takenAt: 1_000 });
  });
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

describe('persistent storage (003a behavior 3, feature rule S3)', () => {
  it('003a-16 (feature 30): startup calls checkPersistence and never requestPersistence', async () => {
    const checkPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => 'granted');
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => 'granted');

    await renderProvider(<Probe />, { checkPersistence, requestPersistence });

    expect(await screen.findByText('status granted')).toBeTruthy();
    expect(checkPersistence).toHaveBeenCalledTimes(1);
    expect(requestPersistence).not.toHaveBeenCalled();
  });

  it('003a-16 (feature 30): the first add into an empty log requests once and updates status', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => 'denied');

    await renderProvider(<Probe />, { requestPersistence });
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    await logDrink();

    expect(await screen.findByText('status denied')).toBeTruthy();
    expect(requestPersistence).toHaveBeenCalledTimes(1);
  });

  it('003a-16 (feature 30): a second add doesn\'t request again', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => 'granted');

    await renderProvider(<Probe />, { requestPersistence });
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    await logDrink();
    expect(await screen.findByText('status granted')).toBeTruthy();
    await logDrink();
    await logDrink();

    expect(requestPersistence).toHaveBeenCalledTimes(1);
  });

  it('003a-16 (feature 30): with a drink already logged at startup, the first add doesn\'t request', async () => {
    startingDrinks = [drinkEntry()];
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => 'granted');

    await renderProvider(<Probe />, { requestPersistence });
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    await logDrink();

    expect(requestPersistence).not.toHaveBeenCalled();
    expect(screen.getByText('status unsupported')).toBeTruthy();
  });

  it('003a-16 (feature 30): the add returns without waiting for the browser\'s prompt', async () => {
    const requestPersistence = jest.fn(() => new Promise<PersistentStorageStatus>(() => {}));

    await renderProvider(<Probe />, { requestPersistence });
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    const added = await current().drinks.add({ name: 'Test drink', caffeineMg: 95, takenAt: 1_000 });

    expect(added.name).toBe('Test drink');
    expect(requestPersistence).toHaveBeenCalledTimes(1);
  });

  it('003a-16 (feature 30): request() asks again and updates status', async () => {
    const requestPersistence = jest
      .fn<Promise<PersistentStorageStatus>, []>()
      .mockResolvedValueOnce('denied')
      .mockResolvedValueOnce('granted');
    startingDrinks = [drinkEntry()];

    await renderProvider(<Probe />, { requestPersistence });
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    await act(async () => {
      await current().persistence.request();
    });

    expect(await screen.findByText('status denied')).toBeTruthy();
    await act(async () => {
      await current().persistence.request();
    });

    expect(await screen.findByText('status granted')).toBeTruthy();
    expect(requestPersistence).toHaveBeenCalledTimes(2);
  });

  it('003a-16 (feature 30): dismiss() calls dismissNotice and sets dismissed', async () => {
    const dismissNotice = jest.fn();

    await renderProvider(<Probe />, { dismissNotice });
    expect(await screen.findByText('status unsupported')).toBeTruthy();
    expect(current().persistence.dismissed).toBe(false);

    await act(async () => {
      current().persistence.dismiss();
    });

    expect(dismissNotice).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('status unsupported, dismissed')).toBeTruthy();
  });

  it('003a-16 (feature 30): dismissed starts from isNoticeDismissed at startup', async () => {
    const isNoticeDismissed = jest.fn(() => true);

    await renderProvider(<Probe />, { isNoticeDismissed });

    expect(await screen.findByText('status unsupported, dismissed')).toBeTruthy();
    expect(isNoticeDismissed).toHaveBeenCalled();
  });

  it('003a-16 (feature 30): a failed check becomes unsupported and storage stays ready', async () => {
    const checkPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => {
      throw new Error('navigator.storage is broken');
    });

    await renderProvider(
      <>
        <ChildText />
        <Probe />
      </>,
      { checkPersistence },
    );

    expect(await screen.findByText('status unsupported')).toBeTruthy();
    expect(screen.getByText('App ready')).toBeTruthy();
    expect(screen.queryByText(/error:/)).toBeNull();
  });

  it('003a-16 (feature 30): a failed request on the first add becomes unsupported and the add still succeeds', async () => {
    const requestPersistence = jest.fn(async (): Promise<PersistentStorageStatus> => {
      throw new Error('navigator.storage is broken');
    });

    await renderProvider(
      <>
        <ChildText />
        <Probe />
      </>,
      { requestPersistence },
    );
    expect(await screen.findByText('status unsupported')).toBeTruthy();

    await logDrink();

    expect(requestPersistence).toHaveBeenCalledTimes(1);
    expect(screen.getByText('App ready')).toBeTruthy();
    expect(screen.queryByText(/error:/)).toBeNull();
    expect(current().persistence.status).toBe('unsupported');
  });

  it('003a-16 (feature 30): a failed request() becomes unsupported and storage stays ready', async () => {
    const requestPersistence = jest
      .fn<Promise<PersistentStorageStatus>, []>()
      .mockResolvedValueOnce('granted')
      .mockRejectedValueOnce(new Error('persist() threw'));

    await renderProvider(
      <>
        <ChildText />
        <Probe />
      </>,
      { requestPersistence },
    );
    await logDrink();
    expect(await screen.findByText('status granted')).toBeTruthy();

    await act(async () => {
      await current().persistence.request();
    });

    expect(await screen.findByText('status unsupported')).toBeTruthy();
    expect(screen.getByText('App ready')).toBeTruthy();
  });
});

/**
 * Shows whether any drink is logged, from the read-only hasDrinks flag (feature 003c rule C4). It
 * also captures the drink repository, so a test logs through this provider and not a stale one.
 */
function HasDrinksProbe() {
  const drinks = useDrinks();
  const persistence = usePersistentStorage();
  useEffect(() => {
    captured = { drinks, persistence };
  });
  return <Text>{persistence.hasDrinks ? 'logged: yes' : 'logged: no'}</Text>;
}

describe('hasDrinks (feature 003c rule C4)', () => {
  it('003c-C4: is false with an empty log at startup', async () => {
    await renderProvider(<HasDrinksProbe />);

    expect(await screen.findByText('logged: no')).toBeTruthy();
    // Let the startup read settle, so a late "true" would show up.
    await act(async () => {});
    expect(screen.getByText('logged: no')).toBeTruthy();
  });

  it('003c-C4: is true at startup when drinks already exist', async () => {
    startingDrinks = [drinkEntry()];

    await renderProvider(<HasDrinksProbe />);

    expect(await screen.findByText('logged: yes')).toBeTruthy();
  });

  it('003c-C4: becomes true after the first successful add', async () => {
    await renderProvider(<HasDrinksProbe />);
    expect(await screen.findByText('logged: no')).toBeTruthy();

    await logDrink();

    expect(await screen.findByText('logged: yes')).toBeTruthy();
  });

  it('003c-C4: stays true after later adds', async () => {
    await renderProvider(<HasDrinksProbe />);
    expect(await screen.findByText('logged: no')).toBeTruthy();

    await logDrink();
    await logDrink();

    expect(await screen.findByText('logged: yes')).toBeTruthy();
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
    ['usePersistentStorage', () => usePersistentStorage()],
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

/** Captures the settings value for the test. It's set in an effect, so it's the latest render's. */
let capturedSettings: SettingsValue | null = null;

/** Every sleep threshold the probe rendered, in order, so a test can check the first render. */
let renderedThresholds: number[] = [];

function currentSettings(): SettingsValue {
  if (!capturedSettings) {
    throw new Error('Settings probe has not rendered yet');
  }
  return capturedSettings;
}

/** The text a probe shows under a test ID. */
function shown(testId: string): string {
  return String(screen.getByTestId(testId).props.children);
}

/** Shows the stored settings and the data version (G5), and captures the settings value. */
function SettingsProbe() {
  const settings = useSettings();
  const version = useDataVersion();
  const { bedtime, sleepMinutes, sleepThresholdMg, dailyLimitMg, volumeUnit } = settings.settings;
  renderedThresholds.push(sleepThresholdMg);
  useEffect(() => {
    capturedSettings = settings;
  });
  return (
    <>
      <Text testID="threshold">{sleepThresholdMg}</Text>
      <Text testID="limit">{dailyLimitMg}</Text>
      <Text testID="unit">{volumeUnit ?? 'device'}</Text>
      <Text testID="bedtime">
        {bedtime ? `${bedtime.hour}:${String(bedtime.minute).padStart(2, '0')}` : 'none'}
      </Text>
      <Text testID="sleep">{sleepMinutes}</Text>
      <Text testID="version">{version}</Text>
    </>
  );
}

describe('settings (004 G5)', () => {
  beforeEach(() => {
    capturedSettings = null;
    renderedThresholds = [];
  });

  it('004-5 (G5): the first ready render has the stored settings, not the defaults', async () => {
    const stored = DEFAULT_SETTINGS.sleepThresholdMg + 5;
    storedSettings = { ...DEFAULT_SETTINGS, sleepThresholdMg: stored, volumeUnit: 'floz' };

    await renderProvider(<SettingsProbe />);

    expect(await screen.findByTestId('threshold')).toBeTruthy();
    expect(renderedThresholds[0]).toBe(stored);
    expect(renderedThresholds).not.toContain(DEFAULT_SETTINGS.sleepThresholdMg);
    expect(shown('unit')).toBe('floz');
    expect(fakeSettings.get).toHaveBeenCalledTimes(1);
  });

  it('004-5 (G5): a failed settings read shows the storage error screen', async () => {
    fakeSettings.get.mockRejectedValueOnce(new Error('settings read failed'));

    await renderProvider(<SettingsProbe />);

    expect(await screen.findByText('error: unknown')).toBeTruthy();
    expect(screen.getByText('settings read failed')).toBeTruthy();
    expect(screen.queryByTestId('threshold')).toBeNull();
  });

  it('004-5 (G5): a saved change reaches useSettings() without a reload or a data-version change', async () => {
    await renderProvider(<SettingsProbe />);
    expect(await screen.findByTestId('limit')).toBeTruthy();

    await act(async () => {
      await currentSettings().set('dailyLimitMg', 500);
    });

    expect(fakeSettings.set).toHaveBeenCalledWith('dailyLimitMg', 500);
    expect(shown('limit')).toBe('500');
    expect(shown('version')).toBe('0');
  });

  it('004-6 (G6): a failed save rejects, and useSettings() keeps the stored value', async () => {
    fakeSettings.set.mockRejectedValueOnce(new Error('disk full'));
    await renderProvider(<SettingsProbe />);
    expect(await screen.findByTestId('limit')).toBeTruthy();

    await act(async () => {
      await expect(currentSettings().set('dailyLimitMg', 500)).rejects.toThrow('disk full');
    });

    expect(shown('limit')).toBe(String(DEFAULT_SETTINGS.dailyLimitMg));
    expect(shown('version')).toBe('0');
  });

  it('004-5 (G5): confirmSleep updates both bedtime and duration only after it resolves', async () => {
    let finishSave: () => void = () => {};
    fakeSettings.confirmSleep.mockImplementationOnce(
      () => new Promise<void>((resolve) => { finishSave = resolve; }),
    );
    await renderProvider(<SettingsProbe />);
    expect(await screen.findByTestId('bedtime')).toBeTruthy();

    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = currentSettings().confirmSleep({ hour: 22, minute: 30 }, 480);
    });

    // The save is still in flight, so the previous values stay.
    expect(shown('bedtime')).toBe('none');
    expect(shown('sleep')).toBe(String(DEFAULT_SETTINGS.sleepMinutes));

    await act(async () => {
      finishSave();
      await pending;
    });

    expect(shown('bedtime')).toBe('22:30');
    expect(shown('sleep')).toBe('480');
    expect(shown('version')).toBe('0');
  });

  it('004-6 (G6): a failed confirm keeps the previously confirmed bedtime and duration', async () => {
    await renderProvider(<SettingsProbe />);
    expect(await screen.findByTestId('bedtime')).toBeTruthy();
    await act(async () => {
      await currentSettings().confirmSleep({ hour: 23, minute: 0 }, 360);
    });
    fakeSettings.confirmSleep.mockRejectedValueOnce(new Error('disk full'));

    await act(async () => {
      await expect(currentSettings().confirmSleep({ hour: 1, minute: 0 }, 300)).rejects.toThrow('disk full');
    });

    expect(shown('bedtime')).toBe('23:00');
    expect(shown('sleep')).toBe('360');
  });

  it('004-5 (G5): clearBedtime sets bedtime to not set and keeps the duration', async () => {
    await renderProvider(<SettingsProbe />);
    expect(await screen.findByTestId('bedtime')).toBeTruthy();
    await act(async () => {
      await currentSettings().confirmSleep({ hour: 7, minute: 15 }, 420);
    });

    await act(async () => {
      await currentSettings().clearBedtime();
    });

    expect(shown('bedtime')).toBe('none');
    expect(shown('sleep')).toBe('420');
  });

  it('004-5 (G5): useSettings throws outside a ready provider', async () => {
    function Outside() {
      useSettings();
      return null;
    }
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(async () => render(<Outside />)).rejects.toThrow(
        'useSettings must be used inside a ready <StorageProvider>',
      );
    } finally {
      consoleError.mockRestore();
    }
  });
});
