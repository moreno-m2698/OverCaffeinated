// The inline intake warnings on the add and edit screens (feature 006 behaviors 1–6, 9, and 10, PD2
// and PD4). `useIntakeWarnings` loads the drinks once per range and works the warnings out on each
// render, so an amount keystroke doesn't read the database. `IntakeWarnings` only renders the words
// and announces them politely, once, after typing stops. The wording comes from the domain (W1–W3).
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WarningIcon } from '@/components/WarningIcon';
import { useNow } from '@/components/useNow';
import { useDataVersion, useDrinks, useSettings } from '@/data/StorageProvider';
import { paramsFor } from '@/domain/caffeine/profiles';
import { formatMoment } from '@/domain/time/clock';
import type { EpochMs } from '@/domain/types';
import { warningQueryRange, warningsFor, warningText } from '@/domain/warnings';
import type { IntakeWarning, WarningDrink } from '@/domain/warnings.types';
import { announce } from '@/platform/announce';
import { useTheme } from '@/theme/useTheme';

/** How long the screen waits after the last change before it announces, in ms (behavior 9). */
export const ANNOUNCE_DELAY_MS = 1000;

/** The drink being added or edited, with its valid amount and time. */
export interface IntakeCandidate {
  caffeineMg: number;
  takenAt: EpochMs;
}

/** The drinks read for one range. The range is kept with them, so stale rows are never used. */
interface LoadedRows {
  start: number;
  end: number;
  rows: WarningDrink[];
}

/**
 * The warnings the candidate would cause, or [] when there's no candidate or the drinks aren't
 * loaded yet. With no candidate, the range uses `now`, so the hook order stays the same.
 */
export function useIntakeWarnings(candidate: IntakeCandidate | null, replacingId?: string): IntakeWarning[] {
  const now = useNow();
  const drinks = useDrinks();
  const dataVersion = useDataVersion();
  const { settings } = useSettings();

  const takenAt = candidate === null ? now : candidate.takenAt;
  const { start, end } = warningQueryRange(now, settings, takenAt);

  // One read per range. Typing an amount doesn't change the range, so it doesn't read again (PD2).
  const [loaded, setLoaded] = useState<LoadedRows | null>(null);
  useEffect(() => {
    let active = true;
    drinks.listInRange({ start, end }).then(
      (rows) => {
        if (active) {
          setLoaded({ start, end, rows });
        }
      },
      () => {
        if (active) {
          setLoaded(null);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [drinks, dataVersion, start, end]);

  if (candidate === null || loaded === null || loaded.start !== start || loaded.end !== end) {
    return [];
  }
  // The model parameters for these checks come from the user's sensitivity profile (rule W6, feature
  // 007 PD4), so a change in Settings updates the warnings on the next render.
  const params = paramsFor(settings.profile);
  return warningsFor({ now, settings, drinks: loaded.rows, candidate, replacingId, params });
}

export interface IntakeWarningsProps {
  warnings: IntakeWarning[];
}

/** The warnings above the action button, with a hidden polite live region for screen readers. */
export function IntakeWarnings({ warnings }: IntakeWarningsProps) {
  const { colors, spacing } = useTheme();
  const router = useRouter();

  const texts = warnings.map((warning) => warningText(warning, formatMoment));
  // The words, joined into one message for the live region and for announcements.
  const spoken = texts.map((text) => `${text.heading} ${text.body}`).join(' ');

  // The live region's text follows `spoken` after a pause, so typing announces once (behavior 9).
  const [liveText, setLiveText] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setLiveText(spoken), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [spoken]);

  // On native this announces the text. On the web the live region speaks, so announce does nothing.
  useEffect(() => {
    if (liveText !== '') {
      announce(liveText);
    }
  }, [liveText]);

  return (
    <>
      {warnings.length === 0 ? null : (
        <View style={{ gap: spacing(3) }}>
          {texts.map((text, index) => (
            <View key={`${warnings[index].kind}-${index}`} style={[styles.row, { gap: spacing(3) }]}>
              <WarningIcon />
              <View accessible style={[styles.message, { gap: spacing(1) }]}>
                <Text style={[styles.heading, { color: colors.text }]}>{text.heading}</Text>
                <Text style={[styles.body, { color: colors.warning }]}>{text.body}</Text>
              </View>
            </View>
          ))}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="About the estimates"
            onPress={() => router.push('/about')}
            style={styles.link}>
            <Text style={[styles.linkLabel, { color: colors.accent }]}>About the estimates</Text>
          </Pressable>
        </View>
      )}
      <View
        testID="intake-warnings-live-region"
        accessibilityLiveRegion="polite"
        aria-live="polite"
        style={styles.hidden}>
        <Text>{liveText}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  message: {
    flex: 1,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
  },
  link: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  linkLabel: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  // Visually hidden but still read by screen readers. Not display: none and not opacity 0, which
  // would hide it from them.
  hidden: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    overflow: 'hidden',
  },
});
