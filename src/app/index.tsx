import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/useTheme';

export default function Index() {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.content, { padding: spacing(5) }]}>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: colors.text, marginBottom: spacing(3) }]}>
          OverCaffeinated
        </Text>
        <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
          Caffeine estimates only. Not medical advice.
        </Text>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  disclaimer: {
    fontSize: 16,
    textAlign: 'center',
  },
});
