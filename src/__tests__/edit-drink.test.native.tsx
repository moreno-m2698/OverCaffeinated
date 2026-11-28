// Native test for the Edit drink route (feature 003c behavior 8; feature 003 behaviors 14, 15, and
// rule C2a). The repositories are fakes behind the StorageProvider hooks, and Undo is a fake behind
// useUndo. The time field is a test double.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { earliestLoggedTime } from '@/domain/drinks/time';
import { createElement as mockCreateElement } from 'react';
import { TextInput as mockTextInput, Text as mockText } from 'react-native';

import EditDrink from '@/app/drink/[id]';
import type { DrinkEntry } from '@/data/types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 10, 28, 15, 0, 0);

const mockParams = { id: 'd1' };

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  Link: ({ children }: { children: string }) => mockCreateElement(mockText, null, children),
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
const mockShow = jest.fn();

jest.mock('@/data/StorageProvider', () => ({
  useDrinks: () => mockDrinks,
  useUserPresets: () => ({ list: jest.fn(), add: jest.fn(), update: jest.fn(), softDelete: jest.fn(), restore: jest.fn() }),
  useHiddenPresets: () => ({ list: jest.fn(), hide: jest.fn(), show: jest.fn() }),
  useDataVersion: () => 0,
}));

jest.mock('@/components/UndoBar', () => ({
  useUndo: () => ({ show: mockShow }),
}));

jest.mock('@/data/useVolumeUnit', () => ({
  useVolumeUnit: jest.fn(() => 'ml'),
}));

jest.mock('@/platform/locale', () => ({
  useDecimalSeparator: jest.fn(() => '.'),
}));

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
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

function entry(overrides: Partial<DrinkEntry> = {}): DrinkEntry {
  return {
    id: 'd1',
    name: 'Brewed coffee',
    caffeineMg: 95,
    takenAt: NOW - HOUR,
    presetId: 'brewed-coffee-8floz',
    servingLabel: '8 fl oz (237 mL)',
    volumeMl: null,
    mgPer100ml: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  mockRouter.canGoBack.mockReturnValue(true);
  mockDrinks.listInRange.mockResolvedValue([entry()]);
  mockDrinks.update.mockResolvedValue(entry());
  mockDrinks.softDelete.mockResolvedValue(undefined);
  mockDrinks.restore.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderScreen() {
  await render(<EditDrink />);
  await act(async () => {});
}

async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

describe('Edit drink: lookup', () => {
  it('says the drink no longer exists, with a link to Today, when the ID is unknown or deleted', async () => {
    mockDrinks.listInRange.mockResolvedValue([]);
    await renderScreen();

    expect(screen.getByText('This drink no longer exists.')).toBeTruthy();
    expect(screen.getByText('Back to Today')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
  });
});

describe('Edit drink: save', () => {
  it('pre-fills the form and calls update with the edited values', async () => {
    await renderScreen();

    expect(screen.getByLabelText('Name').props.value).toBe('Brewed coffee');
    expect(screen.getByLabelText('Caffeine (mg)').props.value).toBe('95');

    await type('Caffeine (mg)', '110');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockDrinks.update).toHaveBeenCalledWith('d1', {
      name: 'Brewed coffee',
      takenAt: NOW - HOUR,
      presetId: 'brewed-coffee-8floz',
      servingLabel: '8 fl oz (237 mL)',
      caffeineMg: 110,
    });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('opens a volume-mode drink in volume mode and keeps that mode on save', async () => {
    mockDrinks.listInRange.mockResolvedValue([
      entry({ name: 'Cold brew', presetId: null, servingLabel: null, caffeineMg: 80, volumeMl: 250, mgPer100ml: 32 }),
    ]);
    await renderScreen();

    expect(screen.getByLabelText('Volume (mL)').props.value).toBe('250');
    expect(screen.getByLabelText('Caffeine per 100 mL').props.value).toBe('32');

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockDrinks.update).toHaveBeenCalledWith(
      'd1',
      expect.objectContaining({ name: 'Cold brew', volumeMl: 250, mgPer100ml: 32 }),
    );
  });

  it('keeps an old drink’s original time when only its amount changes', async () => {
    const takenAt = NOW - 3 * DAY;
    mockDrinks.listInRange.mockResolvedValue([entry({ takenAt })]);
    await renderScreen();

    await type('Caffeine (mg)', '100');
    expect(screen.queryByText(/Pick a time|in the future/)).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockDrinks.update).toHaveBeenCalledWith('d1', expect.objectContaining({ takenAt, caffeineMg: 100 }));
  });

  it('applies the time limits once an old drink’s time is changed', async () => {
    mockDrinks.listInRange.mockResolvedValue([entry({ takenAt: NOW - 3 * DAY })]);
    await renderScreen();

    // One minute before the start of yesterday: outside the today-or-yesterday window (D12).
    await type('Time', String(earliestLoggedTime(NOW) - 60 * 1000));

    expect(screen.getByText('Pick a time today or yesterday')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(mockDrinks.update).not.toHaveBeenCalled();
  });
});

describe('Edit drink: delete and undo', () => {
  it('soft-deletes the drink, offers Undo, and goes back', async () => {
    await renderScreen();

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Delete Brewed coffee' }));
    });

    expect(mockDrinks.softDelete).toHaveBeenCalledWith('d1');
    expect(mockShow).toHaveBeenCalledWith(expect.objectContaining({ text: 'Deleted Brewed coffee' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('restores the drink when Undo is pressed', async () => {
    await renderScreen();

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Delete Brewed coffee' }));
    });
    const message = mockShow.mock.calls[0][0] as { onUndo(): void };
    await act(async () => {
      message.onUndo();
    });

    expect(mockDrinks.restore).toHaveBeenCalledWith('d1');
  });
});
