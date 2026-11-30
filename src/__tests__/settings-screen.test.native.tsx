// Native test for the Settings screen (feature 004 behaviors 1–5, rules G5 and G6, acceptance criteria
// 5, 6, 8, 9, and 12). The settings store is a fake behind useSettings: each save resolves by updating
// the fake's settings, or rejects when a test asks it to. The clock-time field is a test double that
// reports a time the test sets, because the real field's picker comes from @expo/ui. The duration
// field is the real one, so its steppers are used as a user would use them.
import { fireEvent, render, screen } from '@testing-library/react-native';

import Settings from '@/app/settings';
import { formatClockTime } from '@/domain/time/clock';
import type { ClockTime, Settings as SettingsValues } from '@/domain/types';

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

const SAVE_FAILED = "Couldn't save this setting. Try again.";

const BASE_SETTINGS: SettingsValues = {
  bedtime: { hour: 22, minute: 30 },
  sleepMinutes: 480,
  sleepThresholdMg: 30,
  dailyLimitMg: 400,
  volumeUnit: null,
  profile: 'average',
};

// The fake store behaves like the provider's: a save notifies the subscribed screens, so they render
// the new settings, and a value is never shown before its save has finished.
let mockSettings: SettingsValues = BASE_SETTINGS;
const mockListeners = new Set<() => void>();

function mockSetSettings(next: SettingsValues) {
  mockSettings = next;
  mockListeners.forEach((listener) => listener());
}

function mockSubscribe(listener: () => void) {
  mockListeners.add(listener);
  return () => {
    mockListeners.delete(listener);
  };
}

function mockGetSettings() {
  return mockSettings;
}

// Each save resolves by updating the fake's settings, or rejects when a test asks it to.
const mockActions = {
  set: jest.fn(async (key: keyof SettingsValues, value: unknown) => {
    mockSetSettings({ ...mockSettings, [key]: value } as SettingsValues);
  }),
  confirmSleep: jest.fn(async (bedtime: ClockTime, sleepMinutes: number) => {
    mockSetSettings({ ...mockSettings, bedtime, sleepMinutes });
  }),
  clearBedtime: jest.fn(async () => {
    mockSetSettings({ ...mockSettings, bedtime: null });
  }),
};

jest.mock('@/data/StorageProvider', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useSyncExternalStore } = require('react');
  return {
    useSettings: () => {
      const settings = useSyncExternalStore(mockSubscribe, mockGetSettings);
      return { settings, ...mockActions };
    },
  };
});

// The clock-time double reports `mockNextClock` when pressed, and shows its value as text.
let mockNextClock: ClockTime = { hour: 23, minute: 0 };
jest.mock('@/platform/ClockTimeField', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createElement } = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  return {
    ClockTimeField: (props: {
      label: string;
      value: { hour: number; minute: number } | null;
      onChange(value: { hour: number; minute: number }): void;
    }) => {
      const shown =
        props.value === null
          ? 'Not set'
          : `${props.value.hour}:${String(props.value.minute).padStart(2, '0')}`;
      return createElement(
        Pressable,
        {
          accessibilityRole: 'button',
          accessibilityLabel: `Pick ${props.label}`,
          onPress: () => props.onChange(mockNextClock),
        },
        createElement(Text, null, `${props.label}: ${shown}`),
      );
    },
  };
});

async function renderScreen() {
  return render(<Settings />);
}

/**
 * Presses an element. fireEvent runs inside act itself (RNTL 14). The save callbacks finish in
 * promise callbacks after the press, so a second act waits for a macrotask to let them render.
 */
async function press(element: { props: unknown }) {
  await fireEvent.press(element as Parameters<typeof fireEvent.press>[0]);
}

async function pressButton(name: string) {
  await press(screen.getByRole('button', { name }));
}

async function pressRadio(name: string) {
  await press(screen.getByRole('radio', { name }));
}

/** Picks a bedtime with the clock-time field's double. */
async function pickBedtime(hour: number, minute: number) {
  mockNextClock = { hour, minute };
  await pressButton('Pick Bedtime');
}

/** The wake-time sentence for a clock time, as the screen words it (behavior 1, 002 T8). */
function wakeSentence(time: ClockTime, nextDay: boolean): string {
  return `You'd wake up at ${formatClockTime(time)} ${nextDay ? 'the next day' : 'the same day'}.`;
}

beforeEach(() => {
  mockSettings = BASE_SETTINGS;
  jest.clearAllMocks();
});

describe('Settings screen', () => {
  it('shows the Sleep, Limits, and Units headings and the stored values', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Sleep' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Limits' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Units' })).toBeTruthy();
    expect(screen.getByText('30 mg')).toBeTruthy();
    expect(screen.getByText('400 mg')).toBeTruthy();
    expect(screen.getByText('Bedtime: 22:30')).toBeTruthy();
    expect(screen.getByText('8 h 0 min')).toBeTruthy();
  });

  it('shows the preview of the stored schedule, and no unconfirmed marker before a change', async () => {
    await renderScreen();

    expect(screen.getByText(wakeSentence({ hour: 6, minute: 30 }, true))).toBeTruthy();
    expect(screen.queryByText('Unconfirmed changes')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm sleep schedule' })).toBeNull();
  });

  it('describes the daylight saving note under the preview', async () => {
    await renderScreen();

    expect(
      screen.getByText('On the nights the clocks change, the wake time on the clock is an hour earlier or later.'),
    ).toBeTruthy();
  });

  describe('Sleep schedule (criteria 5, 8, and 9)', () => {
    it('keeps the confirmed settings until the user confirms, and does not save on a picker change', async () => {
      await renderScreen();

      await pickBedtime(23, 0);
      await pressButton('Increase hours');

      expect(screen.getByText('Unconfirmed changes')).toBeTruthy();
      expect(mockActions.confirmSleep).not.toHaveBeenCalled();
      expect(mockActions.set).not.toHaveBeenCalled();
      expect(mockSettings.bedtime).toEqual({ hour: 22, minute: 30 });
      expect(mockSettings.sleepMinutes).toBe(480);
    });

    it('confirms bedtime and duration together and clears the marker', async () => {
      await renderScreen();

      await pickBedtime(23, 0);
      await pressButton('Confirm sleep schedule');

      expect(mockActions.confirmSleep).toHaveBeenCalledTimes(1);
      expect(mockActions.confirmSleep).toHaveBeenCalledWith({ hour: 23, minute: 0 }, 480);
      expect(screen.queryByText('Unconfirmed changes')).toBeNull();
      expect(screen.getByText('Bedtime: 23:00')).toBeTruthy();
    });

    it('previews 7:00 AM the next day for 23:00 with 8 hours', async () => {
      await renderScreen();

      await pickBedtime(23, 0);

      expect(screen.getByText(wakeSentence({ hour: 7, minute: 0 }, true))).toBeTruthy();
    });

    it('previews 11:30 PM the same day for 15:00 with 8 hours 30 minutes', async () => {
      await renderScreen();

      await pickBedtime(15, 0);
      for (let i = 0; i < 6; i += 1) {
        await pressButton('Increase minutes');
      }

      expect(screen.getByText('8 h 30 min')).toBeTruthy();
      expect(screen.getByText(wakeSentence({ hour: 23, minute: 30 }, false))).toBeTruthy();
    });

    it('shows the bedtime itself, on the same day, for a 0-minute duration', async () => {
      await renderScreen();

      await pickBedtime(23, 0);
      for (let i = 0; i < 8; i += 1) {
        await pressButton('Decrease hours');
      }

      expect(screen.getByText('0 h 0 min')).toBeTruthy();
      expect(screen.getByText(wakeSentence({ hour: 23, minute: 0 }, false))).toBeTruthy();
    });

    it('shows the bedtime itself, the next day, for a 24-hour duration, and allows only 0 minutes', async () => {
      await renderScreen();

      await pickBedtime(23, 0);
      for (let i = 0; i < 16; i += 1) {
        await pressButton('Increase hours');
      }

      expect(screen.getByText('24 h 0 min')).toBeTruthy();
      expect(screen.getByText(wakeSentence({ hour: 23, minute: 0 }, true))).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Increase minutes' }).props.accessibilityState,
      ).toEqual(expect.objectContaining({ disabled: true }));
      expect(
        screen.getByRole('button', { name: 'Decrease minutes' }).props.accessibilityState,
      ).toEqual(expect.objectContaining({ disabled: true }));
    });

    it('restores the confirmed values on Cancel', async () => {
      await renderScreen();

      await pickBedtime(23, 0);
      await pressButton('Increase hours');
      expect(screen.getByText('9 h 0 min')).toBeTruthy();

      await pressButton('Cancel');

      expect(screen.getByText('Bedtime: 22:30')).toBeTruthy();
      expect(screen.getByText('8 h 0 min')).toBeTruthy();
      expect(screen.queryByText('Unconfirmed changes')).toBeNull();
      expect(mockActions.confirmSleep).not.toHaveBeenCalled();
    });

    it('clears the bedtime to "Not set" and keeps the duration', async () => {
      mockSettings = { ...BASE_SETTINGS, sleepMinutes: 510 };
      await renderScreen();

      await pressButton('Clear bedtime');

      expect(mockActions.clearBedtime).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Bedtime: Not set')).toBeTruthy();
      expect(screen.getByText('8 h 30 min')).toBeTruthy();
      expect(screen.queryByText(/You'd wake up/)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Clear bedtime' })).toBeNull();
    });

    it('disables Confirm while the bedtime is not set', async () => {
      mockSettings = { ...BASE_SETTINGS, bedtime: null };
      await renderScreen();

      await pressButton('Increase hours');

      expect(
        screen.getByRole('button', { name: 'Confirm sleep schedule' }).props.accessibilityState,
      ).toEqual(expect.objectContaining({ disabled: true }));
      expect(screen.getByText('Unconfirmed changes')).toBeTruthy();
    });

    it('discards the unconfirmed draft when the screen is left', async () => {
      const view = await renderScreen();

      await pickBedtime(23, 0);
      // A new key remounts the screen, as leaving and coming back to it does.
      await view.rerender(<Settings key="came-back" />);

      expect(screen.getByText('Bedtime: 22:30')).toBeTruthy();
      expect(screen.queryByText('Unconfirmed changes')).toBeNull();
    });
  });

  describe('failed saves (criterion 6)', () => {
    it('keeps the draft and shows the message when confirming fails', async () => {
      mockActions.confirmSleep.mockRejectedValueOnce(new Error('disk full'));
      await renderScreen();

      await pickBedtime(23, 0);
      await pressButton('Confirm sleep schedule');

      expect(screen.getByText(SAVE_FAILED)).toBeTruthy();
      expect(screen.getByText('Bedtime: 23:00')).toBeTruthy();
      expect(screen.getByText(wakeSentence({ hour: 7, minute: 0 }, true))).toBeTruthy();
      expect(screen.getByText('Unconfirmed changes')).toBeTruthy();
      expect(mockSettings.bedtime).toEqual({ hour: 22, minute: 30 });
    });

    it('shows the message when clearing the bedtime fails and keeps the bedtime', async () => {
      mockActions.clearBedtime.mockRejectedValueOnce(new Error('locked'));
      await renderScreen();

      await pressButton('Clear bedtime');

      expect(screen.getByText(SAVE_FAILED)).toBeTruthy();
      expect(screen.getByText('Bedtime: 22:30')).toBeTruthy();
    });

    it('keeps the stepper at the stored value and shows the message when a limit save fails', async () => {
      mockActions.set.mockRejectedValueOnce(new Error('locked'));
      await renderScreen();

      await pressButton('Increase Sleep threshold');

      expect(mockActions.set).toHaveBeenCalledWith('sleepThresholdMg', 35);
      expect(screen.getByText(SAVE_FAILED)).toBeTruthy();
      expect(screen.getByText('30 mg')).toBeTruthy();
    });

    it('keeps the unit choice at the stored value and shows the message when the unit save fails', async () => {
      mockActions.set.mockRejectedValueOnce(new Error('locked'));
      await renderScreen();

      await pressRadio('Fluid ounces (fl oz)');

      expect(screen.getByText(SAVE_FAILED)).toBeTruthy();
      expect(screen.getByRole('radio', { name: 'Match my device' }).props.accessibilityState).toEqual({ checked: true });
    });
  });

  describe('limits', () => {
    it('saves a sleep threshold step right away and shows the stored value', async () => {
      await renderScreen();

      await pressButton('Increase Sleep threshold');

      expect(mockActions.set).toHaveBeenCalledWith('sleepThresholdMg', 35);
      expect(screen.getByText('35 mg')).toBeTruthy();
      expect(screen.queryByText(SAVE_FAILED)).toBeNull();
    });

    it('saves a daily guideline step of 25 mg right away', async () => {
      await renderScreen();

      await pressButton('Increase Daily guideline');

      expect(mockActions.set).toHaveBeenCalledWith('dailyLimitMg', 425);
      expect(screen.getByText('425 mg')).toBeTruthy();
    });

    it('resets a limit to its default, and disables the reset while it is the default', async () => {
      mockSettings = { ...BASE_SETTINGS, sleepThresholdMg: 35 };
      await renderScreen();

      await pressButton('Reset Sleep threshold to default');

      expect(mockActions.set).toHaveBeenCalledWith('sleepThresholdMg', 30);
      expect(screen.getByText('30 mg')).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Reset Sleep threshold to default' }).props.accessibilityState,
      ).toEqual(expect.objectContaining({ disabled: true }));
    });

    it('shows the pregnancy note under the daily guideline', async () => {
      await renderScreen();

      expect(
        screen.getByText(
          'People who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider about caffeine.',
        ),
      ).toBeTruthy();
    });

    it('links to About the estimates from each limit and from the bottom of the screen', async () => {
      await renderScreen();

      const links = screen.getAllByRole('link', { name: 'About the estimates' });
      expect(links).toHaveLength(3);
      for (const link of links) {
        await press(link);
        expect(mockRouter.push).toHaveBeenLastCalledWith('/about');
      }
    });
  });

  describe('units (criterion 12)', () => {
    it('shows the unit choice as a labeled radio group with the stored choice checked', async () => {
      await renderScreen();

      expect(screen.getByLabelText('Volume unit').props.accessibilityRole).toBe('radiogroup');
      expect(screen.getByRole('radio', { name: 'Match my device' }).props.accessibilityState).toEqual({ checked: true });
      expect(screen.getByRole('radio', { name: 'Milliliters (mL)' }).props.accessibilityState).toEqual({ checked: false });
      expect(screen.getByRole('radio', { name: 'Fluid ounces (fl oz)' }).props.accessibilityState).toEqual({ checked: false });
    });

    it('saves a unit choice right away and shows it as checked', async () => {
      await renderScreen();

      await pressRadio('Fluid ounces (fl oz)');

      expect(mockActions.set).toHaveBeenCalledWith('volumeUnit', 'floz');
      expect(screen.getByRole('radio', { name: 'Fluid ounces (fl oz)' }).props.accessibilityState).toEqual({ checked: true });
      expect(screen.getByRole('radio', { name: 'Match my device' }).props.accessibilityState).toEqual({ checked: false });
    });
  });
});
