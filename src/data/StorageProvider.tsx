// Opens the database, runs migrations, shows the loading or error UI, and gives screens their
// repositories (003a behaviors 1, 3, and 4, rules A2, A4, A5). This file doesn't import UI
// components (data rules), so the screens pass their loading and error views in as render props.
import { randomUUID } from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { openAppDatabase } from '@/data/db/expoSqlite';
import { migrate } from '@/data/db/migrations';
import type { SqlDatabase } from '@/data/db/sql';
import { classifyStorageError } from '@/data/errors';
import { createRepositories } from '@/data/repositories';
import type {
  DrinkRepository,
  HiddenPresetRepository,
  StorageErrorKind,
  UserPresetRepository,
} from '@/data/types';
import type { EpochMs } from '@/domain/types';
import { requestPersistentStorage } from '@/platform/storagePersistence';

/** The browser's answer to the persistence request (feature rule S3). */
export type PersistentStorageResult = 'granted' | 'denied' | 'unsupported';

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
  /** Asks the browser to keep storage. Defaults to `requestPersistentStorage`. */
  requestPersistence?(): Promise<PersistentStorageResult>;
}

/** What the hooks return once the database is ready. */
export interface StorageValue {
  drinks: DrinkRepository;
  userPresets: UserPresetRepository;
  hiddenPresets: HiddenPresetRepository;
  /** Increases after every successful write, so screens know to re-query (003a behavior 4). */
  dataVersion: number;
  persistence: PersistentStorageResult | null;
}

type ProviderState =
  | { phase: 'loading' }
  | { phase: 'error'; kind: StorageErrorKind; errorText: string }
  | {
      phase: 'ready';
      repos: Omit<StorageValue, 'dataVersion' | 'persistence'>;
      dataVersion: number;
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

export function StorageProvider({
  children,
  renderLoading,
  renderError,
  open = openAppDatabase,
  now = Date.now,
  uuid = randomUUID,
  requestPersistence = requestPersistentStorage,
}: StorageProviderProps) {
  const [state, setState] = useState<ProviderState>({ phase: 'loading' });
  const [persistence, setPersistence] = useState<PersistentStorageResult | null>(null);

  // Each open attempt gets a number. Only the newest attempt may update state, so a stale open
  // that finishes after a retry is ignored.
  const attemptRef = useRef(0);
  const mountedRef = useRef(false);
  const persistenceRequestedRef = useRef(false);

  // The latest injected functions, so `start` stays stable and the mount effect runs once.
  const injectedRef = useRef({ open, now, uuid, requestPersistence });
  useEffect(() => {
    injectedRef.current = { open, now, uuid, requestPersistence };
  });

  const start = useCallback(() => {
    const attempt = attemptRef.current + 1;
    attemptRef.current = attempt;
    const isCurrent = () => mountedRef.current && attemptRef.current === attempt;
    const injected = injectedRef.current;

    void (async () => {
      try {
        const db = await injected.open();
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
        setState({
          phase: 'ready',
          repos: { drinks: repos.drinks, userPresets: repos.userPresets, hiddenPresets: repos.hiddenPresets },
          dataVersion: 0,
        });

        // Once per app session, after the first successful open (rule S3). Its failure never
        // affects storage, so it's kept apart from the open and its errors are caught here.
        if (!persistenceRequestedRef.current) {
          persistenceRequestedRef.current = true;
          new Promise<PersistentStorageResult>((resolve) => resolve(injected.requestPersistence()))
            .then(
              (result) => {
                if (mountedRef.current) {
                  setPersistence(result);
                }
              },
              () => {
                if (mountedRef.current) {
                  setPersistence('unsupported');
                }
              },
            );
        }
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
    persistence,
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

/** The persistence request's result, or null while it's pending (feature rule S3). */
export function usePersistentStorageResult(): PersistentStorageResult | null {
  return useRequiredStorage('usePersistentStorageResult').persistence;
}
