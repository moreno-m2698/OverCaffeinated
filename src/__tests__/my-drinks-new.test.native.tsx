// React Native Testing Library reads native host components, so this test runs only in
// jest-expo's iOS and Android projects (the `.test.native.tsx` name). The repository is a fake
// behind the StorageProvider hook, and the router is a fake behind expo-router.
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import NewPreset from '@/app/my-drinks/new';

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

beforeEach(() => {
  jest.clearAllMocks();
  mockUserPresets.add.mockResolvedValue({ id: 'new-1' });
});

async function type(label: string, text: string) {
  await act(async () => {
    fireEvent.changeText(screen.getByLabelText(label), text);
  });
}

describe('add drink route', () => {
  it('saves the new preset and goes back', async () => {
    await render(<NewPreset />);

    await type('Name', 'Morning brew');
    await type('Caffeine (mg)', '120');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockUserPresets.add).toHaveBeenCalledWith({
      name: 'Morning brew',
      servingLabel: null,
      caffeineMg: 120,
    });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it('returns to My drinks when there is no screen to go back to', async () => {
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await render(<NewPreset />);

    await type('Name', 'Morning brew');
    await type('Caffeine (mg)', '120');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockRouter.replace).toHaveBeenCalledWith('/my-drinks');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
