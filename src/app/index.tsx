// The Today screen (feature 003c behaviors 1, 3–6, and 11; feature 003 behaviors 1–6; feature 005
// behaviors 1–3, 5, and 7; feature 006 behavior 7). The dashboard at the top shows the amount in the
// body now, the bedtime line, today's total, and the chart. Below it are today's drinks, newest
// first. The screen reads the drinks once for the whole chart range (feature 005 PD6), and the
// numbers update every minute from those rows, without another read. Screens do no date arithmetic
// (003c rule C1), so the calendar day comes from `dayContaining`.
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DashboardSummary } from '@/components/DashboardSummary';
import { DrinkRow } from '@/components/DrinkRow';
import { StorageNotice } from '@/components/StorageNotice';
import { useUndo } from '@/components/UndoBar';
import { useNow } from '@/components/useNow';
import { useDataVersion, useDrinks, useSettings } from '@/data/StorageProvider';
import type { DrinkEntry } from '@/data/types';
import { paramsFor } from '@/domain/caffeine/profiles';
import { dashboardQueryRange, summarize } from '@/domain/dashboard';
import { formatMoment } from '@/domain/time/clock';
import { dayContaining } from '@/domain/time/day';
import { warningsFor, warningSummary } from '@/domain/warnings';
import { useTheme } from '@/theme/useTheme';

export default function Index() {
  const router = useRouter();
  const drinks = useDrinks();
  const dataVersion = useDataVersion();
  const { settings } = useSettings();
  const now = useNow();
  const { show } = useUndo();
  const { colors, spacing } = useTheme();
  // The model parameters for every estimate on this screen, from the user's sensitivity profile
  // (feature 007 PD4). A change in Settings updates them on the next render.
  const params = paramsFor(settings.profile);

  // The rows to read (PD6). The range moves only at a sleep-window or day boundary.
  const { start: queryStart, end: queryEnd } = dashboardQueryRange(now, settings);
  const day = dayContaining(now);

  // null until the first read finishes. Rows are oldest first, as the repository returns them.
  const [rows, setRows] = useState<DrinkEntry[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [problem, setProblem] = useState(false);

  // Re-reads the rows when a write happens, when the settings move the chart range, or when the
  // day changes. It doesn't run on the minute tick (PD6).
  useEffect(() => {
    let active = true;
    drinks.listInRange({ start: queryStart, end: queryEnd }).then(
      (result) => {
        if (active) {
          setRows(result);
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
  }, [drinks, dataVersion, queryStart, queryEnd]);

  /** Runs a write. A failure shows a message and changes nothing else on the screen. */
  async function run(action: () => Promise<void>) {
    setProblem(false);
    try {
      await action();
    } catch {
      setProblem(true);
    }
  }

  /**
   * Logs a copy now and offers Undo, which soft-deletes only the copy (003c behavior 3). When the
   * copy crosses a limit, the Undo message adds the warning (006 behavior 7, PD5). The check uses the
   * logged rows, and with no rows loaded yet there's no warning line.
   */
  function logAgain(drink: DrinkEntry) {
    void run(async () => {
      const at = Date.now();
      const warnings =
        rows === null
          ? []
          : warningsFor({
              now: at,
              settings,
              drinks: rows,
              candidate: { caffeineMg: drink.caffeineMg, takenAt: at },
              params,
            });
      const copy = await drinks.logAgain(drink.id, at);
      show({
        text: `Logged ${drink.name} again`,
        detail: warningSummary(warnings, formatMoment) ?? undefined,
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

  // The day's list, newest first, filtered from the same rows the dashboard uses.
  const today =
    rows === null
      ? null
      : rows
          .filter((drink) => drink.takenAt >= day.start && drink.takenAt < day.end)
          .sort((a, b) => b.takenAt - a.takenAt);
  const summary = rows === null ? null : summarize(rows, now, settings, params);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(4) }]}>
        <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
          Today
        </Text>
        {summary === null ? null : (
          <DashboardSummary summary={summary} settings={settings} now={now} />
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
