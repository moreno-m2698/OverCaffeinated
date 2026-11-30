// The drink form shared by Add drink and Edit drink (feature 003c behavior 7, rules C2 and C2a; feature
// 003 behaviors 7, 10, 12, 13 and 14). It has the name, the caffeine-amount input, the time, and, for a
// custom drink, the "Save to My drinks" switch. The large-amount check replaces the button at 1,000 mg
// or more. It builds a NewDrink and hands it to onSubmit. The screen decides what happens next.
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { CaffeineAmountInput, type CaffeineAmount } from '@/components/CaffeineAmountInput';
import { IntakeWarnings, useIntakeWarnings } from '@/components/IntakeWarnings';
import { LargeAmountCheck } from '@/components/LargeAmountCheck';
import type { NewDrink } from '@/data/types';
import { useVolumeUnit } from '@/data/useVolumeUnit';
import {
  FUTURE_TOLERANCE_MS,
  earliestLoggedTime,
  loggedTimeError,
} from '@/domain/drinks/time';
import { needsLargeAmountCheck } from '@/domain/drinks/today';
import type { EpochMs } from '@/domain/types';
import { totalMg } from '@/domain/units';
import { TimeField } from '@/platform/TimeField';
import { useTheme } from '@/theme/useTheme';

/** The longest name, in characters (feature 003 behavior 7). */
export const NAME_MAX_LENGTH = 60;

/** The starting values of the form. Read once, when the form mounts. */
export interface DrinkFormInitial {
  name: string;
  servingLabel: string | null;
  presetId: string | null;
  amount: CaffeineAmount | null;
  takenAt: EpochMs;
}

export interface DrinkFormProps {
  mode: 'add' | 'edit';
  initial: DrinkFormInitial;
  /** Shows the "Save to My drinks" switch. Only custom drinks on Add drink have it. */
  showSaveToMyDrinks: boolean;
  /** Saves the drink. The screen navigates away when this resolves. A rejection shows an error. */
  onSubmit(drink: NewDrink, saveToMyDrinks: boolean): Promise<void>;
  /** When editing: the saved drink's ID. Its saved amount isn't counted in the warnings (feature 006 W1). */
  replacingId?: string;
}

/** The name's error in words, or null. An empty name shows its error only after it was touched. */
function nameError(trimmed: string, touched: boolean): string | null {
  if (trimmed.length === 0) {
    return touched ? 'Enter a name for this drink.' : null;
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return `The name is ${trimmed.length} characters. Use ${NAME_MAX_LENGTH} or fewer.`;
  }
  return null;
}

/** The time error in words, or null (feature 003c behavior 9). */
function timeMessage(error: 'too-early' | 'in-future' | null): string | null {
  if (error === 'too-early') {
    return 'Pick a time today or yesterday';
  }
  if (error === 'in-future') {
    return 'That time is in the future';
  }
  return null;
}

/** The total mg of an amount, for the large-amount check (feature 003 S11). */
function totalOf(amount: CaffeineAmount): number {
  return amount.mode === 'total' ? amount.caffeineMg : totalMg(amount.volumeMl, amount.mgPer100ml);
}

export function DrinkForm({ mode, initial, showSaveToMyDrinks, onSubmit, replacingId }: DrinkFormProps) {
  const { colors, spacing } = useTheme();
  const unit = useVolumeUnit();
  // Read once, when the form mounts. Date.now() isn't called during render (React Compiler rule).
  const [now] = useState(() => Date.now());

  const [name, setName] = useState(initial.name);
  const [nameTouched, setNameTouched] = useState(false);
  const [amount, setAmount] = useState<CaffeineAmount | null>(initial.amount);
  const [takenAt, setTakenAt] = useState<EpochMs>(initial.takenAt);
  const [saveToMyDrinks, setSaveToMyDrinks] = useState(false);
  // True while the large-amount check replaces the button (feature 003 behavior 13).
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);

  const trimmedName = name.trim();
  const nameErr = nameError(trimmedName, nameTouched);
  const nameOk = trimmedName.length > 0 && trimmedName.length <= NAME_MAX_LENGTH;

  // C2a: when editing, the time limits apply only once the user changes the time. An older drink
  // keeps its original time when only its name or amount changes.
  const timeChanged = mode === 'edit' && takenAt !== initial.takenAt;
  const rawTimeError = loggedTimeError(takenAt, now);
  const timeError = rawTimeError !== null && (mode === 'add' || timeChanged) ? rawTimeError : null;

  const valid = nameOk && amount !== null && timeError === null;
  const actionDisabled = !valid || submitting;
  const large = amount !== null && needsLargeAmountCheck(totalOf(amount));

  // The warnings use only a valid amount and time (feature 006 behavior 1). The name isn't needed.
  const candidate =
    amount !== null && timeError === null ? { caffeineMg: totalOf(amount), takenAt } : null;
  const warnings = useIntakeWarnings(candidate, replacingId);

  /** Any edit cancels a pending large-amount check, because the amount or time may have changed. */
  function edited() {
    setChecking(false);
    setSubmitFailed(false);
  }

  async function submit() {
    if (amount === null) {
      return;
    }
    const base = {
      name: trimmedName,
      takenAt,
      presetId: initial.presetId,
      servingLabel: initial.servingLabel,
    };
    const drink: NewDrink =
      amount.mode === 'total'
        ? { ...base, caffeineMg: amount.caffeineMg }
        : { ...base, volumeMl: amount.volumeMl, mgPer100ml: amount.mgPer100ml };

    setSubmitting(true);
    setSubmitFailed(false);
    try {
      await onSubmit(drink, showSaveToMyDrinks && saveToMyDrinks);
    } catch {
      setSubmitFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  function onActionPress() {
    if (actionDisabled) {
      return;
    }
    if (large) {
      setChecking(true);
      return;
    }
    void submit();
  }

  const actionLabel = mode === 'add' ? 'Log drink' : 'Save';
  const timeText = timeMessage(timeError);

  return (
    <View style={{ gap: spacing(5) }}>
      <View style={{ gap: spacing(2) }}>
        <Text style={[styles.label, { color: colors.text }]}>Name</Text>
        <TextInput
          accessibilityLabel="Name"
          accessibilityHint={nameErr ?? undefined}
          aria-invalid={nameErr !== null}
          value={name}
          onChangeText={(text) => {
            edited();
            setName(text);
            setNameTouched(true);
          }}
          onBlur={() => setNameTouched(true)}
          autoCapitalize="sentences"
          style={[
            styles.input,
            { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        />
        {nameErr === null ? null : (
          <Text style={[styles.error, { color: colors.warning }]}>{nameErr}</Text>
        )}
      </View>

      {initial.servingLabel === null ? null : (
        <Text style={[styles.body, { color: colors.textMuted }]}>{`Serving: ${initial.servingLabel}`}</Text>
      )}

      <CaffeineAmountInput
        value={amount}
        unit={unit}
        onChange={(next) => {
          edited();
          setAmount(next);
        }}
      />

      <View style={{ gap: spacing(2) }}>
        <TimeField
          label="Time"
          value={takenAt}
          min={earliestLoggedTime(now)}
          max={now + FUTURE_TOLERANCE_MS}
          onChange={(next) => {
            edited();
            setTakenAt(next);
          }}
        />
        {timeText === null ? null : (
          <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.warning }]}>
            {timeText}
          </Text>
        )}
      </View>

      {showSaveToMyDrinks ? (
        <View style={[styles.switchRow, { gap: spacing(3) }]}>
          <Text style={[styles.label, { color: colors.text, flex: 1 }]}>Save to My drinks</Text>
          <Switch
            accessibilityLabel="Save to My drinks"
            // react-native-web doesn't pass accessibilityLabel through on Switch.
            aria-label="Save to My drinks"
            accessibilityRole="switch"
            value={saveToMyDrinks}
            onValueChange={setSaveToMyDrinks}
          />
        </View>
      ) : null}

      {submitFailed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.warning }]}>
          {"Couldn't save this drink. Try again."}
        </Text>
      ) : null}

      <IntakeWarnings warnings={warnings} />

      {checking && amount !== null ? (
        <LargeAmountCheck
          caffeineMg={totalOf(amount)}
          confirmLabel={mode === 'add' ? 'Yes, log it' : 'Yes, save it'}
          onConfirm={() => {
            setChecking(false);
            void submit();
          }}
          onCancel={() => setChecking(false)}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          accessibilityState={{ disabled: actionDisabled }}
          aria-disabled={actionDisabled}
          disabled={actionDisabled}
          onPress={onActionPress}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.accent,
              borderColor: colors.accent,
              paddingHorizontal: spacing(5),
              opacity: actionDisabled ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}>
          <Text style={[styles.buttonLabel, { color: colors.background }]}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
  },
  input: {
    minHeight: 44,
    fontSize: 18,
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  error: {
    fontSize: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  button: {
    minHeight: 44,
    minWidth: 44,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
