// A bounded number stepper with − and + buttons (feature 004 PD8, behavior 2, rule D3). The value
// and its unit are text in a polite live region, so screen readers announce each change. A button
// at its limit is disabled, and it's disabled twice: accessibilityState for native, and aria-disabled,
// which react-native-web reads (PD8). Every change stays on the grid from `min` in steps of `step`
// and inside [min, max], so `onChange` never gets a value outside either.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/useTheme';

export interface StepperProps {
  /** The name of the setting, for example "Sleep threshold". The buttons are named from it. */
  label: string;
  value: number;
  /** Shown after the value, for example "mg". */
  unit: string;
  min: number;
  max: number;
  /** The distance between allowed values, counted from `min`. */
  step: number;
  onChange(next: number): void;
}

/**
 * The nearest allowed value above (`direction` 1) or below (`direction` -1) `value`, or null when
 * there's none inside [min, max]. An off-grid value steps to the grid values on either side of it.
 */
function neighbour(
  value: number,
  direction: 1 | -1,
  { min, max, step }: Pick<StepperProps, 'min' | 'max' | 'step'>,
): number | null {
  const position = (value - min) / step;
  const index = direction === 1 ? Math.floor(position) + 1 : Math.ceil(position) - 1;
  const next = min + index * step;
  return next < min || next > max ? null : next;
}

interface StepButtonProps {
  label: string;
  symbol: string;
  disabled: boolean;
  onPress(): void;
  color: string;
  borderColor: string;
}

/** A − or + button of at least 44 by 44 points (PD8). */
function StepButton({ label, symbol, disabled, onPress, color, borderColor }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      // react-native-web ignores accessibilityState, so set aria-disabled too (PD8).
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

export function Stepper({ label, value, unit, min, max, step, onChange }: StepperProps) {
  const { colors, spacing } = useTheme();
  const down = neighbour(value, -1, { min, max, step });
  const up = neighbour(value, 1, { min, max, step });

  return (
    <View style={[styles.container, { gap: spacing(2) }]}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.row, { gap: spacing(3) }]}>
        <StepButton
          label={`Decrease ${label}`}
          symbol="−"
          disabled={down === null}
          onPress={() => {
            if (down !== null) {
              onChange(down);
            }
          }}
          color={colors.accent}
          borderColor={colors.border}
        />
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.value, { color: colors.text }]}>
          {`${value} ${unit}`}
        </Text>
        <StepButton
          label={`Increase ${label}`}
          symbol="+"
          disabled={up === null}
          onPress={() => {
            if (up !== null) {
              onChange(up);
            }
          }}
          color={colors.accent}
          borderColor={colors.border}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
  },
  label: {
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  value: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  stepButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  stepText: {
    fontSize: 22,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
