// A labeled radio group (feature 004 PD9, behavior 3). It follows CaffeineAmountInput's
// pattern: a radiogroup, a radio per option, and explicit aria-checked, because react-native-web
// ignores accessibilityState (PD9). Each option shows a text mark as well as its fill, so the
// checked state isn't conveyed by color alone. 007 reuses this component for the sensitivity profile.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { selectOnSpace } from '@/components/radioSpaceKey';
import { useTheme } from '@/theme/useTheme';

export interface ChoiceOption<T> {
  value: T;
  /** The option's name, which screen readers announce. */
  label: string;
  /** An optional sentence about the option, given to screen readers as its hint. */
  description?: string;
}

export interface ChoiceGroupProps<T extends string | null> {
  /** The group's name, shown above the options and announced as the group's label. */
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T;
  /** Called only when the user picks an option that isn't already checked. */
  onChange(next: T): void;
}

export function ChoiceGroup<T extends string | null>({
  label,
  options,
  value,
  onChange,
}: ChoiceGroupProps<T>) {
  const { colors, spacing } = useTheme();

  return (
    <View style={[styles.container, { gap: spacing(2) }]}>
      <Text style={[styles.groupLabel, { color: colors.text }]}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: spacing(2) }}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value ?? 'device'}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityHint={option.description}
              accessibilityState={{ checked }}
              // react-native-web doesn't map accessibilityState to ARIA, so set aria-checked too.
              aria-checked={checked}
              onPress={() => {
                if (!checked) {
                  onChange(option.value);
                }
              }}
              onKeyDown={selectOnSpace(() => {
                if (!checked) {
                  onChange(option.value);
                }
              })}
              style={[
                styles.option,
                {
                  backgroundColor: checked ? colors.accent : colors.surface,
                  borderColor: colors.border,
                  paddingHorizontal: spacing(3),
                },
              ]}>
              <Text
                aria-hidden
                importantForAccessibility="no"
                style={[styles.mark, { color: checked ? colors.background : colors.textMuted }]}>
                {checked ? '●' : '○'}
              </Text>
              <Text style={[styles.optionLabel, { color: checked ? colors.background : colors.text }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
  },
  groupLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderRadius: 8,
  },
  mark: {
    fontSize: 16,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
