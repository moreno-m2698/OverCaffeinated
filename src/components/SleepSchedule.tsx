// The Sleep section of Settings (feature 004 behavior 1, rules G5 and G6, decisions D4 and D6, PD11).
// The bedtime and sleep duration are drafts held in this component. They save together when the user
// confirms (D4), and a draft is discarded when the screen unmounts. The preview shows the wake time
// from 002 T8, which is plain clock arithmetic, and the daylight saving note goes with it (behavior 1).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/data/StorageProvider';
import { previewWakeTime } from '@/domain/time/sleep';
import { formatClockTime } from '@/domain/time/clock';
import type { ClockTime } from '@/domain/types';
import { ClockTimeField } from '@/platform/ClockTimeField';
import { DurationField } from '@/platform/DurationField';
import { useTheme } from '@/theme/useTheme';

/** The G6 message for a save that failed (behavior 1 and the instant saves share it). */
export const SAVE_FAILED_MESSAGE = "Couldn't save this setting. Try again.";

/** True when the drafts differ from the confirmed values (behavior 1). */
function differs(
  draftBedtime: ClockTime | null,
  draftMinutes: number,
  confirmedBedtime: ClockTime | null,
  confirmedMinutes: number,
): boolean {
  return !sameBedtime(draftBedtime, confirmedBedtime) || draftMinutes !== confirmedMinutes;
}

function sameBedtime(a: ClockTime | null, b: ClockTime | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return a.hour === b.hour && a.minute === b.minute;
}

export function SleepSchedule() {
  const { settings, confirmSleep, clearBedtime } = useSettings();
  const { colors, spacing } = useTheme();

  // PD11: the drafts start from the confirmed values and live only as long as this component.
  const [draftBedtime, setDraftBedtime] = useState<ClockTime | null>(settings.bedtime);
  const [draftMinutes, setDraftMinutes] = useState<number>(settings.sleepMinutes);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const dirty = differs(draftBedtime, draftMinutes, settings.bedtime, settings.sleepMinutes);
  const preview = draftBedtime === null ? null : previewWakeTime(draftBedtime, draftMinutes);

  /** Changes a draft. Any earlier save message no longer applies, so it's cleared. */
  function changeBedtime(next: ClockTime) {
    setFailed(false);
    setDraftBedtime(next);
  }

  function changeMinutes(next: number) {
    setFailed(false);
    setDraftMinutes(next);
  }

  /** Saves both values together (D4). On failure the drafts stay as the user left them (G6). */
  async function confirm() {
    if (draftBedtime === null || busy) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await confirmSleep(draftBedtime, draftMinutes);
      setDraftBedtime(draftBedtime);
      setDraftMinutes(draftMinutes);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  /** Puts both drafts back to the confirmed values. */
  function cancel() {
    setFailed(false);
    setDraftBedtime(settings.bedtime);
    setDraftMinutes(settings.sleepMinutes);
  }

  /** Clears the confirmed bedtime right away and keeps the duration (behavior 1). */
  async function clear() {
    if (busy) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await clearBedtime();
      setDraftBedtime(null);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.container, { gap: spacing(4) }]}>
      <Text style={[styles.body, { color: colors.textMuted }]}>
        Your bedtime and how long you sleep.
      </Text>

      <ClockTimeField label="Bedtime" value={draftBedtime} onChange={changeBedtime} />
      <DurationField label="Sleep duration" value={draftMinutes} onChange={changeMinutes} />

      {preview === null ? null : (
        <View style={{ gap: spacing(2) }}>
          <Text style={[styles.preview, { color: colors.text }]}>
            {`You'd wake up at ${formatClockTime(preview.time)} ${preview.nextDay ? 'the next day' : 'the same day'}.`}
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            On the nights the clocks change, the wake time on the clock is an hour earlier or later.
          </Text>
        </View>
      )}

      {dirty ? (
        <Text style={[styles.unconfirmed, { color: colors.warning }]}>Unconfirmed changes</Text>
      ) : null}

      {dirty ? (
        <View style={[styles.row, { gap: spacing(3) }]}>
          <ActionButton
            label="Confirm sleep schedule"
            primary
            disabled={draftBedtime === null || busy}
            onPress={() => void confirm()}
          />
          <ActionButton label="Cancel" disabled={busy} onPress={cancel} />
        </View>
      ) : null}

      {settings.bedtime === null ? null : (
        <View style={[styles.row, { gap: spacing(3) }]}>
          <ActionButton label="Clear bedtime" disabled={busy} onPress={() => void clear()} />
        </View>
      )}

      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
          {SAVE_FAILED_MESSAGE}
        </Text>
      ) : null}
    </View>
  );
}

interface ActionButtonProps {
  label: string;
  primary?: boolean;
  disabled: boolean;
  onPress(): void;
}

/** A text button of at least 44 points tall. Its disabled state is set for native and for the web (PD8). */
function ActionButton({ label, primary, disabled, onPress }: ActionButtonProps) {
  const { colors, spacing } = useTheme();
  const accent = primary === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: accent ? colors.accent : colors.surface,
          borderColor: accent ? colors.accent : colors.border,
          paddingHorizontal: spacing(3),
        },
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <Text style={[styles.buttonLabel, { color: accent ? colors.background : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
  },
  body: {
    fontSize: 16,
  },
  preview: {
    fontSize: 18,
    fontWeight: '600',
  },
  unconfirmed: {
    fontSize: 16,
    fontWeight: '600',
  },
  warning: {
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
