// Hook tests for the volume unit (feature 004 rule G4). They run on iOS and Android, where the
// rendering library works. The settings come from a fake provider, and the device locale from a
// mocked expo-localization, so no database or native module is needed.
import { renderHook } from '@testing-library/react-native';

import { useVolumeUnit } from '@/data/useVolumeUnit';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import type { Settings } from '@/domain/types';

let mockSettings: Settings = { ...DEFAULT_SETTINGS };
let mockLocale: { measurementSystem: string | null; regionCode: string | null; decimalSeparator: string } = {
  measurementSystem: 'metric',
  regionCode: 'FR',
  decimalSeparator: ',',
};

jest.mock('@/data/StorageProvider', () => ({
  useSettings: () => ({
    settings: mockSettings,
    set: jest.fn(),
    confirmSleep: jest.fn(),
    clearBedtime: jest.fn(),
  }),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [mockLocale],
}));

beforeEach(() => {
  mockSettings = { ...DEFAULT_SETTINGS };
  mockLocale = { measurementSystem: 'metric', regionCode: 'FR', decimalSeparator: ',' };
});

describe('useVolumeUnit (004 G4)', () => {
  it('004-4 (G4): with "Match my device" (null), it returns the unit for a metric device', async () => {
    mockSettings = { ...DEFAULT_SETTINGS, volumeUnit: null };
    mockLocale = { measurementSystem: 'metric', regionCode: 'FR', decimalSeparator: ',' };

    const { result } = await renderHook(() => useVolumeUnit());

    expect(result.current).toBe('ml');
  });

  it('004-4 (G4): with "Match my device" (null), it returns the unit for a US device', async () => {
    mockSettings = { ...DEFAULT_SETTINGS, volumeUnit: null };
    mockLocale = { measurementSystem: 'us', regionCode: 'US', decimalSeparator: '.' };

    const { result } = await renderHook(() => useVolumeUnit());

    expect(result.current).toBe('floz');
  });

  it('004-4 (G4): with a saved unit, it returns the saved unit, whatever the device uses', async () => {
    mockSettings = { ...DEFAULT_SETTINGS, volumeUnit: 'floz' };
    mockLocale = { measurementSystem: 'metric', regionCode: 'FR', decimalSeparator: ',' };

    const { result } = await renderHook(() => useVolumeUnit());

    expect(result.current).toBe('floz');
  });

  it('004-4 (G4): with a saved milliliter unit on a US device, it returns milliliters', async () => {
    mockSettings = { ...DEFAULT_SETTINGS, volumeUnit: 'ml' };
    mockLocale = { measurementSystem: 'us', regionCode: 'US', decimalSeparator: '.' };

    const { result } = await renderHook(() => useVolumeUnit());

    expect(result.current).toBe('ml');
  });
});
