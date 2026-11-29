// The current time for the Today screen (feature 005 behavior 5, rule PD6). It updates every 60
// seconds, and again when the app becomes active, because timers can be late after a sleep.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { EpochMs } from '@/domain/types';

/** How often the dashboard refreshes, in milliseconds (feature 005 behavior 5). */
export const NOW_TICK_MS = 60_000;

/** `Date.now()`, updated every 60 seconds and when the app becomes active (feature 005 behavior 5). */
export function useNow(): EpochMs {
  const [now, setNow] = useState<EpochMs>(() => Date.now());

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = setInterval(refresh, NOW_TICK_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return now;
}
