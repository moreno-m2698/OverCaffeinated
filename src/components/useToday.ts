// The local day that Today shows (feature 003c rule C3). It moves to the next day at local midnight,
// without a reload, and it checks again when the app becomes visible, because timers can be late
// after a sleep.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayContaining } from '@/domain/time/day';
import type { TimeRange } from '@/domain/types';

/** Small extra delay past midnight, so the timer never fires just before the day changes. */
const MIDNIGHT_SLACK_MS = 50;

/** The calendar day that contains now, updated at the next day start and when the app becomes visible (C3). */
export function useToday(): TimeRange {
  const [range, setRange] = useState<TimeRange>(() => dayContaining(Date.now()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Recomputes today, updates the state only if the day changed, and schedules the next midnight.
    const refresh = () => {
      clearTimeout(timer);
      const today = dayContaining(Date.now());
      setRange((prev) => (prev.start === today.start && prev.end === today.end ? prev : today));
      timer = setTimeout(refresh, Math.max(0, today.end - Date.now() + MIDNIGHT_SLACK_MS));
    };

    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return range;
}
