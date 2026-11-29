// The caffeine-amount input shared by custom drinks, editing, and My drinks (feature 003
// behaviors 18–21, 003b behavior 7). It enters an amount as total mg, or as volume × concentration.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { selectOnSpace } from '@/components/radioSpaceKey';
import { formatDecimal, parseDecimal } from '@/domain/numbers';
import {
  concentrationFromPer100ml,
  concentrationToPer100ml,
  fromMl,
  toMl,
  totalMg,
  type VolumeUnit,
} from '@/domain/units';
import { type DecimalSeparator, useDecimalSeparator } from '@/platform/locale';
import { useTheme } from '@/theme/useTheme';

/** An amount as entered. Volume is always stored in mL and concentration per 100 mL (003 rule P3). */
export type CaffeineAmount =
  | { mode: 'total'; caffeineMg: number }
  | { mode: 'volume'; volumeMl: number; mgPer100ml: number };

export interface CaffeineAmountInputProps {
  value: CaffeineAmount | null;
  /** Called with null while the input is invalid. */
  onChange(value: CaffeineAmount | null): void;
  unit: VolumeUnit;
}

type Mode = CaffeineAmount['mode'];
type FieldName = 'total' | 'volume' | 'concentration';

/** The text in each field, as typed. Only the fields of the current mode are used. */
interface Draft {
  mode: Mode;
  total: string;
  volume: string;
  concentration: string;
}

type Touched = Record<FieldName, boolean>;

/**
 * The exact stored value of each field the user hasn't edited since it was loaded, in canonical
 * units (mg, mL, mg per 100 mL). Those fields report these values, not their display text, so
 * saving without edits never rounds a stored value (003b rule B1). null means the field's value
 * comes from its text.
 */
interface Pinned {
  total: number | null;
  volume: number | null;
  concentration: number | null;
}

const NOTHING_PINNED: Pinned = { total: null, volume: null, concentration: null };

type ParsedField =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'nonpositive' }
  | { kind: 'ok'; value: number };

const NOT_TOUCHED: Touched = { total: false, volume: false, concentration: false };
const EMPTY_MESSAGE = 'Enter an amount above 0';
const NONPOSITIVE_MESSAGE = 'Enter an amount above 0';

function invalidMessage(separator: DecimalSeparator): string {
  return `Enter a number like 95 or ${formatDecimal(1.5, separator, 1)}`;
}

/** Parses one field. A leading minus is reported as "above 0", not as an invalid number. */
function parseField(text: string, separator: DecimalSeparator): ParsedField {
  const trimmed = text.trim();
  if (trimmed === '') {
    return { kind: 'empty' };
  }
  const negative = trimmed.startsWith('-');
  const value = parseDecimal(negative ? trimmed.slice(1).trimStart() : trimmed, separator);
  if (value === null) {
    return { kind: 'invalid' };
  }
  if (negative || value <= 0) {
    return { kind: 'nonpositive' };
  }
  return { kind: 'ok', value };
}

/** The error to show for a field, or null. An empty field shows nothing until it was touched. */
function errorFor(
  parsed: ParsedField,
  touched: boolean,
  separator: DecimalSeparator,
): string | null {
  switch (parsed.kind) {
    case 'ok':
      return null;
    case 'empty':
      return touched ? EMPTY_MESSAGE : null;
    case 'invalid':
      return invalidMessage(separator);
    case 'nonpositive':
      return NONPOSITIVE_MESSAGE;
  }
}

/**
 * Rounds half up to `digits` decimal places before formatting. formatDecimal alone uses toFixed,
 * which rounds 94.85 down to 94.8 because the double is slightly under 94.85.
 */
function displayText(value: number, separator: DecimalSeparator, digits: number): string {
  // formatDecimal rounds half away from zero (src/domain/numbers.ts).
  return formatDecimal(value, separator, digits);
}

/** The amount the draft describes, or null while any field needed for it is invalid. */
function amountFrom(
  draft: Draft,
  pinned: Pinned,
  unit: VolumeUnit,
  separator: DecimalSeparator,
): CaffeineAmount | null {
  if (draft.mode === 'total') {
    if (pinned.total !== null) {
      return { mode: 'total', caffeineMg: pinned.total };
    }
    const total = parseField(draft.total, separator);
    return total.kind === 'ok' ? { mode: 'total', caffeineMg: total.value } : null;
  }
  const volume = pinned.volume !== null ? null : parseField(draft.volume, separator);
  const concentration =
    pinned.concentration !== null ? null : parseField(draft.concentration, separator);
  const volumeMl = pinned.volume ?? (volume?.kind === 'ok' ? toMl(volume.value, unit) : null);
  const mgPer100ml =
    pinned.concentration ??
    (concentration?.kind === 'ok' ? concentrationToPer100ml(concentration.value, unit) : null);
  if (volumeMl === null || mgPer100ml === null) {
    return null;
  }
  return { mode: 'volume', volumeMl, mgPer100ml };
}

/** The exact values of a stored amount, for the fields the draft shows as text. */
function pinnedFrom(value: CaffeineAmount | null): Pinned {
  if (value === null) {
    return NOTHING_PINNED;
  }
  if (value.mode === 'total') {
    return { ...NOTHING_PINNED, total: value.caffeineMg };
  }
  return { ...NOTHING_PINNED, volume: value.volumeMl, concentration: value.mgPer100ml };
}

/** The draft that shows `value` in `unit`. Numbers are shown with one decimal place (behavior 7). */
function draftFrom(
  value: CaffeineAmount | null,
  unit: VolumeUnit,
  separator: DecimalSeparator,
  fallbackMode: Mode,
): Draft {
  if (value === null) {
    return { mode: fallbackMode, total: '', volume: '', concentration: '' };
  }
  if (value.mode === 'total') {
    return {
      mode: 'total',
      total: displayText(value.caffeineMg, separator, 1),
      volume: '',
      concentration: '',
    };
  }
  return {
    mode: 'volume',
    total: '',
    volume: displayText(fromMl(value.volumeMl, unit), separator, 1),
    concentration: displayText(
      concentrationFromPer100ml(value.mgPer100ml, unit),
      separator,
      1,
    ),
  };
}

function sameAmount(a: CaffeineAmount | null, b: CaffeineAmount | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  if (a.mode === 'total') {
    return b.mode === 'total' && a.caffeineMg === b.caffeineMg;
  }
  return b.mode === 'volume' && a.volumeMl === b.volumeMl && a.mgPer100ml === b.mgPer100ml;
}

export function CaffeineAmountInput({ value, onChange, unit }: CaffeineAmountInputProps) {
  const { colors, spacing } = useTheme();
  const separator = useDecimalSeparator();

  const [draft, setDraft] = useState<Draft>(() => draftFrom(value, unit, separator, 'total'));
  const [pinned, setPinned] = useState<Pinned>(() => pinnedFrom(value));
  const [touched, setTouched] = useState<Touched>(NOT_TOUCHED);
  // `prop` is the value the parent last gave us. `emitted` is the amount we last reported. A
  // parent's value that matches what we reported is our own echo, so the draft isn't rebuilt from
  // it. That keeps text such as "1." while it's being typed.
  const [sync, setSync] = useState({ prop: value, unit, emitted: value });

  if (!sameAmount(value, sync.prop) || unit !== sync.unit) {
    const fromOutside = !sameAmount(value, sync.emitted) || unit !== sync.unit;
    setSync({ prop: value, unit, emitted: sync.emitted });
    if (fromOutside) {
      setDraft(draftFrom(value, unit, separator, draft.mode));
      setPinned(pinnedFrom(value));
    }
  }

  /**
   * Stores the next draft and reports its amount to the parent. Called only from user edits, so
   * showing a value from outside never reports it back.
   */
  function commit(next: Draft, nextTouched: Touched, nextPinned: Pinned) {
    const amount = amountFrom(next, nextPinned, unit, separator);
    setDraft(next);
    setTouched(nextTouched);
    setPinned(nextPinned);
    setSync((current) => ({ ...current, emitted: amount }));
    onChange(amount);
  }

  /** An edited field no longer has its stored value, so its text decides (rule B1). */
  function changeField(field: FieldName, text: string) {
    commit(
      { ...draft, [field]: text },
      { ...touched, [field]: true },
      { ...pinned, [field]: null },
    );
  }

  function selectMode(mode: Mode) {
    if (mode === draft.mode) {
      return;
    }
    if (mode === 'total') {
      // Keep the computed total, if the volume fields give one (behavior 7). The exact values
      // are used, so the total isn't taken from rounded text.
      const volumeAmount = amountFrom(draft, pinned, unit, separator);
      const computed =
        volumeAmount !== null && volumeAmount.mode === 'volume'
          ? totalMg(volumeAmount.volumeMl, volumeAmount.mgPer100ml)
          : null;
      commit(
        {
          mode: 'total',
          total: computed === null ? '' : displayText(computed, separator, 1),
          volume: '',
          concentration: '',
        },
        NOT_TOUCHED,
        NOTHING_PINNED,
      );
      return;
    }
    // Going to volume clears the volume fields (behavior 7).
    commit(
      { mode: 'volume', total: draft.total, volume: '', concentration: '' },
      NOT_TOUCHED,
      NOTHING_PINNED,
    );
  }

  function blurField(field: FieldName) {
    if (!touched[field]) {
      setTouched({ ...touched, [field]: true });
    }
  }

  const amount = amountFrom(draft, pinned, unit, separator);
  const volumeLabel = unit === 'floz' ? 'Volume (fl oz)' : 'Volume (mL)';
  const concentrationLabel = unit === 'floz' ? 'Caffeine per fl oz' : 'Caffeine per 100 mL';

  const totalError =
    draft.mode === 'total'
      ? errorFor(parseField(draft.total, separator), touched.total, separator)
      : null;
  const volumeError =
    draft.mode === 'volume'
      ? errorFor(parseField(draft.volume, separator), touched.volume, separator)
      : null;
  const concentrationError =
    draft.mode === 'volume'
      ? errorFor(parseField(draft.concentration, separator), touched.concentration, separator)
      : null;

  const liveTotal =
    amount !== null && amount.mode === 'volume'
      ? `= ${new Intl.NumberFormat().format(Math.round(totalMg(amount.volumeMl, amount.mgPer100ml)))} mg`
      : null;

  const modes: { mode: Mode; label: string }[] = [
    { mode: 'total', label: 'Total' },
    { mode: 'volume', label: 'Volume × concentration' },
  ];

  return (
    <View style={{ gap: spacing(3) }}>
      <Text style={[styles.groupLabel, { color: colors.text }]}>How to enter caffeine</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="How to enter caffeine"
        style={[styles.modeRow, { gap: spacing(2) }]}>
        {modes.map(({ mode, label }) => {
          const checked = draft.mode === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked }}
              // react-native-web doesn't map accessibilityState to ARIA, so set aria-checked too.
              aria-checked={checked}
              onPress={() => selectMode(mode)}
              onKeyDown={selectOnSpace(() => selectMode(mode))}
              style={[
                styles.modeButton,
                {
                  backgroundColor: checked ? colors.accent : colors.surface,
                  borderColor: colors.border,
                  paddingHorizontal: spacing(3),
                },
              ]}>
              <Text
                style={[
                  styles.modeLabel,
                  { color: checked ? colors.background : colors.text },
                ]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {draft.mode === 'total' ? (
        <AmountField
          label="Caffeine (mg)"
          text={draft.total}
          error={totalError}
          onChangeText={(text) => changeField('total', text)}
          onBlur={() => blurField('total')}
        />
      ) : (
        <View style={{ gap: spacing(3) }}>
          <AmountField
            label={volumeLabel}
            text={draft.volume}
            error={volumeError}
            onChangeText={(text) => changeField('volume', text)}
            onBlur={() => blurField('volume')}
          />
          <AmountField
            label={concentrationLabel}
            text={draft.concentration}
            error={concentrationError}
            onChangeText={(text) => changeField('concentration', text)}
            onBlur={() => blurField('concentration')}
          />
          {liveTotal === null ? null : (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.liveTotal, { color: colors.text }]}>
              {liveTotal}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

interface AmountFieldProps {
  label: string;
  text: string;
  error: string | null;
  onChangeText(text: string): void;
  onBlur(): void;
}

/** A labeled decimal field. Its error is shown in words under it and linked as the field's hint. */
function AmountField({ label, text, error, onChangeText, onBlur }: AmountFieldProps) {
  const { colors, spacing } = useTheme();

  return (
    <View style={{ gap: spacing(2) }}>
      <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? undefined}
        inputMode="decimal"
        keyboardType="decimal-pad"
        value={text}
        onChangeText={onChangeText}
        onBlur={onBlur}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            padding: spacing(3),
          },
        ]}
      />
      {error === null ? null : (
        <Text style={[styles.error, { color: colors.warning }]}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  groupLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  modeRow: {
    flexDirection: 'row',
  },
  modeButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
  },
  modeLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 16,
  },
  input: {
    minHeight: 44,
    fontSize: 18,
    borderWidth: 1,
    borderRadius: 8,
  },
  error: {
    fontSize: 14,
  },
  liveTotal: {
    fontSize: 18,
    fontWeight: '600',
  },
});
