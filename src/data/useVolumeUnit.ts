// The volume unit for the caffeine-amount input (feature 003 behavior 19, 003b rule B3).
import { useMemo } from 'react';

import { useSettings } from '@/data/StorageProvider';
import type { VolumeUnit } from '@/domain/units';
import { deviceLocale, type DeviceLocale } from '@/platform/locale';

// Countries that still use US customary units: the United States, Liberia, and Myanmar (003b D2).
const US_CUSTOMARY_REGIONS: readonly string[] = ['US', 'LR', 'MM'];

/**
 * The volume unit for a device locale (rule B3). A reported measurement system wins. When it's
 * null, as on the web, the region code decides.
 */
export function volumeUnitFor(
  locale: Pick<DeviceLocale, 'measurementSystem' | 'regionCode'>,
): VolumeUnit {
  if (locale.measurementSystem === 'us') {
    return 'floz';
  }
  if (locale.measurementSystem !== null) {
    return 'ml';
  }
  return locale.regionCode !== null && US_CUSTOMARY_REGIONS.includes(locale.regionCode)
    ? 'floz'
    : 'ml';
}

/**
 * Returns the volume unit to show: the user's saved unit (feature 004 rule G4, decision D10 of 003),
 * or, when the user chose "Match my device" (saved as null), the unit for this device.
 */
export function useVolumeUnit(): VolumeUnit {
  const { settings } = useSettings();
  const deviceUnit = useMemo(() => volumeUnitFor(deviceLocale()), []);
  return settings.volumeUnit ?? deviceUnit;
}
