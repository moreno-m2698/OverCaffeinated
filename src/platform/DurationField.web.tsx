// Web sleep-duration field (feature 004 behavior 1, rule G2, PD7). Two HTML selects, hours 0–24 and
// minutes 0–55 in steps of 5, inside a group with the field's label. At 24 hours the only minutes
// choice is 0. The native version is DurationField.tsx.
import { useId, type ChangeEvent, type CSSProperties } from 'react';

import { SLEEP_MINUTES } from '@/domain/time/sleep';
import type { DurationFieldProps } from '@/platform/fields.types';
import { useTheme } from '@/theme/useTheme';

// react-native-web styles its own Text but not plain DOM elements, which would fall back to the
// browser's serif default. This is the system font stack react-native-web uses.
const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const MAX_HOURS = SLEEP_MINUTES.max / 60;
const HOUR_CHOICES = Array.from({ length: MAX_HOURS + 1 }, (_, index) => index);
const MINUTE_CHOICES = Array.from(
  { length: 60 / SLEEP_MINUTES.step },
  (_, index) => index * SLEEP_MINUTES.step,
);

export function DurationField({ label, value, onChange }: DurationFieldProps) {
  const theme = useTheme();
  const id = useId();
  const hoursId = `${id}-hours`;
  const minutesId = `${id}-minutes`;

  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  // At 24 hours the only minutes choice is 0 (behavior 1, rule G2).
  const minuteChoices = hours === MAX_HOURS ? [0] : MINUTE_CHOICES;

  /** Reports the duration in minutes. At 24 hours the minutes are forced to 0. */
  const report = (nextHours: number, nextMinutes: number) => {
    onChange(nextHours * 60 + (nextHours === MAX_HOURS ? 0 : nextMinutes));
  };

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
        <label htmlFor={hoursId} style={labelStyle}>
          Hours
        </label>
        <select
          id={hoursId}
          value={hours}
          style={control}
          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
            report(Number(event.target.value), minutes);
          }}>
          {HOUR_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={minutesId} style={labelStyle}>
          Minutes
        </label>
        <select
          id={minutesId}
          value={minutes}
          style={control}
          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
            report(hours, Number(event.target.value));
          }}>
          {minuteChoices.map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
