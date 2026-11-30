// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The repositories, the
// persistent storage state, and the settings are fakes behind the StorageProvider hooks, the router
// is a fake behind expo-router, and time is faked. The real useNow hook runs, so the
// numbers and the day move every minute (feature 005 behaviors 5 and 7).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Index from '@/app/index';
import { UndoProvider } from '@/components/UndoBar';
import type { PersistentStorage } from '@/data/StorageProvider';
import type { DrinkEntry } from '@/data/types';
import { paramsFor } from '@/domain/caffeine/profiles';
import { roundMg, summarize } from '@/domain/dashboard';
import type { DashboardSummary } from '@/domain/dashboard.types';
import type { ProfileId, Settings } from '@/domain/types';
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

/** The settings the screen tests start from: bedtime 11 PM, 8 hours of sleep, 30 mg, 400 mg. */
const DEFAULT_TEST_SETTINGS: Settings = {
  bedtime: { hour: 23, minute: 0 },
  sleepMinutes: 480,
  sleepThresholdMg: 30,
  dailyLimitMg: 400,
  volumeUnit: null,
  profile: 'average',
};

let mockDataVersion = 0;
let mockSettings: Settings = DEFAULT_TEST_SETTINGS;
const mockSettingsActions = { set: jest.fn(), confirmSleep: jest.fn(), clearBedtime: jest.fn() };

jest.mock('@/data/StorageProvider', () => ({
  useDrinks: () => mockDrinks,
  useDataVersion: () => mockDataVersion,
  usePersistentStorage: () => mockPersistence,
  useSettings: () => ({ settings: mockSettings, ...mockSettingsActions }),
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

const HOUR_MS = 60 * 60 * 1000;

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

function screenOf(settings?: Settings) {
  mockSettings = settings ?? mockSettings;
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <UndoProvider>
        <Index />
      </UndoProvider>
    </SafeAreaProvider>
  );
}

async function renderScreen() {
  await render(screenOf());
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

/** The "About N mg in your system" line, as its text. */
function nowLine(): string {
  return String(screen.getByText(/in your system/).props.children);
}

describe('Today screen', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    jest.clearAllMocks();
    mockDataVersion = 0;
    mockSettings = DEFAULT_TEST_SETTINGS;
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
    expect(screen.getByText('Today: 126 of 400 mg daily guideline.')).toBeTruthy();
    expect(screen.getByText('Caffeine estimates only. Not medical advice.')).toBeTruthy();
  });

  it('shows the dashboard above the disclaimer, and the chart with its text alternative', async () => {
    await renderScreen();

    expect(screen.getByText(/in your system/)).toBeTruthy();
    expect(screen.getByLabelText(/^Caffeine chart\./)).toBeTruthy();
  });

  it('lists today drinks newest first and leaves out yesterday', async () => {
    await renderScreen();

    const names = screen.getAllByRole('button', { name: /^Edit / }).map((b) => b.props.accessibilityLabel);
    expect(names).toEqual(['Edit Green tea', 'Edit Brewed coffee']);
    expect(screen.queryByText('Cola')).toBeNull();
  });

  it('asks the log for the chart range and the 6 hours and 7 days before it, once', async () => {
    await renderScreen();

    // Bedtime 11 PM with 8 hours of sleep: the chart runs from 7 AM on 28 November to 7 AM on 29
    // November (rule C1). Its start is earlier than the day's, so the query starts there.
    // Then the lookback (rule C2) and 6 hours for early drinks are added before it.
    expect(mockDrinks.listInRange).toHaveBeenCalledTimes(1);
    expect(mockDrinks.listInRange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 28).getTime() - (168 + 6) * HOUR_MS,
      end: new Date(2026, 10, 29, 7).getTime(),
    });
  });

  it('shows the empty state when nothing is logged today', async () => {
    logWithStore = [drink({ id: 'old', takenAt: YESTERDAY_2350 })];
    serveLog();
    await renderScreen();

    expect(screen.getByText('Nothing logged today. Tap Add drink to log one.')).toBeTruthy();
    expect(screen.getByText('Today: 0 of 400 mg daily guideline.')).toBeTruthy();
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

  it('re-reads the log when the data version changes, and updates the total', async () => {
    const view = await render(screenOf());
    expect(screen.getByText('Today: 126 of 400 mg daily guideline.')).toBeTruthy();

    logWithStore = [...logWithStore, drink({ id: 'new', takenAt: TODAY_1100, caffeineMg: 100 })];
    serveLog();
    mockDataVersion = 1;
    // A new element, so React renders the screen again and it reads the log again.
    await view.rerender(screenOf());
    await act(async () => {});

    expect(screen.getByText('Today: 226 of 400 mg daily guideline.')).toBeTruthy();
  });

  it('updates the bedtime line when a threshold changes, without reading the log again', async () => {
    const view = await render(screenOf());
    const reads = mockDrinks.listInRange.mock.calls.length;
    expect(screen.getByText(/your 30 mg sleep threshold/)).toBeTruthy();

    // A settings change without a data version bump (feature 004 G5): the threshold only moves
    // the wording, so the query range stays the same.
    await view.rerender(screenOf({ ...DEFAULT_TEST_SETTINGS, sleepThresholdMg: 20 }));
    await act(async () => {});

    expect(screen.getByText(/your 20 mg sleep threshold/)).toBeTruthy();
    expect(screen.queryByText(/your 30 mg sleep threshold/)).toBeNull();
    expect(mockDrinks.listInRange.mock.calls.length).toBe(reads);
  });

  it('shows the "Set your bedtime" card and reads the log for the day when the bedtime is cleared', async () => {
    const view = await render(screenOf());
    const reads = mockDrinks.listInRange.mock.calls.length;

    // The chart range moves with the bedtime (rule C1), so the screen reads the log again.
    await view.rerender(screenOf({ ...DEFAULT_TEST_SETTINGS, bedtime: null }));
    await act(async () => {});

    expect(
      screen.getByText('Set your bedtime to see how much caffeine will be left when you go to sleep.'),
    ).toBeTruthy();
    expect(screen.queryByText(/At bedtime/)).toBeNull();
    expect(mockDrinks.listInRange.mock.calls.length).toBe(reads + 1);
    expect(mockDrinks.listInRange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 28).getTime() - (168 + 6) * HOUR_MS,
      end: new Date(2026, 10, 29).getTime(),
    });
  });

  it('links the "Set your bedtime" card to Settings', async () => {
    mockSettings = { ...DEFAULT_TEST_SETTINGS, bedtime: null };
    await renderScreen();

    await fireEvent.press(screen.getByRole('link', { name: 'Set your bedtime' }));

    expect(mockRouter.push).toHaveBeenLastCalledWith('/settings');
  });

  it('leaves out soft-deleted drinks, which the log query never returns', async () => {
    // A soft-deleted drink is kept in the store, but the repository's query leaves it out.
    logWithStore = [
      ...logWithStore,
      drink({ id: 'gone', name: 'Deleted energy drink', takenAt: TODAY_1100, caffeineMg: 300, deletedAt: TODAY_1100 }),
    ];
    serveLog();
    await renderScreen();

    expect(screen.getByText('Today: 126 of 400 mg daily guideline.')).toBeTruthy();
    expect(screen.queryByText('Deleted energy drink')).toBeNull();
  });

  it('updates the now line, the chart text, and not the log, each minute', async () => {
    // One large drink, so the amount in the body falls by a whole milligram within a minute.
    jest.useFakeTimers({ now: NOW });
    logWithStore = [drink({ id: 'big', name: 'Large coffee', takenAt: TODAY_1100, caffeineMg: 1000 })];
    serveLog();
    await renderScreen();
    const before = nowLine();
    const chartBefore = String(screen.getByLabelText(/^Caffeine chart\./).props.accessibilityLabel);
    const reads = mockDrinks.listInRange.mock.calls.length;

    await advance(60_000);

    expect(nowLine()).not.toBe(before);
    expect(String(screen.getByLabelText(/^Caffeine chart\./).props.accessibilityLabel)).not.toBe(chartBefore);
    expect(mockDrinks.listInRange.mock.calls.length).toBe(reads);
  });

  it('moves to the new day at midnight without a reload', async () => {
    jest.useFakeTimers({ now: NOW });
    // Before midnight, the 00:30 drink tomorrow isn't in today's list.
    logWithStore = [...logWithStore, drink({ id: 'after', name: 'Late espresso', takenAt: TOMORROW_0030, caffeineMg: 64 })];
    serveLog();
    await renderScreen();
    expect(screen.queryByText('Late espresso')).toBeNull();
    expect(screen.getByText('Today: 126 of 400 mg daily guideline.')).toBeTruthy();

    // Advance past midnight (the timer fires shortly after the day ends).
    await advance(13 * 60 * 60 * 1000 + 1000);

    expect(screen.getByText('Late espresso')).toBeTruthy();
    expect(screen.getByText('Today: 64 of 400 mg daily guideline.')).toBeTruthy();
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
      // With no bedtime, the copy crosses neither limit (today is 221 mg, under 400), so the Undo
      // message is the 003c message with no warning line (feature 006 behavior 7).
      mockSettings = { ...DEFAULT_TEST_SETTINGS, bedtime: null };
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

    it('adds the sleep warning to the Undo message when the copy crosses the sleep threshold', async () => {
      // The default bedtime (11 PM). The copy at noon is still in the body at bedtime, and the
      // peak while asleep is 43 mg, above the 30 mg threshold. Today's total stays under 400 mg.
      const copy = drink({ id: 'copy', takenAt: NOW, name: 'Brewed coffee', caffeineMg: 95 });
      mockDrinks.logAgain.mockResolvedValueOnce(copy);
      jest.useFakeTimers({ now: NOW });
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
      await act(async () => {});

      const detail = 'May affect your sleep: up to 43 mg while you sleep, above your 30 mg threshold.';
      expect(screen.getByText('Logged Brewed coffee again')).toBeTruthy();
      expect(screen.getByText(detail)).toBeTruthy();
      expect(announceMock).toHaveBeenCalledTimes(1);
      expect(announceMock).toHaveBeenLastCalledWith(`Logged Brewed coffee again. ${detail}`);
      expect(screen.getByRole('button', { name: 'Undo: Logged Brewed coffee again' })).toBeTruthy();

      // The warning message stays for 10 seconds, not 6.
      await advance(9900);
      expect(screen.getByText(detail)).toBeTruthy();
      await advance(100);
      expect(screen.queryByText(detail)).toBeNull();
    });

    it('adds the daily warning, with the exact total, when the copy crosses the guideline', async () => {
      // 360 mg logged today (95 + 265) and a 400 mg guideline. A 95 mg copy makes it 455 mg.
      logWithStore = [
        drink({ id: 'morning', name: 'Brewed coffee', takenAt: TODAY_0915, caffeineMg: 95 }),
        drink({ id: 'energy', name: 'Energy drink', takenAt: TODAY_1100, caffeineMg: 265 }),
      ];
      serveLog();
      mockSettings = { ...DEFAULT_TEST_SETTINGS, bedtime: null };
      const copy = drink({ id: 'copy', takenAt: NOW, name: 'Brewed coffee', caffeineMg: 95 });
      mockDrinks.logAgain.mockResolvedValueOnce(copy);
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
      await act(async () => {});

      const detail = "Today's total is now 455 mg, above your 400 mg guideline.";
      expect(screen.getByText(detail)).toBeTruthy();
      expect(announceMock).toHaveBeenCalledTimes(1);
      expect(announceMock).toHaveBeenLastCalledWith(`Logged Brewed coffee again. ${detail}`);

      await fireEvent.press(screen.getByRole('button', { name: 'Undo: Logged Brewed coffee again' }));
      await act(async () => {});

      expect(mockDrinks.softDelete).toHaveBeenCalledTimes(1);
      expect(mockDrinks.softDelete).toHaveBeenCalledWith('copy');
      expect(screen.queryByText(detail)).toBeNull();
    });

    it('announces and shows both warnings, sleep first, with one Undo that removes only the copy', async () => {
      // 360 mg logged today (95 + 265) with the default bedtime. The copy crosses the guideline, and
      // the peak while asleep is above the threshold too.
      logWithStore = [
        drink({ id: 'morning', name: 'Brewed coffee', takenAt: TODAY_0915, caffeineMg: 95 }),
        drink({ id: 'energy', name: 'Energy drink', takenAt: TODAY_1100, caffeineMg: 265 }),
      ];
      serveLog();
      const copy = drink({ id: 'copy', takenAt: NOW, name: 'Brewed coffee', caffeineMg: 95 });
      mockDrinks.logAgain.mockResolvedValueOnce(copy);
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Log Brewed coffee again' }));
      await act(async () => {});

      const detail =
        "May affect your sleep: up to 87 mg while you sleep, above your 30 mg threshold. Today's total is now 455 mg, above your 400 mg guideline.";
      expect(screen.getByText(detail)).toBeTruthy();
      expect(announceMock).toHaveBeenLastCalledWith(`Logged Brewed coffee again. ${detail}`);

      await fireEvent.press(screen.getByRole('button', { name: 'Undo: Logged Brewed coffee again' }));
      await act(async () => {});

      expect(mockDrinks.softDelete).toHaveBeenCalledTimes(1);
      expect(mockDrinks.softDelete).toHaveBeenCalledWith('copy');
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

  describe('sensitivity profile (feature 007 behavior 2, acceptance criteria 2 and 3)', () => {
    beforeEach(() => {
      // One 120 mg drink three hours before now. With the default bedtime, the sleep check is the
      // peak while asleep, which is about 18 mg with `average` and about 36 mg with `slower`.
      logWithStore = [drink({ id: 'coffee', name: 'Brewed coffee', takenAt: NOW - 3 * HOUR_MS, caffeineMg: 120 })];
      serveLog();
    });

    /** The summary the screen should show for a profile, worked out with the domain functions. */
    function expectedFor(profile: ProfileId): DashboardSummary {
      return summarize(logWithStore, NOW, { ...DEFAULT_TEST_SETTINGS, profile }, paramsFor(profile));
    }

    /** The sleep estimate's amount, failing the test if the summary has no bedtime. */
    function sleepMgOf(summary: DashboardSummary): number {
      if (summary.sleep === null) {
        throw new Error('Expected a sleep estimate with a bedtime set.');
      }
      return summary.sleep.mg;
    }

    /** The "While you sleep (...)" line, as its text. */
    function sleepLine(): string {
      return String(screen.getByText(/^While you sleep/).props.children);
    }

    it('raises the amount in the body and in the sleep line with slower, and keeps the daily total', async () => {
      const average = expectedFor('average');
      const slower = expectedFor('slower');
      expect(slower.now.mg).toBeGreaterThan(average.now.mg);
      expect(sleepMgOf(slower)).toBeGreaterThan(sleepMgOf(average));

      const view = await render(screenOf(DEFAULT_TEST_SETTINGS));
      expect(nowLine()).toBe(`About ${roundMg(average.now.mg)} mg in your system`);
      expect(sleepLine()).toContain(`up to ${roundMg(sleepMgOf(average))} mg, below your 30 mg sleep threshold.`);

      await view.rerender(screenOf({ ...DEFAULT_TEST_SETTINGS, profile: 'slower' }));
      await act(async () => {});

      expect(nowLine()).toBe(`About ${roundMg(slower.now.mg)} mg in your system`);
      expect(sleepLine()).toContain(`up to ${roundMg(sleepMgOf(slower))} mg`);
      // Acceptance criterion 3: the daily total is a sum of consumed caffeine, so it doesn't move.
      expect(screen.getByText('Today: 120 of 400 mg daily guideline.')).toBeTruthy();
    });

    it('shows the sleep line above the threshold only with slower', async () => {
      expect(expectedFor('average').sleep?.above).toBe(false);
      expect(expectedFor('slower').sleep?.above).toBe(true);

      const view = await render(screenOf(DEFAULT_TEST_SETTINGS));
      expect(sleepLine()).toContain(', below your 30 mg sleep threshold.');
      expect(screen.queryByText(/above your 30 mg sleep threshold/)).toBeNull();

      await view.rerender(screenOf({ ...DEFAULT_TEST_SETTINGS, profile: 'slower' }));
      await act(async () => {});

      expect(sleepLine()).toContain(', above your 30 mg sleep threshold.');
      expect(screen.queryByText(/below your 30 mg sleep threshold/)).toBeNull();
    });
  });
});
