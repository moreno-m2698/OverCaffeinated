import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { StorageErrorKind } from '@/data/types';
import { useTheme } from '@/theme/useTheme';

// Plain-language explanations (003a behavior 2). The text is fixed, so each kind's wording
// can be reviewed in one place.
const EXPLANATIONS: Record<StorageErrorKind, string> = {
  'newer-database':
    'This data was saved by a newer version of OverCaffeinated. Reload or update the app.',
  'storage-unavailable':
    "OverCaffeinated couldn't open its storage. It may already be open in another tab, or this may be a private window, where browsers block storage. Close other OverCaffeinated tabs or use a normal window, then try again.",
  unknown: "OverCaffeinated couldn't open its storage. Your data hasn't been changed.",
};

export interface StorageErrorScreenProps {
  kind: StorageErrorKind;
  /** The technical error text, shown in a smaller style for support and bug reports. */
  errorText: string;
  /** Repeats the database open. */
  onRetry(): void;
}

/** Shown instead of the app when storage can't be opened or migrated (003a behavior 2). */
export function StorageErrorScreen({ kind, errorText, onRetry }: StorageErrorScreenProps) {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.content, { padding: spacing(5) }]}>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.text, marginBottom: spacing(3) }]}>
          Storage problem
        </Text>
        <Text style={[styles.explanation, { color: colors.text, marginBottom: spacing(4) }]}>
          {EXPLANATIONS[kind]}
        </Text>
        <Text
          selectable
          style={[styles.technical, { color: colors.textMuted, marginBottom: spacing(5) }]}>
          {errorText}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.button,
            {
              backgroundColor: colors.accent,
              borderColor: colors.text,
              opacity: pressed ? 0.8 : 1,
              paddingHorizontal: spacing(5),
            },
          ]}>
          <Text style={[styles.buttonLabel, { color: colors.background }]}>Try again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
  },
  explanation: {
    fontSize: 18,
  },
  technical: {
    fontSize: 14,
    fontFamily: 'monospace',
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
