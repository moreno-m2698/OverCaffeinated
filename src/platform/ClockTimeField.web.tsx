// Web clock-time field (feature 004 behavior 1, rule G7, decision D7, PD7). An HTML <input
// type="time" step="300"> with a visible label. Browsers may ignore `step` or let the user type any
// minute (Safari does), so a typed time is rounded with roundToStep before it's reported, and the
// input shows the rounded time. The native version is ClockTimeField.tsx.
import { useId, useState, type ChangeEvent, type CSSProperties } from 'react';

import { roundToStep } from '@/domain/settings';
import type { ClockTime } from '@/domain/types';
import type { ClockTimeFieldProps } from '@/platform/fields.types';
import { useTheme } from '@/theme/useTheme';

// react-native-web styles its own Text but not plain DOM elements, which would fall back to the
// browser's serif default. This is the system font stack react-native-web uses.
const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// "HH:MM", optionally with seconds, as a time input reports it.
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::\d{2})?$/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** The "HH:MM" of a clock time, or "" when it's not set. */
function hhmmOf(time: ClockTime | null): string {
  return time === null ? '' : `${pad(time.hour)}:${pad(time.minute)}`;
}

/** The typed time rounded to the 5-minute step, or null when the text is empty or not a time. */
function roundedTypedTime(text: string): ClockTime | null {
  const match = TIME_PATTERN.exec(text);
  if (match === null) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return null;
  }
  return roundToStep({ hour, minute });
}

export function ClockTimeField({ label, value, onChange }: ClockTimeFieldProps) {
  const theme = useTheme();
  const id = useId();
  const inputId = `${id}-time`;
  const notSetId = `${id}-not-set`;

  // The draft is the text in the input. It follows the value prop when the saved time changes, and
  // otherwise keeps whatever the user is typing (a half-typed time isn't wiped). Compared as text,
  // so a parent that passes an equal but new object doesn't reset the draft.
  const valueText = hhmmOf(value);
  const [seenText, setSeenText] = useState(valueText);
  const [draft, setDraft] = useState(valueText);
  if (valueText !== seenText) {
    setSeenText(valueText);
    setDraft(valueText);
  }

  const onTyped = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    const time = roundedTypedTime(text);
    if (time === null) {
      // Empty or incomplete: nothing is reported until it's a time (G7).
      setDraft(text);
      return;
    }
    // Show the rounded time, so what's displayed is what's saved (G7, D7).
    setDraft(hhmmOf(time));
    onChange(time);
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

  // The contract's "Not set" for a null value. The input is empty then, so the text says why.
  const notSetStyle: CSSProperties = {
    display: 'block',
    fontFamily: SYSTEM_FONT,
    fontSize: 16,
    color: theme.colors.textMuted,
    marginBottom: 4,
  };

  return (
    <div>
      <label htmlFor={inputId} style={labelStyle}>
        {label}
      </label>
      {value === null ? (
        <span id={notSetId} style={notSetStyle}>
          Not set
        </span>
      ) : null}
      <input
        id={inputId}
        type="time"
        step={300}
        value={draft}
        aria-describedby={value === null ? notSetId : undefined}
        style={control}
        onChange={onTyped}
      />
    </div>
  );
}
