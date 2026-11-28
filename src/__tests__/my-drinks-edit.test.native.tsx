// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The repository is a fake
// behind the StorageProvider hook, and the router is a fake behind expo-router.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import EditPreset from '@/app/my-drinks/[id]';
import { UndoProvider } from '@/components/UndoBar';
import type { UserPreset } from '@/domain/presets/types';
import { announce } from '@/platform/announce';

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParams: { id?: string } = {};

// The Link mock renders its text as a plain Text, so the "Back to My drinks" link can be found.
jest.mock('expo-router', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    Link: ({ children }: { children: string }) => React.createElement(Text, null, children),
  };
});

const mockUserPresets = {
  list: jest.fn(),
  add: jest.fn(),
  update: jest.fn(),
  softDelete: jest.fn(),
  restore: jest.fn(),
};

jest.mock('@/data/StorageProvider', () => ({
  useUserPresets: () => mockUserPresets,
  useHiddenPresets: () => ({ list: jest.fn(), hide: jest.fn(), show: jest.fn() }),
  useDataVersion: () => 0,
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

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// A volume-mode preset, so the edit form's exact stored values are checked too (rule B1).
const coldBrew: UserPreset = {
  kind: 'user',
  id: 'preset-1',
  name: 'Cold brew',
  caffeineMg: 160,
  servingLabel: '16 fl oz',
  volumeMl: 473.18,
  mgPer100ml: 33.81,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 'preset-1' };
  mockUserPresets.list.mockResolvedValue([coldBrew]);
  mockUserPresets.update.mockResolvedValue(coldBrew);
  mockUserPresets.softDelete.mockResolvedValue(undefined);
  mockUserPresets.restore.mockResolvedValue(undefined);
});

async function renderScreen() {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <UndoProvider>
        <EditPreset />
      </UndoProvider>
    </SafeAreaProvider>,
  );
}

async function press(element: ReturnType<typeof screen.getByRole>) {
  await act(async () => {
    fireEvent.press(element);
  });
}

describe('edit drink route', () => {
  it('says the drink no longer exists when the ID matches nothing', async () => {
    mockParams = { id: 'no-such-id' };
    await renderScreen();

    expect(await screen.findByText('This drink no longer exists.')).toBeTruthy();
    expect(screen.getByText('Back to My drinks')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('loads the preset into the form and saves the exact stored amount without changes', async () => {
    await renderScreen();

    expect((await screen.findByLabelText('Name')).props.value).toBe('Cold brew');
    await press(screen.getByRole('button', { name: 'Save' }));

    expect(mockUserPresets.update).toHaveBeenCalledWith('preset-1', {
      name: 'Cold brew',
      servingLabel: '16 fl oz',
      volumeMl: 473.18,
      mgPer100ml: 33.81,
    });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('deletes the preset, offers Undo, and goes back', async () => {
    await renderScreen();

    await screen.findByLabelText('Name');
    await press(screen.getByRole('button', { name: 'Delete Cold brew' }));

    expect(mockUserPresets.softDelete).toHaveBeenCalledWith('preset-1');
    expect(announce).toHaveBeenCalledWith('Deleted Cold brew');
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    await press(screen.getByRole('button', { name: 'Undo: Deleted Cold brew' }));
    expect(mockUserPresets.restore).toHaveBeenCalledWith('preset-1');
  });
});
