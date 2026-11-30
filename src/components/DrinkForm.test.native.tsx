// Native test for the shared drink form (feature 003c behavior 7, rules C2 and C2a; feature 003
// behaviors 7, 10, 12, 13, 14, and 19–21). The time field is a test double, because the native
// picker needs the device.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createElement as mockCreateElement } from 'react';
import { TextInput as mockTextInput } from 'react-native';

import { DrinkForm, type DrinkFormInitial, type DrinkFormProps } from '@/components/DrinkForm';
import type { DrinkEntry } from '@/data/types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 10, 28, 15, 0, 0);

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

const mockDrinks = {
  recentPresetIds: jest.fn(),
  add: jest.fn(),
  update: jest.fn(),
  softDelete: jest.fn(),
  restore: jest.fn(),
  listInRange: jest.fn(),
  logAgain: jest.fn(),
};

// Bedtime 23:00, an 8-hour sleep, a 30 mg sleep threshold, and a 400 mg daily guideline (feature 006).
const mockSettings = {
  bedtime: { hour: 23, minute: 0 },
  sleepMinutes: 480,
  sleepThresholdMg: 30,
  dailyLimitMg: 400,
  volumeUnit: null,
  profile: 'average',
};

jest.mock('@/data/StorageProvider', () => ({
  useDrinks: () => mockDrinks,
  useDataVersion: () => 0,
  useSettings: () => ({
    settings: mockSettings,
    set: jest.fn(),
    confirmSleep: jest.fn(),
    clearBedtime: jest.fn(),
  }),
}));

jest.mock('@/components/useNow', () => ({
  useNow: () => Date.now(),
}));

jest.mock('@/platform/TimeField', () => {
  return {
    TimeField: ({
      label,
      value,
      onChange,
    }: {
      label: string;
      value: number;
      onChange(next: number): void;
    }) =>
      mockCreateElement(mockTextInput, {
        accessibilityLabel: label,
        value: String(value),
        onChangeText: (text: string) => onChange(Number(text)),
      }),
  };
});

jest.mock('@/data/useVolumeUnit', () => ({
  useVolumeUnit: jest.fn(() => 'ml'),
}));

jest.mock('@/platform/locale', () => ({
  useDecimalSeparator: jest.fn(() => '.'),
}));

const CUSTOM_INITIAL: DrinkFormInitial = {
  name: '',
  servingLabel: null,
  presetId: null,
  amount: null,
  takenAt: NOW,
};

async function renderForm(overrides: Partial<DrinkFormProps> = {}) {
  const onSubmit = jest.fn(async () => undefined);
  const props: DrinkFormProps = {
    mode: 'add',
    initial: CUSTOM_INITIAL,
    showSaveToMyDrinks: true,
    onSubmit,
    ...overrides,
  };
  await render(<DrinkForm {...props} />);
  await act(async () => {});
  return { onSubmit };
}

/** A logged drink for the day's total (feature 006). */
function loggedDrink(overrides: Partial<DrinkEntry>): DrinkEntry {
  return {
    id: 'other',
    name: 'Earlier drink',
    caffeineMg: 100,
    takenAt: NOW - HOUR,
    presetId: null,
    servingLabel: null,
    volumeMl: null,
    mgPer100ml: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await act(async () => {
    fireEvent.press(element);
  });
}

async function toggle(label: string) {
  await act(async () => {
    fireEvent(screen.getByLabelText(label), 'valueChange', true);
  });
}

function logButton() {
  return screen.getByRole('button', { name: 'Log drink' });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  mockDrinks.listInRange.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('DrinkForm validation', () => {
  it('keeps Log drink disabled until the name and amount are valid', async () => {
    await renderForm();
    expect(logButton()).toBeDisabled();

    await type('Name', 'Coffee');
    expect(logButton()).toBeDisabled();

    await type('Caffeine (mg)', '95');
    expect(logButton()).toBeEnabled();
  });

  it('shows the name error in words when the name is longer than 60 characters', async () => {
    await renderForm();

    await type('Name', 'x'.repeat(61));

    expect(screen.getByText('The name is 61 characters. Use 60 or fewer.')).toBeTruthy();
    expect(logButton()).toBeDisabled();
  });

  it('asks for a name once the name field is cleared after typing', async () => {
    await renderForm();

    await type('Name', 'Coffee');
    await type('Name', '');

    expect(screen.getByText('Enter a name for this drink.')).toBeTruthy();
  });
});

describe('DrinkForm submit', () => {
  it('keeps the preset ID and the changed amount for a preset drink', async () => {
    const { onSubmit } = await renderForm({
      mode: 'add',
      showSaveToMyDrinks: false,
      initial: {
        name: 'Brewed coffee',
        servingLabel: '8 fl oz (237 mL)',
        presetId: 'brewed-coffee-8floz',
        amount: { mode: 'total', caffeineMg: 95 },
        takenAt: NOW,
      },
    });

    expect(screen.getByText('Serving: 8 fl oz (237 mL)')).toBeTruthy();
    await type('Caffeine (mg)', '120');
    await press(logButton());

    expect(onSubmit).toHaveBeenCalledWith(
      {
        name: 'Brewed coffee',
        takenAt: NOW,
        presetId: 'brewed-coffee-8floz',
        servingLabel: '8 fl oz (237 mL)',
        caffeineMg: 120,
      },
      false,
    );
  });

  it('reports saveToMyDrinks when a custom drink has the switch on', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await toggle('Save to My drinks');
    await press(logButton());

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Morning mug', caffeineMg: 150, presetId: null, servingLabel: null }),
      true,
    );
  });

  it('does not report saveToMyDrinks by default', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await press(logButton());

    expect(onSubmit).toHaveBeenCalledWith(expect.anything(), false);
  });

  it('builds a volume-mode drink from volume and concentration', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Cold brew');
    await press(screen.getByRole('radio', { name: 'Volume × concentration' }));
    await type('Volume (mL)', '250');
    await type('Caffeine per 100 mL', '32');
    await press(logButton());

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Cold brew', volumeMl: 250, mgPer100ml: 32 }),
      false,
    );
  });

  it('shows a submit failure in words and keeps the form', async () => {
    const onSubmit = jest.fn(async () => {
      throw new Error('disk full');
    });
    await renderForm({ onSubmit });

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await press(logButton());

    expect(screen.getByText("Couldn't save this drink. Try again.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log drink' })).toBeEnabled();
  });
});

describe('DrinkForm large amounts (feature 003 behavior 13)', () => {
  it('shows the check at 1,200 mg, and Go back saves nothing', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Big cup');
    await type('Caffeine (mg)', '1200');
    await press(logButton());

    expect(screen.getByText(/Are you sure\?/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Log drink' })).toBeNull();

    await press(screen.getByRole('button', { name: 'Go back' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Log drink' })).toBeTruthy();
  });

  it('saves after Yes, log it', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Big cup');
    await type('Caffeine (mg)', '1200');
    await press(logButton());
    await press(screen.getByRole('button', { name: 'Yes, log it' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ caffeineMg: 1200 }), false);
  });

  it('logs 999 mg directly, with no check', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Strong cup');
    await type('Caffeine (mg)', '999');
    await press(logButton());

    expect(screen.queryByText(/Are you sure\?/)).toBeNull();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ caffeineMg: 999 }), false);
  });

  it('shows the check with "Yes, save it" when editing to 1,000 mg', async () => {
    const { onSubmit } = await renderForm({
      mode: 'edit',
      showSaveToMyDrinks: false,
      initial: {
        name: 'Brewed coffee',
        servingLabel: '8 fl oz (237 mL)',
        presetId: 'brewed-coffee-8floz',
        amount: { mode: 'total', caffeineMg: 95 },
        takenAt: NOW,
      },
    });

    await type('Caffeine (mg)', '1000');
    await press(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Yes, save it' })).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('cancels a pending check when the amount is edited again', async () => {
    await renderForm();

    await type('Name', 'Big cup');
    await type('Caffeine (mg)', '1200');
    await press(logButton());
    expect(screen.getByText(/Are you sure\?/)).toBeTruthy();

    await type('Caffeine (mg)', '1100');

    expect(screen.queryByText(/Are you sure\?/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Log drink' })).toBeTruthy();
  });
});

describe('DrinkForm time (feature 003c rule C2 and C2a)', () => {
  it('accepts a time 2 hours ago', async () => {
    const { onSubmit } = await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await type('Time', String(NOW - 2 * HOUR));
    await press(logButton());

    expect(screen.queryByText(/Pick a time|in the future/)).toBeNull();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ takenAt: NOW - 2 * HOUR }), false);
  });

  it('rejects a time 5 minutes ahead with its message, and disables Log drink', async () => {
    await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await type('Time', String(NOW + 5 * 60 * 1000));

    expect(screen.getByText('That time is in the future')).toBeTruthy();
    expect(logButton()).toBeDisabled();
  });

  it('accepts yesterday at the current time of day (the Yesterday choice keeps the clock time)', async () => {
    const yesterdaySameTime = new Date(NOW);
    yesterdaySameTime.setDate(yesterdaySameTime.getDate() - 1);
    const { onSubmit } = await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await type('Time', String(yesterdaySameTime.getTime()));

    expect(screen.queryByText(/Pick a time|in the future/)).toBeNull();
    expect(logButton()).toBeEnabled();
    await press(logButton());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ takenAt: yesterdaySameTime.getTime() }),
      false,
    );
  });

  it('rejects the day before yesterday at 23:59 with its message, and disables Log drink', async () => {
    await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await type('Time', String(new Date(2026, 10, 26, 23, 59).getTime()));

    expect(screen.getByText('Pick a time today or yesterday')).toBeTruthy();
    expect(logButton()).toBeDisabled();
  });

  it('keeps an old drink’s time when only its amount is edited', async () => {
    const takenAt = NOW - 3 * DAY;
    const { onSubmit } = await renderForm({
      mode: 'edit',
      showSaveToMyDrinks: false,
      initial: {
        name: 'Brewed coffee',
        servingLabel: '8 fl oz (237 mL)',
        presetId: 'brewed-coffee-8floz',
        amount: { mode: 'total', caffeineMg: 95 },
        takenAt,
      },
    });

    await type('Caffeine (mg)', '100');

    expect(screen.queryByText(/Pick a time|in the future/)).toBeNull();
    await press(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ takenAt, caffeineMg: 100 }), false);
  });

  it('applies the time limits to an old drink once its time is changed', async () => {
    await renderForm({
      mode: 'edit',
      showSaveToMyDrinks: false,
      initial: {
        name: 'Brewed coffee',
        servingLabel: null,
        presetId: null,
        amount: { mode: 'total', caffeineMg: 95 },
        takenAt: NOW - 3 * DAY,
      },
    });

    await type('Time', String(NOW - 3 * DAY + HOUR));

    expect(screen.getByText('Pick a time today or yesterday')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});

describe('DrinkForm intake warnings (feature 006)', () => {
  it('shows both warnings above the button, and Log drink still saves with one press', async () => {
    mockDrinks.listInRange.mockResolvedValue([loggedDrink({ caffeineMg: 360 })]);
    const { onSubmit } = await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '47');

    expect(screen.getByText('May affect your sleep.')).toBeTruthy();
    expect(screen.getByText("This drink would bring today's total to 407 mg, above your 400 mg daily guideline.")).toBeTruthy();
    expect(logButton()).toBeEnabled();

    await press(logButton());

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Morning mug', caffeineMg: 47, takenAt: NOW }),
      false,
    );
    expect(screen.queryByText(/Are you sure\?/)).toBeNull();
  });

  it('shows no warning while the amount is invalid', async () => {
    mockDrinks.listInRange.mockResolvedValue([loggedDrink({ caffeineMg: 360 })]);
    await renderForm();

    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '47');
    expect(screen.getByText('Above your daily guideline.')).toBeTruthy();

    await type('Caffeine (mg)', '');

    expect(screen.queryByText('Above your daily guideline.')).toBeNull();
    expect(screen.queryByText('May affect your sleep.')).toBeNull();
    expect(logButton()).toBeDisabled();
  });

  it('shows no warning when the drinks are under both limits', async () => {
    mockDrinks.listInRange.mockResolvedValue([loggedDrink({ caffeineMg: 100 })]);
    await renderForm();

    await type('Name', 'Green tea');
    await type('Caffeine (mg)', '25');

    expect(screen.queryByText('Above your daily guideline.')).toBeNull();
    expect(screen.queryByText('May affect your sleep.')).toBeNull();
  });
});
