// The top of the Today screen (feature 005 behaviors 1–4 and 7): the amount in the body now, the
// bedtime line or the "Set your bedtime" card, today's total against the guideline, and the chart.
// It only formats and draws what `summarize` returns. All the caffeine math lives in src/domain.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { CaffeineChart } from '@/components/CaffeineChart';
import { WarningIcon } from '@/components/WarningIcon';
import { EFFECT_ZONES } from '@/domain/caffeine/thresholds';
import { describeForScreenReader, roundMg, thresholdComparison } from '@/domain/dashboard';
import type { DashboardSummary as Summary } from '@/domain/dashboard.types';
import { formatClockTime, formatMoment } from '@/domain/time/clock';
import type { ClockTime, EpochMs, Settings, TimeRange } from '@/domain/types';
import { useTheme } from '@/theme/useTheme';

export interface DashboardSummaryProps {
  /** Everything the screen shows, from `summarize` at `now`. */
  summary: Summary;
  /** The user's settings: the bedtime, the threshold for the chart line, and the guideline text. */
  settings: Settings;
  /** The moment `summary` was computed for. The chart draws the solid-to-dashed boundary here. */
  now: EpochMs;
}

/** A whole number with a thousands separator, for example "1,205" (as the Today total shows it). */
function formatNumber(n: number): string {
  return new Intl.NumberFormat().format(n);
}

/** An amount in whole mg, for example "120 mg" (rule C5). */
function formatMg(mg: number): string {
  return `${formatNumber(roundMg(mg))} mg`;
}

export function DashboardSummary({ summary, settings, now }: DashboardSummaryProps) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const { sleep, today } = summary;

  // Behavior 1. Under 1 mg, the text says so instead of "About 0 mg".
  const nowText =
    summary.now.mg < 1 ? 'Less than 1 mg in your system' : `About ${formatMg(summary.now.mg)} in your system`;

  // Behavior 3. Going past the guideline keeps counting (no cap), and then uses the warning color
  // and icon. The user chose to keep the spec's wording, with no "above it" (2026-11-29).
  const limitText = formatNumber(roundMg(today.limitMg));
  const totalRounded = roundMg(today.totalMg);
  const totalText = `Today: ${formatNumber(totalRounded)} of ${limitText} mg daily guideline.`;

  return (
    <View style={[styles.block, { gap: spacing(3) }]}>
      <View style={{ gap: spacing(1) }}>
        <Text style={[styles.now, { color: colors.text }]}>{nowText}</Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>{summary.now.zone.label}</Text>
      </View>

      {sleep === null || settings.bedtime === null ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              padding: spacing(3),
              gap: spacing(2),
            },
          ]}>
          <Text style={[styles.body, { color: colors.text }]}>
            Set your bedtime to see how much caffeine will be left when you go to sleep.
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/settings')}
            style={styles.link}>
            <Text style={[styles.linkLabel, { color: colors.accent }]}>Set your bedtime</Text>
          </Pressable>
        </View>
      ) : (
        <BedtimeLine
          inWindow={sleep.inWindow}
          mg={sleep.mg}
          above={sleep.above}
          thresholdMg={sleep.thresholdMg}
          sleepWindow={sleep.window}
          bedtime={settings.bedtime}
          wakeAt={sleep.at}
        />
      )}

      <Alert text={totalText} warning={today.above} style={styles.body} />

      <View style={{ gap: spacing(2) }}>
        <CaffeineChart
          chart={summary.chart}
          now={now}
          sleepWindow={sleep?.window ?? null}
          thresholdMg={settings.sleepThresholdMg}
          zones={EFFECT_ZONES}
          formatTime={formatMoment}
          label={describeForScreenReader(summary, formatMoment)}
        />
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Zones are approximate. About the estimates"
          onPress={() => router.push('/about')}
          style={styles.link}>
          <Text style={[styles.linkLabel, { color: colors.accent }]}>
            Zones are approximate. About the estimates
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

interface BedtimeLineProps {
  inWindow: boolean;
  mg: number;
  above: boolean;
  thresholdMg: number;
  /** The sleep window for now (002 T5). An empty window (a 0-minute sleep) has start === end. */
  sleepWindow: TimeRange;
  bedtime: ClockTime;
  /** The wake time, shown when `inWindow`. */
  wakeAt: EpochMs;
}

/**
 * Behavior 2 (revised by 006 behavior 8). Inside the window, the peak until the wake time. Before it,
 * the peak while you sleep. A 0-minute sleep has an empty window, so it keeps the amount at bedtime.
 */
function BedtimeLine({ inWindow, mg, above, thresholdMg, sleepWindow, bedtime, wakeAt }: BedtimeLineProps) {
  const comparison = thresholdComparison(mg, thresholdMg);
  const threshold = `your ${formatNumber(roundMg(thresholdMg))} mg sleep threshold`;
  const text = bedtimeText({ inWindow, mg, comparison, threshold, sleepWindow, bedtime, wakeAt });

  return <Alert text={text} warning={above} style={styles.body} />;
}

interface BedtimeTextInput {
  inWindow: boolean;
  mg: number;
  comparison: ReturnType<typeof thresholdComparison>;
  threshold: string;
  sleepWindow: TimeRange;
  bedtime: ClockTime;
  wakeAt: EpochMs;
}

function bedtimeText({
  inWindow,
  mg,
  comparison,
  threshold,
  sleepWindow,
  bedtime,
  wakeAt,
}: BedtimeTextInput): string {
  if (inWindow) {
    const amount = mg < 1 ? 'less than 1 mg' : `up to ${formatMg(mg)}`;
    return `Until you wake (${formatMoment(wakeAt)}): ${amount}, ${comparison} ${threshold}.`;
  }
  if (sleepWindow.start === sleepWindow.end) {
    // A 0-minute sleep: the amount at bedtime.
    const amount = mg < 1 ? 'less than 1 mg' : `about ${formatMg(mg)}`;
    return `At bedtime (${formatClockTime(bedtime)}): ${amount}, ${comparison} ${threshold}.`;
  }
  const amount = mg < 1 ? 'less than 1 mg' : `up to ${formatMg(mg)}`;
  return `While you sleep (${formatMoment(sleepWindow.start)}–${formatMoment(sleepWindow.end)}): ${amount}, ${comparison} ${threshold}.`;
}

interface AlertProps {
  text: string;
  /** Warning states show the warning color, the icon, and the words (feature 005 rule VIII). */
  warning: boolean;
  style: TextStyle;
}

function Alert({ text, warning, style }: AlertProps) {
  const { colors, spacing } = useTheme();

  if (!warning) {
    return <Text style={[style, { color: colors.text }]}>{text}</Text>;
  }
  return (
    <View style={[styles.alertRow, { gap: spacing(2) }]}>
      <WarningIcon />
      <Text style={[style, styles.alertText, { color: colors.warning }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    alignItems: 'stretch',
  },
  now: {
    fontSize: 32,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  alertText: {
    flex: 1,
    fontWeight: '600',
  },
  card: {
    borderWidth: 1,
    borderRadius: 8,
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
