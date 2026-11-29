// Native sleep-duration field (feature 004 behavior 1, rule G2, PD7). React Native has no select, so
// hours and minutes each have a − and + pair. Minutes move in steps of 5. At 24 hours the minutes
// are 0, and both minute buttons are disabled. The web version is DurationField.web.tsx.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SLEEP_MINUTES } from '@/domain/time/sleep';
import type { DurationFieldProps } from '@/platform/fields.types';
import { useTheme } from '@/theme/useTheme';

const MAX_HOURS = SLEEP_MINUTES.max / 60;
const MINUTE_STEP = SLEEP_MINUTES.step;
const LAST_MINUTE_INDEX = 60 / MINUTE_STEP - 1;

/** The duration in minutes. At 24 hours the minutes are forced to 0. */
function durationFrom(hours: number, minutes: number): number {
  return hours * 60 + (hours === MAX_HOURS ? 0 : minutes);
}

interface StepButtonProps {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress(): void;
  color: string;
  borderColor: string;
}

/**
 * A − or + button, at least 44 by 44 points. Its disabled state is set twice: accessibilityState for
 * native, and aria-disabled, which react-native-web reads (PD8).
 */
function StepButton({ label, symbol, disabled, onPress, color, borderColor }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        { borderColor },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <Text style={[styles.stepText, { color }]}>{symbol}</Text>
    </Pressable>
  );
}

export function DurationField({ label, value, onChange }: DurationFieldProps) {
  const theme = useTheme();

  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  const minuteIndex = Math.floor(minutes / MINUTE_STEP);

  const atMaxHours = hours >= MAX_HOURS;
  const hoursDownDisabled = hours <= 0;
  const hoursUpDisabled = atMaxHours;
  const minutesDownDisabled = atMaxHours || minuteIndex <= 0;
  const minutesUpDisabled = atMaxHours || minuteIndex >= LAST_MINUTE_INDEX;

  // Each setter also checks its range, so no press can report a value outside SLEEP_MINUTES.
  const setHours = (nextHours: number) => {
    if (nextHours < 0 || nextHours > MAX_HOURS) {
      return;
    }
    onChange(durationFrom(nextHours, minutes));
  };
  const setMinutes = (nextIndex: number) => {
    if (atMaxHours || nextIndex < 0 || nextIndex > LAST_MINUTE_INDEX) {
      return;
    }
    onChange(durationFrom(hours, nextIndex * MINUTE_STEP));
  };

  const buttonColor = theme.colors.accent;
  const border = theme.colors.border;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>{label}</Text>
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.value, { color: theme.colors.text }]}>
        {`${hours} h ${minutes} min`}
      </Text>

      <View style={styles.row}>
        <Text style={[styles.rowName, { color: theme.colors.textMuted }]}>Hours</Text>
        <StepButton
          label="Decrease hours"
          symbol="−"
          disabled={hoursDownDisabled}
          onPress={() => setHours(hours - 1)}
          color={buttonColor}
          borderColor={border}
        />
        <StepButton
          label="Increase hours"
          symbol="+"
          disabled={hoursUpDisabled}
          onPress={() => setHours(hours + 1)}
          color={buttonColor}
          borderColor={border}
        />
      </View>

      <View style={styles.row}>
        <Text style={[styles.rowName, { color: theme.colors.textMuted }]}>Minutes</Text>
        <StepButton
          label="Decrease minutes"
          symbol="−"
          disabled={minutesDownDisabled}
          onPress={() => setMinutes(minuteIndex - 1)}
          color={buttonColor}
          borderColor={border}
        />
        <StepButton
          label="Increase minutes"
          symbol="+"
          disabled={minutesUpDisabled}
          onPress={() => setMinutes(minuteIndex + 1)}
          color={buttonColor}
          borderColor={border}
        />
      </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowName: {
    flex: 1,
    fontSize: 16,
  },
  stepButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
  },
  stepText: {
    fontSize: 20,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
