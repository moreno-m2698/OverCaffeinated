// Native test for the Add drink preset list (feature 003c behavior 6, feature 003 P4 and behavior 16).
// The repositories are fakes behind the StorageProvider hooks.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PresetPicker } from '@/components/PresetPicker';
import type { UserPreset } from '@/domain/presets/types';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 28, 15, 0, 0);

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

jest.mock('@/data/StorageProvider', () => ({
  useDrinks: () => mockDrinks,
  useUserPresets: () => mockUserPresets,
  useHiddenPresets: () => mockHiddenPresets,
  useDataVersion: () => 0,
}));

function userPreset(id: string, name: string, caffeineMg: number, servingLabel: string | null = null): UserPreset {
  return {
    kind: 'user',
    id,
    name,
    caffeineMg,
    servingLabel,
    volumeMl: null,
    mgPer100ml: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
  };
}

/** Renders the picker with the given data, and waits until its lists have loaded. */
async function renderPicker({
  recentIds = [],
  user = [],
  hidden = [],
  onPick = jest.fn(),
  onCustom = jest.fn(),
}: {
  recentIds?: string[];
  user?: UserPreset[];
  hidden?: string[];
  onPick?: jest.Mock;
  onCustom?: jest.Mock;
}) {
  mockDrinks.recentPresetIds.mockResolvedValue(recentIds);
  mockUserPresets.list.mockResolvedValue(user);
  mockHiddenPresets.list.mockResolvedValue(hidden);
  await render(<PresetPicker onPick={onPick} onCustom={onCustom} />);
  await act(async () => {});
  return { onPick, onCustom };
}

/** The headings on screen, in order. */
function headings(): string[] {
  return screen.getAllByRole('header').map((node) => String(node.props.children));
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('PresetPicker sections', () => {
  it('shows Your drinks and Built-in, in that order, with no Recent section when nothing was logged lately', async () => {
    await renderPicker({ user: [userPreset('u1', 'Morning mug', 150)] });

    expect(headings()).toEqual(['Your drinks', 'Built-in']);
  });

  it('shows Recent first, then Your drinks, then Built-in, and repeats a recent preset in its own section', async () => {
    await renderPicker({
      recentIds: ['brewed-coffee-8floz', 'u1'],
      user: [userPreset('u1', 'Morning mug', 150)],
    });

    expect(headings()).toEqual(['Recent', 'Your drinks', 'Built-in']);
    expect(
      screen.getAllByRole('button', { name: 'Brewed coffee, 8 fl oz (237 mL), 95 milligrams' }),
    ).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Morning mug, 150 milligrams' })).toHaveLength(2);
  });

  it('asks for recent drinks in the last 30 days, at most 5', async () => {
    await renderPicker({});

    expect(mockDrinks.recentPresetIds).toHaveBeenCalledWith(NOW - 30 * DAY, 25);
  });

  it('keeps recent presets in the order the data layer gives them', async () => {
    await renderPicker({ recentIds: ['cola-12floz', 'brewed-coffee-8floz'] });

    const rows = screen
      .getAllByRole('button')
      .map((node) => String(node.props.accessibilityLabel))
      .filter((label) => label !== 'Custom drink');
    expect(rows.slice(0, 2)).toEqual([
      'Cola, 12 fl oz can (355 mL), 33 milligrams',
      'Brewed coffee, 8 fl oz (237 mL), 95 milligrams',
    ]);
  });
});

describe('PresetPicker hidden and missing presets', () => {
  it('leaves hidden built-in presets out of Recent and Built-in', async () => {
    await renderPicker({ recentIds: ['cola-12floz', 'brewed-coffee-8floz'], hidden: ['cola-12floz'] });

    expect(screen.queryByRole('button', { name: 'Cola, 12 fl oz can (355 mL), 33 milligrams' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Brewed coffee, 8 fl oz (237 mL), 95 milligrams' })).toHaveLength(2);
  });

  it('skips recent IDs that no longer exist, such as a deleted user preset', async () => {
    await renderPicker({ recentIds: ['deleted-user-preset'] });

    expect(headings()).toEqual(['Built-in']);
  });

  it('never shows a hidden built-in preset in any section', async () => {
    await renderPicker({ hidden: ['decaf-coffee-8floz'] });

    expect(screen.queryByRole('button', { name: /Decaf coffee/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Brewed coffee/ })).toHaveLength(1);
  });
});

describe('PresetPicker search', () => {
  it('filters every section by name, ignoring case', async () => {
    await renderPicker({
      recentIds: ['cola-12floz', 'brewed-coffee-8floz'],
      user: [userPreset('u1', 'Cola float', 60), userPreset('u2', 'Morning mug', 150)],
    });

    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Search drinks'), 'COLA');
    });

    expect(headings()).toEqual(['Recent', 'Your drinks', 'Built-in']);
    expect(screen.queryAllByRole('button', { name: /Brewed coffee/ })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /Morning mug/ })).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'Cola float, 60 milligrams' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Cola, 12 fl oz/ })).toHaveLength(2);
  });

  it('hides the Recent and Your drinks sections when the search matches nothing in them', async () => {
    await renderPicker({
      recentIds: ['brewed-coffee-8floz'],
      user: [userPreset('u1', 'Morning mug', 150)],
    });

    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Search drinks'), 'tea');
    });

    expect(headings()).toEqual(['Built-in']);
    expect(screen.getAllByRole('button', { name: /Black tea/ })).toHaveLength(1);
  });

  it('says so when nothing matches', async () => {
    await renderPicker({});

    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Search drinks'), 'zzz');
    });

    expect(screen.getByText('No drinks match "zzz". Try another search, or choose Custom drink.')).toBeTruthy();
  });
});

describe('PresetPicker actions', () => {
  it('calls onPick with the preset that was pressed', async () => {
    const { onPick } = await renderPicker({ user: [userPreset('u1', 'Morning mug', 150, '16 oz mug')] });

    fireEvent.press(screen.getByRole('button', { name: 'Morning mug, 16 oz mug, 150 milligrams' }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ kind: 'user', id: 'u1', name: 'Morning mug' }));
  });

  it('calls onCustom from the Custom drink button at the top', async () => {
    const { onCustom, onPick } = await renderPicker({});

    fireEvent.press(screen.getByRole('button', { name: 'Custom drink' }));

    expect(onCustom).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});
