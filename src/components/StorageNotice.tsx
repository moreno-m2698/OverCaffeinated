// The storage notice on Today (feature 003 behavior 29, feature 003c behavior 10). It shows only
// when the browser hasn't granted permanent storage and a drink has been logged. It's a labeled
// region, not an alert dialog, and it never blocks logging.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePersistentStorage } from '@/data/StorageProvider';
import { useTheme } from '@/theme/useTheme';

export function StorageNotice() {
  const { status, request, dismissed, dismiss, hasDrinks } = usePersistentStorage();
  const { colors, spacing } = useTheme();

  if (!(status === 'denied' && hasDrinks && !dismissed)) {
    return null;
  }

  return (
    <View
      role="region"
      aria-label="Storage notice"
      accessibilityLabel="Storage notice"
      style={[
        styles.notice,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftColor: colors.warning,
          padding: spacing(3),
          gap: spacing(3),
        },
      ]}>
      <Text style={[styles.text, { color: colors.text }]}>
        {"Your browser hasn't agreed to keep OverCaffeinated's data permanently, so it could clear your data if your device runs low on space."}
      </Text>
      <View style={[styles.actions, { gap: spacing(3) }]}>
        <NoticeButton label="Ask again" onPress={() => void request()} />
        <NoticeButton label="Dismiss" onPress={dismiss} />
      </View>
    </View>
  );
}

interface NoticeButtonProps {
  label: string;
  onPress(): void;
}

function NoticeButton({ label, onPress }: NoticeButtonProps) {
  const { colors, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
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
  notice: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 8,
  },
  text: {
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
