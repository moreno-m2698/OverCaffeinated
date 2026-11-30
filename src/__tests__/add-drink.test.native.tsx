// Native test for the Add drink route (feature 003c behavior 6 and 7; feature 003 behaviors 7–10 and
// 19). The repositories are fakes behind the StorageProvider hooks, and the router is a fake behind
// expo-router. The time field is a test double.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createElement as mockCreateElement } from 'react';
import { TextInput as mockTextInput } from 'react-native';

import AddDrink from '@/app/add';
import type { DrinkEntry } from '@/data/types';
import type { UserPreset } from '@/domain/presets/types';

const NOW = Date.UTC(2026, 10, 28, 15, 0, 0);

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
  recentPresetIds: jest.fn(),
  add: jest.fn(),
  update: jest.fn(),
  softDelete: jest.fn(),
  restore: jest.fn(),
  listInRange: jest.fn(),
  logAgain: jest.fn(),
};
const mockUserPresets = {
  list: jest.fn(),
  add: jest.fn(),
  update: jest.fn(),
  softDelete: jest.fn(),
  restore: jest.fn(),
};
const mockHiddenPresets = {
  list: jest.fn(),
  hide: jest.fn(),
  show: jest.fn(),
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
  useUserPresets: () => mockUserPresets,
  useHiddenPresets: () => mockHiddenPresets,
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

jest.mock('@/data/useVolumeUnit', () => ({
  useVolumeUnit: jest.fn(() => 'ml'),
}));

jest.mock('@/platform/locale', () => ({
  useDecimalSeparator: jest.fn(() => '.'),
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

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  mockRouter.canGoBack.mockReturnValue(true);
  mockDrinks.recentPresetIds.mockResolvedValue([]);
  mockDrinks.add.mockResolvedValue({ id: 'd-new' });
  mockUserPresets.list.mockResolvedValue([]);
  mockUserPresets.add.mockResolvedValue({ id: 'u-new' });
  mockHiddenPresets.list.mockResolvedValue([]);
  mockDrinks.listInRange.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderScreen() {
  await render(<AddDrink />);
  await act(async () => {});
}

async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

async function press(name: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name }));
  });
}

describe('Add drink: custom drink', () => {
  it('saves the drink, and also a My drinks preset when Save to My drinks is on', async () => {
    await renderScreen();

    await press('Custom drink');
    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await act(async () => {
      fireEvent(screen.getByLabelText('Save to My drinks'), 'valueChange', true);
    });
    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledWith({
      name: 'Morning mug',
      takenAt: NOW,
      presetId: null,
      servingLabel: null,
      caffeineMg: 150,
    });
    expect(mockUserPresets.add).toHaveBeenCalledWith({
      name: 'Morning mug',
      servingLabel: null,
      caffeineMg: 150,
    });
    expect(mockDrinks.add.mock.invocationCallOrder[0]).toBeLessThan(
      mockUserPresets.add.mock.invocationCallOrder[0],
    );
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('saves only the drink when Save to My drinks is off', async () => {
    await renderScreen();

    await press('Custom drink');
    await type('Name', 'Morning mug');
    await type('Caffeine (mg)', '150');
    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledTimes(1);
    expect(mockUserPresets.add).not.toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('saves a volume-mode custom drink with its volume and concentration', async () => {
    await renderScreen();

    await press('Custom drink');
    await type('Name', 'Cold brew');
    await act(async () => {
      fireEvent.press(screen.getByRole('radio', { name: 'Volume × concentration' }));
    });
    await type('Volume (mL)', '250');
    await type('Caffeine per 100 mL', '32');
    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Cold brew', volumeMl: 250, mgPer100ml: 32 }),
    );
  });

  it('goes back to the preset list with Back to drinks', async () => {
    await renderScreen();

    await press('Custom drink');
    expect(screen.queryByRole('button', { name: 'Custom drink' })).toBeNull();

    await press('Back to drinks');

    expect(screen.getByRole('button', { name: 'Custom drink' })).toBeTruthy();
    expect(mockDrinks.add).not.toHaveBeenCalled();
  });
});

describe('Add drink: presets', () => {
  it('pre-fills a built-in preset and logs it with its presetId', async () => {
    await renderScreen();

    await act(async () => {
      fireEvent.press(
        screen.getByRole('button', { name: 'Brewed coffee, 8 fl oz (237 mL), 95 milligrams' }),
      );
    });

    expect(screen.getByLabelText('Name').props.value).toBe('Brewed coffee');
    expect(screen.getByText('Serving: 8 fl oz (237 mL)')).toBeTruthy();
    expect(screen.getByLabelText('Caffeine (mg)').props.value).toBe('95');

    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledWith({
      name: 'Brewed coffee',
      takenAt: NOW,
      presetId: 'brewed-coffee-8floz',
      servingLabel: '8 fl oz (237 mL)',
      caffeineMg: 95,
    });
  });

  it('keeps the preset when the amount changes for this one drink', async () => {
    await renderScreen();

    await act(async () => {
      fireEvent.press(
        screen.getByRole('button', { name: 'Brewed coffee, 8 fl oz (237 mL), 95 milligrams' }),
      );
    });
    await type('Caffeine (mg)', '190');
    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledWith(
      expect.objectContaining({ presetId: 'brewed-coffee-8floz', caffeineMg: 190 }),
    );
    expect(mockUserPresets.add).not.toHaveBeenCalled();
    expect(mockUserPresets.update).not.toHaveBeenCalled();
  });

  it('uses volume mode for a user preset that has a concentration', async () => {
    const preset: UserPreset = {
      kind: 'user',
      id: 'u-energy',
      name: 'Energy can',
      caffeineMg: 80,
      servingLabel: '355 mL can',
      volumeMl: 355,
      mgPer100ml: 22.5,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    };
    mockUserPresets.list.mockResolvedValue([preset]);
    await renderScreen();

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Energy can, 355 mL can, 80 milligrams' }));
    });

    expect(screen.getByLabelText('Caffeine per 100 mL').props.value).toBe('22.5');
    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Energy can',
        presetId: 'u-energy',
        servingLabel: '355 mL can',
        volumeMl: 355,
        mgPer100ml: 22.5,
      }),
    );
  });

  it('does not offer a hidden built-in preset', async () => {
    mockHiddenPresets.list.mockResolvedValue(['decaf-coffee-8floz']);
    await renderScreen();

    expect(screen.queryByRole('button', { name: /Decaf coffee/ })).toBeNull();
  });
});

describe('Add drink: intake warnings (feature 006 acceptance criterion 8)', () => {
  it('shows both warnings, and one press of Log drink saves the drink unchanged, with no dialog', async () => {
    // 360 mg earlier today: 407 mg with this drink is over the 400 mg guideline, and the drink
    // in the morning still leaves more than the 30 mg sleep threshold at bedtime.
    mockDrinks.listInRange.mockResolvedValue([
      {
        id: 'd-earlier',
        name: 'Earlier coffee',
        caffeineMg: 360,
        takenAt: NOW - 60 * 60 * 1000,
        presetId: null,
        servingLabel: null,
        volumeMl: null,
        mgPer100ml: null,
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
      } satisfies DrinkEntry,
    ]);
    await renderScreen();

    await press('Custom drink');
    await type('Name', 'Late tea');
    await type('Caffeine (mg)', '47');

    expect(screen.getByText('May affect your sleep.')).toBeTruthy();
    expect(screen.getByText('Above your daily guideline.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Log drink' })).toBeEnabled();

    await press('Log drink');

    expect(mockDrinks.add).toHaveBeenCalledTimes(1);
    expect(mockDrinks.add).toHaveBeenCalledWith({
      name: 'Late tea',
      takenAt: NOW,
      presetId: null,
      servingLabel: null,
      caffeineMg: 47,
    });
    expect(screen.queryByText(/Are you sure\?/)).toBeNull();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

