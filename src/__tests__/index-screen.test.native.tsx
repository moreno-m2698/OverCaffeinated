// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The repositories and the
// persistent storage state are fakes behind the StorageProvider hooks, the router is a fake behind
// expo-router, and time is faked. The real useToday hook runs, so the day moves at midnight.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Index from '@/app/index';
import { UndoProvider } from '@/components/UndoBar';
import type { PersistentStorage } from '@/data/StorageProvider';
import type { DrinkEntry } from '@/data/types';
import { announce } from '@/platform/announce';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  Link: () => null,
}));

const mockDrinks = {
  add: jest.fn(),
  update: jest.fn(),
  softDelete: jest.fn(async () => {}),
  restore: jest.fn(async () => {}),
  listInRange: jest.fn(),
  recentPresetIds: jest.fn(),
  logAgain: jest.fn(),
};

const mockPersistence: PersistentStorage = {
  status: 'unsupported',
  request: jest.fn(async () => {}),
  dismissed: false,
  dismiss: jest.fn(),
  hasDrinks: false,
};

let mockDataVersion = 0;

jest.mock('@/data/StorageProvider', () => ({
  useDrinks: () => mockDrinks,
  useDataVersion: () => mockDataVersion,
  usePersistentStorage: () => mockPersistence,
}));

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
}));

const announceMock = announce as jest.MockedFunction<typeof announce>;

// Fixed safe-area insets, so the screen renders the same on every platform.
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// Fixed local times on 28 November 2026. "Now" is 12:00 that day.
const NOW = new Date(2026, 10, 28, 12, 0, 0).getTime();
const YESTERDAY_2350 = new Date(2026, 10, 27, 23, 50).getTime();
const TODAY_0915 = new Date(2026, 10, 28, 9, 15).getTime();
const TODAY_1100 = new Date(2026, 10, 28, 11, 0).getTime();
const TOMORROW_0030 = new Date(2026, 10, 29, 0, 30).getTime();

function drink(overrides: Partial<DrinkEntry> & Pick<DrinkEntry, 'id' | 'takenAt'>): DrinkEntry {
  return {
    name: 'Brewed coffee',
    caffeineMg: 95,
    presetId: null,
    servingLabel: null,
    volumeMl: null,
    mgPer100ml: null,
    createdAt: overrides.takenAt,
    updatedAt: overrides.takenAt,
    deletedAt: null,
    ...overrides,
  };
}

let logWithStore: DrinkEntry[] = [];

/** Serves the log from `logWithStore`, filtered by the range the screen asks for. */
function serveLog() {
  mockDrinks.listInRange.mockImplementation(
    async ({ start, end }: { start: number; end: number }) =>
      logWithStore.filter((d) => d.deletedAt === null && d.takenAt >= start && d.takenAt < end),
  );
}

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <UndoProvider>
        <Index />
      </UndoProvider>
    </SafeAreaProvider>,
  );
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('Today screen', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    jest.clearAllMocks();
    mockDataVersion = 0;
    mockPersistence.status = 'unsupported';
    mockPersistence.hasDrinks = false;
    mockPersistence.dismissed = false;
    logWithStore = [
      drink({ id: 'morning', name: 'Brewed coffee', takenAt: TODAY_0915, caffeineMg: 95 }),
      drink({ id: 'late', name: 'Green tea', takenAt: TODAY_1100, caffeineMg: 30.6 }),
      drink({ id: 'yesterday', name: 'Cola', takenAt: YESTERDAY_2350, caffeineMg: 40 }),
    ];
    serveLog();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('shows the Today heading, the total of today only, and the estimates disclaimer', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
    // 95 + 30.6 = 125.6, rounded to 126. Yesterday's 40 mg isn't counted.
    expect(screen.getByText('Today: 126 mg')).toBeTruthy();
    expect(screen.getByText('Caffeine estimates only. Not medical advice.')).toBeTruthy();
  });

  it('lists today drinks newest first and leaves out yesterday', async () => {
    await renderScreen();

    const names = screen.getAllByRole('button', { name: /^Edit / }).map((b) => b.props.accessibilityLabel);
    expect(names).toEqual(['Edit Green tea', 'Edit Brewed coffee']);
    expect(screen.queryByText('Cola')).toBeNull();
  });

  it('asks the log for today only', async () => {
    await renderScreen();

    expect(mockDrinks.listInRange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 28).getTime(),
      end: new Date(2026, 10, 29).getTime(),
    });
  });

  it('shows the empty state when nothing is logged today', async () => {
    logWithStore = [drink({ id: 'old', takenAt: YESTERDAY_2350 })];
    serveLog();
    await renderScreen();

    expect(screen.getByText('Nothing logged today. Tap Add drink to log one.')).toBeTruthy();
    expect(screen.getByText('Today: 0 mg')).toBeTruthy();
  });

  it('has no development test button', async () => {
    await renderScreen();

    expect(screen.queryByText(/test drink/i)).toBeNull();
  });

  it('pushes the add and my-drinks routes from its buttons', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add drink' }));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/add');

    await fireEvent.press(screen.getByRole('button', { name: 'My drinks' }));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/my-drinks');
  });

  it('pushes the settings route from its Settings button', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));

    expect(mockRouter.push).toHaveBeenLastCalledWith('/settings');
  });

  it('pushes the about route from the About the estimates link at the bottom', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('link', { name: 'About the estimates' }));

    expect(mockRouter.push).toHaveBeenLastCalledWith('/about');
  });

  it('pushes the edit route for a drink', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Brewed coffee' }));

    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: '/drink/[id]',
      params: { id: 'morning' },
    });
  });

  it('re-reads the log when the data version changes', async () => {
    const view = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <UndoProvider>
          <Index />
        </UndoProvider>
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Today: 126 mg')).toBeTruthy();

    logWithStore = [...logWithStore, drink({ id: 'new', takenAt: TODAY_1100, caffeineMg: 100 })];
    serveLog();
    mockDataVersion = 1;
    // A new element, so React renders the screen again and it reads the log again.
    await view.rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <UndoProvider>
          <Index />
        </UndoProvider>
      </SafeAreaProvider>,
    );
    await act(async () => {});

    expect(screen.getByText('Today: 226 mg')).toBeTruthy();
  });

  it('moves to the new day at midnight without a reload', async () => {
    jest.useFakeTimers({ now: NOW });
    // Before midnight, the 00:30 drink tomorrow isn't in today's list.
    logWithStore = [...logWithStore, drink({ id: 'after', name: 'Late espresso', takenAt: TOMORROW_0030, caffeineMg: 64 })];
    serveLog();
    await renderScreen();
    expect(screen.queryByText('Late espresso')).toBeNull();
    expect(screen.getByText('Today: 126 mg')).toBeTruthy();

    // Advance past midnight (the timer fires shortly after the day ends).
    await advance(13 * 60 * 60 * 1000 + 1000);

    expect(screen.getByText('Late espresso')).toBeTruthy();
    expect(screen.getByText('Today: 64 mg')).toBeTruthy();
    expect(screen.queryByText('Brewed coffee')).toBeNull();
  });

  it('shows the storage notice above the list when it applies', async () => {
    mockPersistence.status = 'denied';
    mockPersistence.hasDrinks = true;
    await renderScreen();

    expect(screen.getByLabelText('Storage notice')).toBeTruthy();
  });

  describe('Log again', () => {
    it('logs a copy at the current time and offers Undo, which soft-deletes only the copy', async () => {
      const copy = drink({ id: 'copy', takenAt: NOW, name: 'Brewed coffee', caffeineMg: 95 });
      mockDrinks.logAgain.mockResolvedValueOnce(copy);
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
      await act(async () => {});

      expect(mockDrinks.logAgain).toHaveBeenCalledWith('morning', NOW);
      expect(announceMock).toHaveBeenLastCalledWith('Logged Brewed coffee again');

      await fireEvent.press(screen.getByRole('button', { name: 'Undo: Logged Brewed coffee again' }));
      await act(async () => {});

      expect(mockDrinks.softDelete).toHaveBeenCalledTimes(1);
      expect(mockDrinks.softDelete).toHaveBeenCalledWith('copy');
    });

    it('shows a short message when the copy fails', async () => {
      mockDrinks.logAgain.mockRejectedValueOnce(new Error('disk full'));
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
      await act(async () => {});

      expect(screen.getByText("Couldn't save that change.")).toBeTruthy();
      expect(announceMock).not.toHaveBeenCalled();
    });
  });

  describe('Delete', () => {
    it('soft-deletes right away and offers Undo, which restores the drink', async () => {
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Delete Brewed coffee' }));
      await act(async () => {});

      expect(mockDrinks.softDelete).toHaveBeenCalledWith('morning');
      expect(announceMock).toHaveBeenLastCalledWith('Deleted Brewed coffee');

      await fireEvent.press(screen.getByRole('button', { name: 'Undo: Deleted Brewed coffee' }));
      await act(async () => {});

      expect(mockDrinks.restore).toHaveBeenCalledWith('morning');
    });

    it('shows a short message when the delete fails', async () => {
      mockDrinks.softDelete.mockRejectedValueOnce(new Error('locked'));
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Delete Brewed coffee' }));
      await act(async () => {});

      expect(screen.getByText("Couldn't save that change.")).toBeTruthy();
    });
  });

  it('shows a short message when today cannot be loaded', async () => {
    mockDrinks.listInRange.mockRejectedValueOnce(new Error('read failed'));
    await renderScreen();
    await act(async () => {});

    expect(screen.getByText("Couldn't load today's drinks.")).toBeTruthy();
  });
});
