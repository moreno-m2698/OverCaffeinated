// The form for adding and editing a user preset (feature 003b behavior 4). The add and edit
// screens share it (decision D3). It validates the name and serving label, takes the caffeine
// amount from CaffeineAmountInput, and shows the large-amount check before saving 1,000 mg or more
// (behavior 8, rule B5).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CaffeineAmountInput, type CaffeineAmount } from '@/components/CaffeineAmountInput';
import { LargeAmountCheck } from '@/components/LargeAmountCheck';
import type { NewUserPreset } from '@/data/types';
import { useVolumeUnit } from '@/data/useVolumeUnit';
import { needsLargeAmountCheck } from '@/domain/drinks/today';
import type { UserPreset } from '@/domain/presets/types';
import { totalMg } from '@/domain/units';
import { useTheme } from '@/theme/useTheme';

/** The longest name, in characters (feature 003 behavior 23). */
export const NAME_MAX_LENGTH = 60;
/** The longest serving label, in characters (feature 003 behavior 23). */
export const SERVING_MAX_LENGTH = 40;

export interface PresetFormProps {
  /** The preset being edited. Omitted when adding one. */
  initial?: UserPreset;
  /** Stores the preset. The screen navigates away when this resolves. */
  onSave(preset: NewUserPreset): Promise<void>;
  /** The save button's label, for example "Save". */
  saveLabel: string;
}

/** The amount an existing preset was saved with: volume mode if it has a concentration (B1). */
function amountFromPreset(preset: UserPreset | undefined): CaffeineAmount | null {
  if (preset === undefined) {
    return null;
  }
  if (preset.volumeMl !== null && preset.mgPer100ml !== null) {
    return { mode: 'volume', volumeMl: preset.volumeMl, mgPer100ml: preset.mgPer100ml };
  }
  return { mode: 'total', caffeineMg: preset.caffeineMg };
}

/** The total mg of an amount, for the large-amount check (rule B5). */
function totalOf(amount: CaffeineAmount): number {
  return amount.mode === 'total' ? amount.caffeineMg : totalMg(amount.volumeMl, amount.mgPer100ml);
}

/** The stored shape of a preset with trimmed text and a valid amount (003 rule P3). */
function buildPreset(name: string, servingLabel: string, amount: CaffeineAmount): NewUserPreset {
  const serving = servingLabel === '' ? null : servingLabel;
  if (amount.mode === 'total') {
    return { name, servingLabel: serving, caffeineMg: amount.caffeineMg };
  }
  return {
    name,
    servingLabel: serving,
    volumeMl: amount.volumeMl,
    mgPer100ml: amount.mgPer100ml,
  };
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

function servingError(trimmed: string): string | null {
  if (trimmed.length > SERVING_MAX_LENGTH) {
    return `The serving is ${trimmed.length} characters. Use ${SERVING_MAX_LENGTH} or fewer.`;
  }
  return null;
}

export function PresetForm({ initial, onSave, saveLabel }: PresetFormProps) {
  const { colors, spacing } = useTheme();
  const unit = useVolumeUnit();

  const [name, setName] = useState(initial?.name ?? '');
  const [serving, setServing] = useState(initial?.servingLabel ?? '');
  const [amount, setAmount] = useState<CaffeineAmount | null>(() => amountFromPreset(initial));
  const [nameTouched, setNameTouched] = useState(false);
  // True while the large-amount check replaces the Save button (behavior 8).
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const trimmedName = name.trim();
  const trimmedServing = serving.trim();
  const nameErr = nameError(trimmedName, nameTouched);
  const servingErr = servingError(trimmedServing);
  const nameOk = trimmedName.length > 0 && trimmedName.length <= NAME_MAX_LENGTH;
  const valid = nameOk && servingErr === null && amount !== null;

  /** Any edit cancels a pending large-amount check, because the amount may have changed. */
  function editing() {
    setChecking(false);
    setSaveFailed(false);
  }

  async function save(preset: NewUserPreset) {
    setSaving(true);
    setSaveFailed(false);
    try {
      await onSave(preset);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function onSavePress() {
    if (amount === null || !valid) {
      return;
    }
    if (needsLargeAmountCheck(totalOf(amount))) {
      setChecking(true);
      return;
    }
    void save(buildPreset(trimmedName, trimmedServing, amount));
  }

  const actionDisabled = !valid || saving;

  return (
    <View style={{ gap: spacing(4) }}>
      <View style={{ gap: spacing(2) }}>
        <Text style={[styles.label, { color: colors.text }]}>Name</Text>
        <TextInput
          accessibilityLabel="Name"
          accessibilityHint={nameErr ?? undefined}
          value={name}
          onChangeText={(text) => {
            editing();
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

      <View style={{ gap: spacing(2) }}>
        <Text style={[styles.label, { color: colors.text }]}>Serving (optional)</Text>
        <TextInput
          accessibilityLabel="Serving (optional)"
          accessibilityHint={servingErr ?? undefined}
          value={serving}
          onChangeText={(text) => {
            editing();
            setServing(text);
          }}
          style={[
            styles.input,
            { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        />
        {servingErr === null ? null : (
          <Text style={[styles.error, { color: colors.warning }]}>{servingErr}</Text>
        )}
      </View>

      <CaffeineAmountInput
        value={amount}
        unit={unit}
        onChange={(next) => {
          editing();
          setAmount(next);
        }}
      />

      {saveFailed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.warning }]}>
          {"Couldn't save this drink. Try again."}
        </Text>
      ) : null}

      {checking && amount !== null ? (
        <LargeAmountCheck
          caffeineMg={totalOf(amount)}
          confirmLabel="Yes, save it"
          onConfirm={() => void save(buildPreset(trimmedName, trimmedServing, amount))}
          onCancel={() => setChecking(false)}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saveLabel}
          accessibilityState={{ disabled: actionDisabled }}
          aria-disabled={actionDisabled}
          disabled={actionDisabled}
          onPress={onSavePress}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.accent,
              borderColor: colors.accent,
              paddingHorizontal: spacing(5),
              opacity: actionDisabled ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}>
          <Text style={[styles.buttonLabel, { color: colors.background }]}>{saveLabel}</Text>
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
