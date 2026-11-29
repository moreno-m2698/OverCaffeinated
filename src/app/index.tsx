// The Today screen (feature 003c behaviors 1, 3–6, and 11; feature 003 behaviors 1–6). It shows
// today's drinks newest first, with their total, and re-reads them when the data changes or the
// day changes (003c rule C3). Screens do no date arithmetic (003c rule C1).
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DrinkRow } from '@/components/DrinkRow';
import { StorageNotice } from '@/components/StorageNotice';
import { useUndo } from '@/components/UndoBar';
import { useToday } from '@/components/useToday';
import { useDataVersion, useDrinks } from '@/data/StorageProvider';
import type { DrinkEntry } from '@/data/types';
import { totalMgOf } from '@/domain/drinks/today';
import { useTheme } from '@/theme/useTheme';

/** The total in whole mg with a thousands separator, for example "1,205 mg" (003 rule S9 display). */
function formatMg(mg: number): string {
  return `${new Intl.NumberFormat().format(Math.round(mg))} mg`;
}

export default function Index() {
  const router = useRouter();
  const drinks = useDrinks();
  const dataVersion = useDataVersion();
  const range = useToday();
  const { show } = useUndo();
  const { colors, spacing } = useTheme();

  // null until the first read finishes.
  const [today, setToday] = useState<DrinkEntry[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState(false);

  const { start, end } = range;

  // Re-reads today's drinks when a write happens, or when the day changes (003c rule C3).
  useEffect(() => {
    let active = true;
    drinks.listInRange({ start, end }).then(
      (rows) => {
        if (active) {
          setToday([...rows].sort((a, b) => b.takenAt - a.takenAt));
          setLoadFailed(false);
        }
      },
      () => {
        if (active) {
          setLoadFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [drinks, dataVersion, start, end]);

  /** Runs a write. A failure shows a message and changes nothing else on the screen. */
  async function run(action: () => Promise<void>) {
    setProblem(false);
    try {
      await action();
    } catch {
      setProblem(true);
    }
  }

  /** Logs a copy now and offers Undo, which soft-deletes only the copy (003c behavior 3). */
  function logAgain(drink: DrinkEntry) {
    void run(async () => {
      const copy = await drinks.logAgain(drink.id, Date.now());
      show({
        text: `Logged ${drink.name} again`,
        onUndo: () => {
          void run(() => drinks.softDelete(copy.id));
        },
      });
    });
  }

  /** Soft-deletes right away and offers Undo, which restores it (003c behavior 4). */
  function remove(drink: DrinkEntry) {
    void run(async () => {
      await drinks.softDelete(drink.id);
      show({
        text: `Deleted ${drink.name}`,
        onUndo: () => {
          void run(() => drinks.restore(drink.id));
        },
      });
    });
  }

  function edit(drink: DrinkEntry) {
    router.push({ pathname: '/drink/[id]', params: { id: drink.id } });
  }

  const total = today === null ? null : formatMg(totalMgOf(today));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(4) }]}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
          Today
        </Text>
        {total === null ? null : (
          <Text style={[styles.total, { color: colors.text }]}>{`Today: ${total}`}</Text>
        )}
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Caffeine estimates only. Not medical advice.
        </Text>

        <View style={[styles.actions, { gap: spacing(3) }]}>
          <ActionButton
            label="Add drink"
            primary
            onPress={() => router.push('/add')}
          />
          <ActionButton label="My drinks" onPress={() => router.push('/my-drinks')} />
          <ActionButton label="Settings" onPress={() => router.push('/settings')} />
        </View>

        {problem ? (
          <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
            {"Couldn't save that change."}
          </Text>
        ) : null}

        <StorageNotice />

        {loadFailed ? (
          <Text style={[styles.warning, { color: colors.warning }]}>
            {"Couldn't load today's drinks."}
          </Text>
        ) : today === null ? null : today.length === 0 ? (
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Nothing logged today. Tap Add drink to log one.
          </Text>
        ) : (
          <View style={{ gap: spacing(3) }}>
            {today.map((drink) => (
              <DrinkRow
                key={drink.id}
                drink={drink}
                onLogAgain={() => logAgain(drink)}
                onEdit={() => edit(drink)}
                onDelete={() => remove(drink)}
              />
            ))}
          </View>
        )}

        <Pressable
          accessibilityRole="link"
          accessibilityLabel="About the estimates"
          onPress={() => router.push('/about')}
          style={styles.link}>
          <Text style={[styles.linkLabel, { color: colors.accent }]}>About the estimates</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ActionButtonProps {
  label: string;
  primary?: boolean;
  onPress(): void;
}

function ActionButton({ label, primary, onPress }: ActionButtonProps) {
  const { colors, spacing } = useTheme();
  const accent = primary === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: accent ? colors.accent : colors.surface,
          borderColor: accent ? colors.accent : colors.border,
          paddingHorizontal: spacing(3),
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={[styles.buttonLabel, { color: accent ? colors.background : colors.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
  },
  total: {
    fontSize: 22,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
  },
  warning: {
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
  link: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkLabel: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
