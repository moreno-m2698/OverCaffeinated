// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The repositories are fakes
// behind the StorageProvider hooks, and the router is a fake behind expo-router.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import MyDrinks from '@/app/my-drinks/index';
import { UndoProvider } from '@/components/UndoBar';
import { BUILTIN_PRESETS } from '@/domain/presets/builtin';
import type { UserPreset } from '@/domain/presets/types';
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
  useUserPresets: () => mockUserPresets,
  useHiddenPresets: () => mockHiddenPresets,
  useDataVersion: () => 0,
}));

jest.mock('@/platform/announce', () => ({
  announce: jest.fn(),
}));

// Fixed safe-area insets, so the Undo bar renders the same on every platform.
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function userPreset(id: string, name: string, servingLabel: string | null = null): UserPreset {
  return {
    kind: 'user',
    id,
    name,
    caffeineMg: 120,
    servingLabel,
    volumeMl: null,
    mgPer100ml: null,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  };
}

const SAMPLE_PRESETS: UserPreset[] = [
  userPreset('preset-a', 'Apple latte', '12 oz'),
  userPreset('preset-m', 'Morning brew'),
  userPreset('preset-z', 'Zesty tea'),
];

const redBull = BUILTIN_PRESETS.find((p) => p.id === 'red-bull-8-4floz');
if (redBull === undefined) {
  throw new Error('Red Bull is missing from BUILTIN_PRESETS.');
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUserPresets.list.mockResolvedValue(SAMPLE_PRESETS);
  mockUserPresets.softDelete.mockResolvedValue(undefined);
  mockUserPresets.restore.mockResolvedValue(undefined);
  mockHiddenPresets.list.mockResolvedValue([]);
  mockHiddenPresets.hide.mockResolvedValue(undefined);
  mockHiddenPresets.show.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <UndoProvider>
        <MyDrinks />
      </UndoProvider>
    </SafeAreaProvider>,
  );
}

async function press(element: ReturnType<typeof screen.getByRole>) {
  await act(async () => {
    fireEvent.press(element);
  });
}

describe('My drinks screen', () => {
  it('shows the heading and the add button, which opens the new-drink route', async () => {
    await renderScreen();

    // One page heading; the user's section is "Your drinks" so the name isn't repeated.
    const [pageHeading] = screen.getAllByRole('header', { name: 'My drinks' });
    expect(screen.getAllByRole('header', { name: 'My drinks' })).toHaveLength(1);
    expect(screen.getByRole('header', { name: 'Your drinks' })).toBeTruthy();
    expect(pageHeading).toBeTruthy();
    await press(screen.getByRole('button', { name: 'Add a drink to My drinks' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/my-drinks/new');
  });

  it('lists the user presets in the order the repository gives them', async () => {
    await renderScreen();

    const editButtons = screen.getAllByRole('button', { name: /^Edit / });
    expect(editButtons.map((b) => b.props.accessibilityLabel)).toEqual([
      'Edit Apple latte',
      'Edit Morning brew',
      'Edit Zesty tea',
    ]);
    expect(screen.getByText('12 oz')).toBeTruthy();
    // Only the three user presets have 120 mg. No built-in preset has that amount.
    expect(screen.getAllByText('120 mg')).toHaveLength(SAMPLE_PRESETS.length);
  });

  it('opens the edit route for a preset', async () => {
    await renderScreen();

    await press(screen.getByRole('button', { name: 'Edit Morning brew' }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/my-drinks/[id]',
      params: { id: 'preset-m' },
    });
  });

  it('shows the empty state when there are no user presets', async () => {
    mockUserPresets.list.mockResolvedValue([]);
    await renderScreen();

    expect(screen.getByText("You haven't added any drinks yet.")).toBeTruthy();
  });

  it('deletes a preset and shows Undo, which restores it', async () => {
    await renderScreen();

    await press(screen.getByRole('button', { name: 'Delete Morning brew' }));
    expect(mockUserPresets.softDelete).toHaveBeenCalledWith('preset-m');
    expect(announce).toHaveBeenCalledWith('Deleted Morning brew');

    await press(screen.getByRole('button', { name: 'Undo: Deleted Morning brew' }));
    expect(mockUserPresets.restore).toHaveBeenCalledWith('preset-m');
  });

  it('lists the built-in presets minus the hidden ones', async () => {
    mockHiddenPresets.list.mockResolvedValue(['espresso-single']);
    await renderScreen();

    expect(screen.getByRole('button', { name: 'Hide Brewed coffee' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hide Espresso, single shot' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Hidden' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show Espresso, single shot' })).toBeTruthy();
  });

  it('omits the Hidden section when nothing is hidden', async () => {
    await renderScreen();

    expect(screen.queryByRole('header', { name: 'Hidden' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Show / })).toBeNull();
  });

  it('hides a built-in preset', async () => {
    await renderScreen();

    await press(screen.getByRole('button', { name: 'Hide Brewed coffee' }));
    expect(mockHiddenPresets.hide).toHaveBeenCalledWith('brewed-coffee-8floz');
  });

  it('shows a hidden built-in preset again', async () => {
    mockHiddenPresets.list.mockResolvedValue(['espresso-single']);
    await renderScreen();

    await press(screen.getByRole('button', { name: 'Show Espresso, single shot' }));
    expect(mockHiddenPresets.show).toHaveBeenCalledWith('espresso-single');
  });

  it('toggles the source view for a built-in preset and reports the expanded state', async () => {
    await renderScreen();

    const toggle = () => screen.getByRole('button', { name: 'Source of Red Bull Energy Drink' });
    expect(toggle().props.accessibilityState).toEqual({ expanded: false });
    expect(screen.queryByRole('link', { name: /^Open source: Red Bull/ })).toBeNull();

    await press(toggle());
    expect(toggle().props.accessibilityState).toEqual({ expanded: true });
    expect(screen.getByText('Serving: 8.4 fl oz can (248 mL)')).toBeTruthy();
    expect(screen.getByRole('link', { name: `Open source: ${redBull.sources[0]!.title}` })).toBeTruthy();

    await press(toggle());
    expect(toggle().props.accessibilityState).toEqual({ expanded: false });
  });

  it('opens a built-in source URL through Linking', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen();

    await press(screen.getByRole('button', { name: 'Source of Red Bull Energy Drink' }));
    await press(screen.getByRole('link', { name: `Open source: ${redBull.sources[0]!.title}` }));

    expect(openURL).toHaveBeenCalledWith(redBull.sources[0]!.url);
  });
});
