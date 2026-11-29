// Native clock-time field (feature 004 behavior 1, rule G7, decision D8, PD7). It shows a time of day
// as text, with a "Change" button that opens Expo's time picker from @expo/ui. The installed picker
// has no minute-interval prop, so the picked time is rounded with roundToStep before it's reported.
// The web version is ClockTimeField.web.tsx. This file and TimeField.tsx are the only ones that
// import @expo/ui, so the web bundle doesn't include it (003c PD1).
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { roundToStep } from '@/domain/settings';
import { formatClockTime } from '@/domain/time/clock';
import type { ClockTime } from '@/domain/types';
import type { ClockTimeFieldProps } from '@/platform/fields.types';
import { useTheme } from '@/theme/useTheme';

/** Where the picker opens when no time is set yet (PD7). */
const DEFAULT_PICKER_TIME: ClockTime = { hour: 23, minute: 0 };

/** A Date on today's local date with the clock time, for the picker's controlled value. */
function dateFromClock(time: ClockTime): Date {
  const date = new Date();
  date.setHours(time.hour, time.minute, 0, 0);
  return date;
}

/** The picked local time, rounded to the 5-minute step (rule G7). */
function clockFromDate(date: Date): ClockTime {
  return roundToStep({ hour: date.getHours(), minute: date.getMinutes() });
}

export function ClockTimeField({ label, value, onChange }: ClockTimeFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const isIos = Platform.OS === 'ios';

  const shownText = value === null ? 'Not set' : formatClockTime(value);
  const pickerValue = dateFromClock(value ?? DEFAULT_PICKER_TIME);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>{label}</Text>
      <Text style={[styles.value, { color: theme.colors.text }]}>{shownText}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Change ${label}`}
        onPress={() => setOpen((wasOpen) => !wasOpen)}
        style={({ pressed }) => [
          styles.button,
          { borderColor: theme.colors.border },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.buttonText, { color: theme.colors.accent }]}>{`Change ${label}`}</Text>
      </Pressable>

      {open && isIos ? (
        <>
          <DateTimePicker
            value={pickerValue}
            mode="time"
            onValueChange={(_event, date) => onChange(clockFromDate(date))}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Done changing ${label}`}
            onPress={() => setOpen(false)}
            style={({ pressed }) => [
              styles.button,
              { borderColor: theme.colors.border },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.buttonText, { color: theme.colors.accent }]}>Done</Text>
          </Pressable>
        </>
      ) : null}

      {open && !isIos ? (
        <DateTimePicker
          value={pickerValue}
          mode="time"
          presentation="dialog"
          onValueChange={(_event, date) => {
            onChange(clockFromDate(date));
            setOpen(false);
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    fontSize: 16,
  },
  value: {
    fontSize: 16,
  },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  buttonText: {
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
