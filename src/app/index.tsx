import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type StorageValue, useOptionalStorage } from '@/data/StorageProvider';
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
        {__DEV__ ? <DevTestDrink /> : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * Development-only test button (003a PD6, D2). It writes one sample drink so the browser
 * checks can see storage work. 003c removes it. It renders nothing when no storage provider
 * is ready, so this screen still renders on its own.
 */
function DevTestDrink() {
  const storage = useOptionalStorage();
  if (!storage) {
    return null;
  }
  return <DevTestDrinkControls storage={storage} />;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function DevTestDrinkControls({ storage }: { storage: StorageValue }) {
  const { colors, spacing } = useTheme();
  const { drinks, dataVersion } = storage;
  const [countToday, setCountToday] = useState<number | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Re-count the last 24 hours whenever a write happens (dataVersion changes).
  useEffect(() => {
    let active = true;
    const now = Date.now();
    drinks.listInRange({ start: now - DAY_MS, end: now + 1 }).then(
      (rows) => {
        if (active) {
          setCountToday(rows.length);
        }
      },
      () => {
        if (active) {
          setCountToday(null);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [drinks, dataVersion]);

  function addTestDrink() {
    setErrorText(null);
    drinks
      .add({ name: 'Test drink', caffeineMg: 95, takenAt: Date.now() })
      .catch((error: unknown) => {
        setErrorText(String((error as { message?: unknown } | null)?.message ?? error));
      });
  }

  return (
    <View style={[styles.dev, { marginTop: spacing(5) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add test drink (dev only)"
        onPress={addTestDrink}
        style={({ pressed }) => [
          styles.devButton,
          {
            borderColor: colors.text,
            backgroundColor: colors.accent,
            opacity: pressed ? 0.8 : 1,
            paddingHorizontal: spacing(4),
          },
        ]}>
        <Text style={[styles.devButtonLabel, { color: colors.background }]}>
          Add test drink (dev only)
        </Text>
      </Pressable>
      <Text style={[styles.devText, { color: colors.textMuted, marginTop: spacing(3) }]}>
        {countToday === null ? 'Drinks in the last 24 hours: unavailable' : `Drinks in the last 24 hours: ${countToday}`}
      </Text>
      {errorText ? (
        <Text selectable style={[styles.devText, { color: colors.textMuted }]}>
          {errorText}
        </Text>
      ) : null}
    </View>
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
  dev: {
    alignItems: 'center',
  },
  devButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
  },
  devButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  devText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
