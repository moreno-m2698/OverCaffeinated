// Native (iOS and Android) time field (feature 003c behavior 9, rule L2, decision D2). It shows the
// current time as text, with a "Change" button that opens Expo's documented date-time picker from
// @expo/ui. The web version is TimeField.web.tsx. Only this file imports @expo/ui, so the web bundle
// doesn't include it (003c PD1).
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { EpochMs } from '@/domain/types';
import { useTheme } from '@/theme/useTheme';

export interface TimeFieldProps {
  label: string;
  value: EpochMs;
  min: EpochMs;
  max: EpochMs;
  onChange(value: EpochMs): void;
}

/**
 * closed: only the value and the button show.
 * open: iOS shows the inline date-and-time picker until "Done". Android shows its date dialog.
 * time: Android's second step, the time dialog, after the date was picked.
 */
type PickerStep = 'closed' | 'open' | 'time';

/** Formats a time for display in the device's locale. */
function formatTime(value: EpochMs): string {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function TimeField({ label, value, min, max, onChange }: TimeFieldProps) {
  const theme = useTheme();
  const [step, setStep] = useState<PickerStep>('closed');
  // Android picks the date and the time in two dialogs, so the picked date waits here for step two.
  const [pickedDate, setPickedDate] = useState<Date | null>(null);

  const current = new Date(value);
  const minimumDate = new Date(min);
  const maximumDate = new Date(max);
  const isIos = Platform.OS === 'ios';

  const close = () => setStep('closed');

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>{label}</Text>
      <Text style={[styles.value, { color: theme.colors.text }]}>{formatTime(value)}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Change ${label}`}
        onPress={() => setStep(step === 'closed' ? 'open' : 'closed')}
        style={({ pressed }) => [
          styles.button,
          { borderColor: theme.colors.border },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.buttonText, { color: theme.colors.accent }]}>{`Change ${label}`}</Text>
      </Pressable>

      {step === 'open' && isIos ? (
        <>
          <DateTimePicker
            value={current}
            mode="datetime"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onValueChange={(_event, date) => onChange(date.getTime())}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Done changing ${label}`}
            onPress={close}
            style={({ pressed }) => [
              styles.button,
              { borderColor: theme.colors.border },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.buttonText, { color: theme.colors.accent }]}>Done</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'open' && !isIos ? (
        <DateTimePicker
          value={current}
          mode="date"
          presentation="dialog"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onValueChange={(_event, date) => {
            setPickedDate(date);
            setStep('time');
          }}
          onDismiss={close}
        />
      ) : null}

      {step === 'time' && pickedDate ? (
        <DateTimePicker
          value={pickedDate}
          mode="time"
          presentation="dialog"
          onValueChange={(_event, date) => {
            onChange(date.getTime());
            setPickedDate(null);
            close();
          }}
          onDismiss={() => {
            setPickedDate(null);
            close();
          }}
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
