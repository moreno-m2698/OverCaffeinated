// Web time field (feature 003c behavior 9, rule L2, decision D1 and 003c PD2). A Day choice (Today
// or Yesterday) plus an HTML <input type="time">, both with visible labels. The browser's own
// controls handle the keyboard and screen readers. The native version is TimeField.tsx.
import { useId, useState, type ChangeEvent, type CSSProperties } from 'react';

import {
  combineDayAndTime,
  combineWithDateOf,
  isSameLocalDay,
  splitDayAndTime,
  type DayChoice,
} from '@/domain/drinks/time';
import type { EpochMs } from '@/domain/types';
import { useTheme } from '@/theme/useTheme';

// react-native-web styles its own Text but not plain DOM elements, which would fall back to the
// browser's serif default. This is the system font stack react-native-web uses.
const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export interface TimeFieldProps {
  label: string;
  value: EpochMs;
  min: EpochMs;
  max: EpochMs;
  onChange(value: EpochMs): void;
}

/**
 * The Day choice. "other" is used only when the value is on neither today nor yesterday (for
 * example, an older drink opened for editing). It then shows that drink's own date.
 */
type DayOption = DayChoice | 'other';

/** What the two controls show. Kept apart from `value`, so a half-typed time isn't wiped. */
interface Draft {
  day: DayOption;
  hhmm: string;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** The "HH:MM" of an instant, in local time. */
function hhmmOf(at: EpochMs): string {
  const local = new Date(at);
  return `${pad(local.getHours())}:${pad(local.getMinutes())}`;
}

function draftFrom(value: EpochMs, now: EpochMs): Draft {
  const parts = splitDayAndTime(value, now);
  return { day: parts.day ?? 'other', hhmm: parts.hhmm };
}

function isDayOption(value: string): value is DayOption {
  return value === 'today' || value === 'yesterday' || value === 'other';
}

export function TimeField({ label, value, min, max, onChange }: TimeFieldProps) {
  const theme = useTheme();
  const id = useId();
  const dayId = `${id}-day`;
  const timeId = `${id}-time`;
  // The clock is read once, when the field mounts, so render stays pure. A form is open for
  // minutes at most, so the Day choices can't go stale in practice.
  const [now] = useState(() => Date.now());

  // When the parent passes a new value (including the one this field just reported), the draft
  // follows it. Otherwise the draft keeps whatever the user is typing.
  const [seenValue, setSeenValue] = useState(value);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(value, now));
  if (value !== seenValue) {
    setSeenValue(value);
    setDraft(draftFrom(value, now));
  }

  /** The instant the draft describes, or null while the time is incomplete or invalid. */
  const instantOf = (next: Draft): EpochMs | null =>
    next.day === 'other'
      ? combineWithDateOf(value, next.hhmm)
      : combineDayAndTime(now, next.day, next.hhmm);

  const update = (next: Draft) => {
    setDraft(next);
    const instant = instantOf(next);
    if (instant !== null) {
      onChange(instant);
    }
  };

  // The min and max attributes only apply when both limits fall on the chosen day (003c behavior 9).
  // Otherwise the form's messages handle the range.
  const chosenDay: EpochMs =
    draft.day === 'today'
      ? now
      : draft.day === 'yesterday'
        ? (combineDayAndTime(now, 'yesterday', '00:00') ?? now)
        : value;
  const limitsOnChosenDay = isSameLocalDay(min, chosenDay) && isSameLocalDay(max, chosenDay);

  const otherDayLabel = new Date(value).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const control: CSSProperties = {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 44,
    fontSize: 16,
    fontFamily: SYSTEM_FONT,
    padding: '8px 12px',
    borderRadius: 8,
    border: `1px solid ${theme.colors.border}`,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    colorScheme: theme.scheme,
  };
  // Matches the app's other form labels (DrinkForm: 16 px, weight 600, text color).
  const labelStyle: CSSProperties = {
    display: 'block',
    fontFamily: SYSTEM_FONT,
    fontSize: 16,
    fontWeight: 600,
    color: theme.colors.text,
    marginBottom: 4,
  };
  const group: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };

  return (
    <div role="group" aria-label={label} style={group}>
      <div>
        <label htmlFor={dayId} style={labelStyle}>
          Day
        </label>
        <select
          id={dayId}
          value={draft.day}
          style={control}
          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
            if (isDayOption(event.target.value)) {
              update({ ...draft, day: event.target.value });
            }
          }}>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          {draft.day === 'other' ? <option value="other">{otherDayLabel}</option> : null}
        </select>
      </div>
      <div>
        <label htmlFor={timeId} style={labelStyle}>
          {label}
        </label>
        <input
          id={timeId}
          type="time"
          value={draft.hhmm}
          min={limitsOnChosenDay ? hhmmOf(min) : undefined}
          max={limitsOnChosenDay ? hhmmOf(max) : undefined}
          style={control}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            update({ ...draft, hhmm: event.target.value });
          }}
        />
      </div>
    </div>
  );
}
