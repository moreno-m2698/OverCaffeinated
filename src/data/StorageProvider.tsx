// Opens the database, runs migrations, shows the loading or error UI, and gives screens their
// repositories (003a behaviors 1, 3, and 4, rules A2, A4, A5). It also tracks persistent storage
// (003a behavior 3, feature rule S3 and decision D19), and holds the settings (004 G5). This file
// doesn't import UI components (data rules), so the screens pass their loading and error views in
// as render props.
import { randomUUID } from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { openAppDatabase } from '@/data/db/expoSqlite';
import { migrate } from '@/data/db/migrations';
import type { SqlDatabase } from '@/data/db/sql';
import { classifyStorageError } from '@/data/errors';
import { openWithRetry } from '@/data/openWithRetry';
import { createRepositories } from '@/data/repositories';
import type {
  DrinkRepository,
  HiddenPresetRepository,
  SettingsValue,
  StorageErrorKind,
  UserPresetRepository,
} from '@/data/types';
import type { EpochMs, Settings } from '@/domain/types';
import {
  dismissStorageNotice,
  isStorageNoticeDismissed,
  persistentStorageStatus,
  requestPersistentStorage,
  type PersistentStorageStatus,
} from '@/platform/storagePersistence';

export interface StorageErrorProps {
  kind: StorageErrorKind;
  /** The technical error text, for support and bug reports. */
  errorText: string;
  /** Repeats the open from scratch. */
  onRetry(): void;
}

export interface StorageProviderProps {
  children: ReactNode;
  /** Shown while the database opens and migrates. */
  renderLoading(): ReactNode;
  /** Shown when the database can't be opened or migrated. */
  renderError(props: StorageErrorProps): ReactNode;
  /** Opens the database. Tests pass a fake. Defaults to `openAppDatabase`. */
  open?(): Promise<SqlDatabase>;
  /** Clock for the repositories. Defaults to `Date.now`. */
  now?(): EpochMs;
  /** ID generator for the repositories. Defaults to expo-crypto's `randomUUID`. */
  uuid?(): string;
  /** Checks the persistent storage status without prompting (rule S3). Defaults to `persistentStorageStatus`. */
  checkPersistence?(): Promise<PersistentStorageStatus>;
  /** Asks the browser to keep storage (rule S3). Defaults to `requestPersistentStorage`. */
  requestPersistence?(): Promise<PersistentStorageStatus>;
  /** Whether the user dismissed the storage notice. Defaults to `isStorageNoticeDismissed`. */
  isNoticeDismissed?(): boolean;
  /** Remembers that the user dismissed the storage notice. Defaults to `dismissStorageNotice`. */
  dismissNotice?(): void;
}

/** What `usePersistentStorage` returns (feature rule S3, behavior 29). */
export interface PersistentStorage {
  /** null until the first check finishes. */
  status: PersistentStorageStatus | null;
  /** "Ask again": asks the browser again and updates `status`. */
  request(): Promise<void>;
  /** True once the user has dismissed the notice on this device. */
  dismissed: boolean;
  /** "Dismiss": hides the notice and remembers it on this device. */
  dismiss(): void;
  /**
   * Read-only (feature 003c rule C4): true once the log has a drink, either from startup or from
   * this session's first successful add. Tracked from the same startup check as the first-drink
   * request, so it doesn't load the log again.
   */
  hasDrinks: boolean;
}

/** What the hooks return once the database is ready. */
export interface StorageValue {
  drinks: DrinkRepository;
  userPresets: UserPresetRepository;
  hiddenPresets: HiddenPresetRepository;
  /** Increases after every successful write, so screens know to re-query (003a behavior 4). */
  dataVersion: number;
  persistence: PersistentStorage;
  /** The settings and their save functions (004 G5). Settings writes don't change `dataVersion`. */
  settings: SettingsValue;
}

/** The settings save functions. They're created once per open, so their identities are stable. */
type SettingsActions = Pick<SettingsValue, 'set' | 'confirmSleep' | 'clearBedtime'>;

type ProviderState =
  | { phase: 'loading' }
  | { phase: 'error'; kind: StorageErrorKind; errorText: string }
  | {
      phase: 'ready';
      repos: Pick<StorageValue, 'drinks' | 'userPresets' | 'hiddenPresets'>;
      dataVersion: number;
      settings: Settings;
      actions: SettingsActions;
    };

const StorageContext = createContext<StorageValue | null>(null);

/** Calls the error render prop inside a child component, so the provider's render stays simple. */
function ErrorSlot({
  render,
  ...props
}: StorageErrorProps & { render(props: StorageErrorProps): ReactNode }) {
  return <>{render(props)}</>;
}

/** The error text: the message if there is one, otherwise the thrown value itself. */
function errorText(error: unknown): string {
  const message = (error as { message?: unknown } | null | undefined)?.message;
  return String(message ?? error);
}

/**
 * Runs a persistence adapter call. A failure counts as 'unsupported' and never reaches storage
 * (feature rule S3: denied never blocks, and a failed check or request changes nothing else).
 */
async function settle(call: () => Promise<PersistentStorageStatus>): Promise<PersistentStorageStatus> {
  try {
    return await call();
  } catch {
    return 'unsupported';
  }
}

export function StorageProvider({
  children,
  renderLoading,
  renderError,
  open = openAppDatabase,
  now = Date.now,
  uuid = randomUUID,
  checkPersistence = persistentStorageStatus,
  requestPersistence = requestPersistentStorage,
  isNoticeDismissed = isStorageNoticeDismissed,
  dismissNotice = dismissStorageNotice,
}: StorageProviderProps) {
  const [state, setState] = useState<ProviderState>({ phase: 'loading' });
  const [status, setStatus] = useState<PersistentStorageStatus | null>(null);
  const [dismissed, setDismissed] = useState(() => isNoticeDismissed());
  const [hasDrinks, setHasDrinks] = useState(false);

  // Each open attempt gets a number. Only the newest attempt may update state, so a stale open
  // that finishes after a retry is ignored.
  const attemptRef = useRef(0);
  const mountedRef = useRef(false);

  // The latest injected functions, so `start` stays stable and the mount effect runs once.
  const injectedRef = useRef({ open, now, uuid, checkPersistence, requestPersistence, dismissNotice });
  useEffect(() => {
    injectedRef.current = { open, now, uuid, checkPersistence, requestPersistence, dismissNotice };
  });

  const start = useCallback(() => {
    const attempt = attemptRef.current + 1;
    attemptRef.current = attempt;
    const isCurrent = () => mountedRef.current && attemptRef.current === attempt;
    const injected = injectedRef.current;

    void (async () => {
      try {
        // Retry the page-load race where the previous page still holds the file handles.
        const db = await openWithRetry(injected.open, isCurrent);
        await migrate(db);
        if (!isCurrent()) {
          return;
        }

        const repos = createRepositories({
          db,
          now: injected.now,
          uuid: injected.uuid,
          onWrite: () => {
            if (!isCurrent()) {
              return;
            }
            setState((prev) =>
              prev.phase === 'ready' ? { ...prev, dataVersion: prev.dataVersion + 1 } : prev,
            );
          },
        });

        // Rule G5: the settings are read before the app is ready, so no screen sees the defaults
        // in place of the stored values. A failed read goes to the error screen, below.
        const initialSettings = await repos.settings.get();
        if (!isCurrent()) {
          return;
        }

        // Rule G5: a write updates the held settings only after the write resolves, and a failed
        // write rejects to the caller and changes nothing. None of these writes bumps dataVersion.
        const applySettings = (update: (prev: Settings) => Settings) => {
          if (isCurrent()) {
            setState((prev) =>
              prev.phase === 'ready' ? { ...prev, settings: update(prev.settings) } : prev,
            );
          }
        };
        const actions: SettingsActions = {
          set: async (key, value) => {
            await repos.settings.set(key, value);
            applySettings((prev) => ({ ...prev, [key]: value }) as Settings);
          },
          confirmSleep: async (bedtime, sleepMinutes) => {
            await repos.settings.confirmSleep(bedtime, sleepMinutes);
            applySettings((prev) => ({ ...prev, bedtime, sleepMinutes }));
          },
          clearBedtime: async () => {
            await repos.settings.clearBedtime();
            applySettings((prev) => ({ ...prev, bedtime: null }));
          },
        };

        // Rule S3: the first drink logged into an empty log asks the browser for persistent
        // storage, once. Whether the log was empty is read at startup, before this session's
        // first add can count. This loads every drink, which is fine at the current data sizes.
        // A cheap count would be better once the log grows. If the read fails, it counts as
        // "not empty", so no prompt appears and storage isn't affected.
        const logWasEmpty = repos.drinks
          .listInRange({ start: Number.MIN_SAFE_INTEGER, end: Number.MAX_SAFE_INTEGER })
          .then(
            (rows) => rows.length === 0,
            () => false,
          );
        // Rule C4: the same startup read tells the notice whether any drink exists (a failed read
        // counts as "not empty", as above).
        void logWasEmpty.then((empty) => {
          if (!empty && mountedRef.current) {
            setHasDrinks(true);
          }
        });
        let firstDrinkSeen = false;
        const drinks: DrinkRepository = {
          ...repos.drinks,
          add: async (drink) => {
            const entry = await repos.drinks.add(drink);
            if (mountedRef.current) {
              setHasDrinks(true);
            }
            if (!firstDrinkSeen) {
              firstDrinkSeen = true;
              if (await logWasEmpty) {
                // Not awaited, so the add returns while the browser may still be prompting.
                void settle(() => injected.requestPersistence()).then((next) => {
                  if (mountedRef.current) {
                    setStatus(next);
                  }
                });
              }
            }
            return entry;
          },
        };

        setState({
          phase: 'ready',
          repos: { drinks, userPresets: repos.userPresets, hiddenPresets: repos.hiddenPresets },
          dataVersion: 0,
          settings: initialSettings,
          actions,
        });

        // Rule S3: check the status once the database is open. The check never prompts.
        void settle(() => injected.checkPersistence()).then((next) => {
          if (isCurrent()) {
            setStatus(next);
          }
        });
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        setState({ phase: 'error', kind: classifyStorageError(error), errorText: errorText(error) });
      }
    })();
  }, []);

  // Retry shows the loading state at once, then runs the open again from scratch.
  const retry = useCallback(() => {
    setState({ phase: 'loading' });
    start();
  }, [start]);

  useEffect(() => {
    mountedRef.current = true;
    start();
    return () => {
      mountedRef.current = false;
    };
  }, [start]);

  // "Ask again" (behavior 29): asks the browser again and shows the answer.
  const request = useCallback(async () => {
    const next = await settle(() => injectedRef.current.requestPersistence());
    if (mountedRef.current) {
      setStatus(next);
    }
  }, []);

  const dismiss = useCallback(() => {
    injectedRef.current.dismissNotice();
    setDismissed(true);
  }, []);

  if (state.phase === 'loading') {
    return <>{renderLoading()}</>;
  }
  if (state.phase === 'error') {
    return (
      <ErrorSlot
        render={renderError}
        kind={state.kind}
        errorText={state.errorText}
        onRetry={retry}
      />
    );
  }

  const value: StorageValue = {
    ...state.repos,
    dataVersion: state.dataVersion,
    persistence: { status, request, dismissed, dismiss, hasDrinks },
    settings: { settings: state.settings, ...state.actions },
  };
  return <StorageContext.Provider value={value}>{children}</StorageContext.Provider>;
}

/**
 * Returns the storage values, or null outside a ready provider. Use it where a screen should
 * still render without storage (the development test button, PD6).
 */
export function useOptionalStorage(): StorageValue | null {
  return useContext(StorageContext);
}

function useRequiredStorage(hookName: string): StorageValue {
  const value = useContext(StorageContext);
  if (!value) {
    throw new Error(
      `${hookName} must be used inside a ready <StorageProvider>. Check that the screen is under the root layout.`,
    );
  }
  return value;
}

export function useDrinks(): DrinkRepository {
  return useRequiredStorage('useDrinks').drinks;
}

export function useUserPresets(): UserPresetRepository {
  return useRequiredStorage('useUserPresets').userPresets;
}

export function useHiddenPresets(): HiddenPresetRepository {
  return useRequiredStorage('useHiddenPresets').hiddenPresets;
}

export function useDataVersion(): number {
  return useRequiredStorage('useDataVersion').dataVersion;
}

/** The persistent storage status and the notice's state (feature rule S3, behavior 29). */
export function usePersistentStorage(): PersistentStorage {
  return useRequiredStorage('usePersistentStorage').persistence;
}

/**
 * The user's settings and their save functions (feature 004 rule G5). `settings` changes only
 * after a save succeeds, so a failed save leaves it as it was.
 */
export function useSettings(): SettingsValue {
  return useRequiredStorage('useSettings').settings;
}
