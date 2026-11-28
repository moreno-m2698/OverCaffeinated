// One drink on the Today list (feature 003c behavior 2, feature 003 behavior 1). The text is one
// screen-reader sentence, and the three buttons each name the drink (feature 003c PD6).
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DrinkEntry } from '@/data/types';
import { useTheme } from '@/theme/useTheme';

export interface DrinkRowProps {
  drink: DrinkEntry;
  onLogAgain(): void;
  onEdit(): void;
  onDelete(): void;
}

/** A drink's time in the device's 12- or 24-hour format (feature 003c behavior 2). */
function formatTime(takenAt: number): string {
  return new Date(takenAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function DrinkRow({ drink, onLogAgain, onEdit, onDelete }: DrinkRowProps) {
  const { colors, spacing } = useTheme();
  const time = formatTime(drink.takenAt);
  const mg = Math.round(drink.caffeineMg);
  const serving = drink.servingLabel === null || drink.servingLabel === '' ? null : drink.servingLabel;
  const sentence = [drink.name, serving, `${mg} milligrams`, time]
    .filter((part): part is string => part !== null)
    .join(', ');

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: spacing(3),
          gap: spacing(2),
        },
      ]}>
      <View accessible accessibilityLabel={sentence} style={styles.text}>
        <Text style={[styles.time, { color: colors.textMuted }]}>{time}</Text>
        <Text style={[styles.name, { color: colors.text }]}>{drink.name}</Text>
        {serving === null ? null : (
          <Text style={[styles.body, { color: colors.textMuted }]}>{serving}</Text>
        )}
        <Text style={[styles.body, { color: colors.text }]}>{`${mg} mg`}</Text>
      </View>
      <View style={[styles.actions, { gap: spacing(2) }]}>
        <RowButton
          label="Log again"
          accessibilityLabel={`Log ${drink.name} again`}
          onPress={onLogAgain}
        />
        <RowButton label="Edit" accessibilityLabel={`Edit ${drink.name}`} onPress={onEdit} />
        <RowButton label="Delete" accessibilityLabel={`Delete ${drink.name}`} onPress={onDelete} />
      </View>
    </View>
  );
}

interface RowButtonProps {
  label: string;
  accessibilityLabel: string;
  onPress(): void;
}

function RowButton({ label, accessibilityLabel, onPress }: RowButtonProps) {
  const { colors, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          paddingHorizontal: spacing(3),
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={[styles.buttonLabel, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderRadius: 8,
  },
  text: {
    gap: 2,
  },
  time: {
    fontSize: 14,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  button: {
    minHeight: 44,
    minWidth: 44,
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
