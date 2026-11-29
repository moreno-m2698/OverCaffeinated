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
import type { ClockTime, EpochMs, Settings } from '@/domain/types';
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

  // Behavior 3. Going past the guideline keeps counting (no cap). The words say "above it" as well
  // as the warning color and icon. When the rounded total equals the limit, "just above" follows
  // the unrounded comparison, as rule C5 does for the threshold.
  const limitText = formatNumber(roundMg(today.limitMg));
  const totalRounded = roundMg(today.totalMg);
  const totalSuffix = !today.above
    ? ''
    : totalRounded === roundMg(today.limitMg)
      ? ', just above it'
      : ', above it';
  const totalText = `Today: ${formatNumber(totalRounded)} of ${limitText} mg daily guideline${totalSuffix}.`;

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
  bedtime: ClockTime;
  /** The bedtime's moment, or the wake time when `inWindow`. */
  wakeAt: EpochMs;
}

/** Behavior 2: the amount at bedtime, or the peak until the wake time when inside the window. */
function BedtimeLine({ inWindow, mg, above, thresholdMg, bedtime, wakeAt }: BedtimeLineProps) {
  const comparison = thresholdComparison(mg, thresholdMg);
  const threshold = `your ${formatNumber(roundMg(thresholdMg))} mg sleep threshold`;
  const amount = mg < 1 ? 'less than 1 mg' : `${inWindow ? 'up to' : 'about'} ${formatMg(mg)}`;
  const text = inWindow
    ? `Until you wake (${formatMoment(wakeAt)}): ${amount}, ${comparison} ${threshold}.`
    : `At bedtime (${formatClockTime(bedtime)}): ${amount}, ${comparison} ${threshold}.`;

  return <Alert text={text} warning={above} style={styles.body} />;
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
