// Pure rule tests for the volume unit (003b criterion 10). expo-localization is mocked, so the
// tests run in every Jest project without the native module.
import { volumeUnitFor } from '@/data/useVolumeUnit';

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => []),
}));

// The hook reads the saved unit from the provider. These rule tests don't render it.
jest.mock('@/data/StorageProvider', () => ({
  useSettings: jest.fn(),
}));

describe('volumeUnitFor (003b rule B3)', () => {
  it('gives floz for the US measurement system', () => {
    expect(volumeUnitFor({ measurementSystem: 'us', regionCode: 'US' })).toBe('floz');
    expect(volumeUnitFor({ measurementSystem: 'us', regionCode: 'FR' })).toBe('floz');
  });

  it('gives ml for the metric and UK measurement systems', () => {
    expect(volumeUnitFor({ measurementSystem: 'metric', regionCode: 'US' })).toBe('ml');
    expect(volumeUnitFor({ measurementSystem: 'uk', regionCode: 'GB' })).toBe('ml');
  });

  it('gives floz when the system is null and the region is US, LR, or MM', () => {
    expect(volumeUnitFor({ measurementSystem: null, regionCode: 'US' })).toBe('floz');
    expect(volumeUnitFor({ measurementSystem: null, regionCode: 'LR' })).toBe('floz');
    expect(volumeUnitFor({ measurementSystem: null, regionCode: 'MM' })).toBe('floz');
  });

  it('gives ml when the system is null and the region is anywhere else', () => {
    expect(volumeUnitFor({ measurementSystem: null, regionCode: 'FR' })).toBe('ml');
  });

  it('gives ml when the system and the region are both null', () => {
    expect(volumeUnitFor({ measurementSystem: null, regionCode: null })).toBe('ml');
  });
});
