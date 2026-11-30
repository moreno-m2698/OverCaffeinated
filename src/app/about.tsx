// The About the estimates page (feature 004, behaviors 8 and 9, decisions D3, D5, and D9, and PD4
// and PD12). It explains the model in plain language and lists the sources. Every number on the
// page comes from the 002 constants, the model, or the sources list, so the page can't drift from
// the code (Principle IV).
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { amountAt, timeToPeakHours } from '@/domain/caffeine/model';
import { paramsFor, PROFILES, DEFAULT_PROFILE } from '@/domain/caffeine/profiles';
import {
  DEFAULT_DAILY_LIMIT_MG,
  DEFAULT_SLEEP_THRESHOLD_MG,
  EFFECT_ZONES,
} from '@/domain/caffeine/thresholds';
import { ABOUT_SOURCES, SOURCES, type AboutSource } from '@/domain/sources';
import { DEFAULT_SETTINGS, SETTING_LIMITS } from '@/domain/settings';
import { useTheme } from '@/theme/useTheme';

// Cited inputs for the sleep threshold (Gardiner et al. 2023, research.md §4, decision D5). Gardiner
// et al. found that coffee (107 mg of caffeine) should be taken at least 8.8 hours before bed.
const GARDINER_COFFEE_MG = 107;
const GARDINER_HOURS_BEFORE_BED = 8.8;

// Cited daily caffeine limits for pregnancy, shown attributed (research.md §6).
const HEALTH_CANADA_PREGNANCY_MG = 300;
const EFSA_PREGNANCY_MG = 200;

// Unit and rounding constants for the computed values.
const MS_PER_HOUR = 60 * 60 * 1000;
const MINUTES_PER_HOUR = 60;
// PD4: the time to peak is shown rounded to the nearest 5 minutes.
const PEAK_ROUND_MINUTES = 5;

const averageParams = paramsFor(DEFAULT_PROFILE);

// PD4: about 45 minutes for the average profile.
const TIME_TO_PEAK_MINUTES =
  Math.round((timeToPeakHours(averageParams) * MINUTES_PER_HOUR) / PEAK_ROUND_MINUTES) *
  PEAK_ROUND_MINUTES;

// D5 and Z2: the amount left at bedtime after the cited coffee dose, rounded to a whole mg.
const MG_LEFT_AT_BEDTIME = Math.round(
  amountAt(
    [{ mg: GARDINER_COFFEE_MG, takenAt: 0 }],
    GARDINER_HOURS_BEFORE_BED * MS_PER_HOUR,
    averageParams,
  ),
);

const SLEEP_HOURS_DEFAULT = DEFAULT_SETTINGS.sleepMinutes / MINUTES_PER_HOUR;

const numberFormat = new Intl.NumberFormat('en-US');

/** A whole-number milligram amount, for example "1,000 mg". */
function formatMg(mg: number): string {
  return `${numberFormat.format(Math.round(mg))} mg`;
}

/** The label and range of one effect zone, for example "Low (0 to 40 mg)". */
function zoneLine(zone: (typeof EFFECT_ZONES)[number]): string {
  const range =
    zone.maxMg === null
      ? `${formatMg(zone.minMg)} or more`
      : `${numberFormat.format(zone.minMg)} to ${formatMg(zone.maxMg)}`;
  return `${zone.label} (${range})`;
}

export default function About() {
  const { colors, spacing } = useTheme();

  const sectionStyle = { gap: spacing(2) };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(5) }]}>
      <View style={sectionStyle}>
        <Heading>These are estimates</Heading>
        <Body>
          OverCaffeinated shows estimates. They aren&apos;t medical advice. They can&apos;t tell you
          how caffeine affects your body, so talk to a health care provider about your own health.
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>How the model works</Heading>
        <Body>
          {`When you log a drink, the app estimates how much caffeine enters your body. Caffeine is almost completely absorbed after you drink it (${SOURCES.blanchardSawers1983.citation}). The app uses a one-compartment model, the kind found to fit caffeine best (${SOURCES.seng2009.citation}). In this model, for the average profile, the amount in your body peaks about ${TIME_TO_PEAK_MINUTES} minutes after a drink.`}
        </Body>
        <Body>
          {`After the peak, the amount in your body halves every half-life. The app adds up the amounts from every drink you've logged to estimate the total.`}
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>What the model leaves out</Heading>
        <Body>
          The estimates don&apos;t account for food, medications, health conditions, differences
          between drinks, or very large doses.
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>The half-life</Heading>
        <Body>
          The estimates use the half-life for the profile you chose in Settings. The half-life is
          the time it takes for the amount in your body to fall by half. The profiles are:
        </Body>
        <Body>
          {`Faster: about ${PROFILES.faster.halfLifeHours} hours, the mean for smokers (${SOURCES.parsonsNeims1978.citation}).`}
        </Body>
        <Body>
          {`Average (the default): about ${PROFILES.average.halfLifeHours} hours, within the ranges reported by ${SOURCES.lin2022.citation}; ${SOURCES.southward2018.citation}; and ${SOURCES.thorn2012.citation}.`}
        </Body>
        <Body>
          {`Slower: about ${PROFILES.slower.halfLifeHours} hours, the mean for people taking oral contraceptives (${SOURCES.abernethyTodd1985.citation}).`}
        </Body>
        <Body>
          {`Real half-lives vary from person to person. Smoking tends to speed clearance (${SOURCES.parsonsNeims1978.citation}). Some medications slow it, including oral contraceptives (${SOURCES.abernethyTodd1985.citation}) and fluvoxamine (${SOURCES.culmMerdek2005.citation}). Pregnancy slows it too (${SOURCES.james2020.citation}).`}
        </Body>
        <Body>
          Your own amount can be higher or lower than the estimate, whichever profile you choose.
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>The sleep threshold</Heading>
        <Body>
          The sleep threshold is the amount the app compares with the estimated caffeine left in
          your body at bedtime.
        </Body>
        <Body>
          {`The default of ${formatMg(DEFAULT_SLEEP_THRESHOLD_MG)} comes from ${SOURCES.gardiner2023.citation}. Their meta-analysis found that a coffee with ${formatMg(GARDINER_COFFEE_MG)} of caffeine should be taken at least ${GARDINER_HOURS_BEFORE_BED} hours before bed. Under this model, for the average profile, that leaves about ${formatMg(MG_LEFT_AT_BEDTIME)} at bedtime, which is rounded down to ${formatMg(DEFAULT_SLEEP_THRESHOLD_MG)}.`}
        </Body>
        <Body>This is an estimate, not a clinical limit.</Body>
      </View>

      <View style={sectionStyle}>
        <Heading>The daily guideline</Heading>
        <Body>
          {`The app's default daily guideline is ${formatMg(DEFAULT_DAILY_LIMIT_MG)}. For most healthy adults, the ${SOURCES.fdaSpillingTheBeans.citation} has cited ${formatMg(DEFAULT_DAILY_LIMIT_MG)} a day. Health Canada gives the same figure (${SOURCES.healthCanada2017.citation}).`}
        </Body>
        <Body>
          {`Limits for pregnancy differ by health body. Health Canada advises ${formatMg(HEALTH_CANADA_PREGNANCY_MG)} a day (${SOURCES.healthCanada2017.citation}). The ${SOURCES.efsaCaffeine.citation} advises ${formatMg(EFSA_PREGNANCY_MG)} a day.`}
        </Body>
        <Body>
          If you are pregnant, trying to conceive, or breastfeeding, talk to your health care
          provider about caffeine.
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>The effect zones</Heading>
        <Body>
          {`The effect zones are an approximation. Their boundaries are doses that studies have used, applied to the amount in your body. ${SOURCES.mclellan2016.citation}, reported that doses in the lower and middle zones improve alertness, vigilance, and attention. The highest zone starts at the daily guideline, and ${SOURCES.nasem2014.citation}, calls very high daily intakes excessive.`}
        </Body>
        {EFFECT_ZONES.map((zone) => (
          <Body key={zone.id}>{zoneLine(zone)}</Body>
        ))}
      </View>

      <View style={sectionStyle}>
        <Heading>Settings ranges and defaults</Heading>
        <Body>
          {`You can set the sleep threshold from ${formatMg(SETTING_LIMITS.sleepThresholdMg.min)} to ${formatMg(SETTING_LIMITS.sleepThresholdMg.max)}, and the daily guideline from ${formatMg(SETTING_LIMITS.dailyLimitMg.min)} to ${formatMg(SETTING_LIMITS.dailyLimitMg.max)}.`}
        </Body>
        <Body>
          {`The ranges, and the default sleep length of ${SLEEP_HOURS_DEFAULT} hours, are design choices. They aren't health recommendations.`}
        </Body>
      </View>

      <View style={sectionStyle}>
        <Heading>Sources</Heading>
        <Body>Each link opens the source in your browser.</Body>
        {ABOUT_SOURCES.map((source) => (
          <SourceItem key={source.id} source={source} />
        ))}
      </View>
    </ScrollView>
  );
}

function Heading({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>
      {children}
    </Text>
  );
}

function Body({ children }: { children: string }) {
  const { colors } = useTheme();
  return <Text style={[styles.body, { color: colors.text }]}>{children}</Text>;
}

function SourceItem({ source }: { source: AboutSource }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing(1) }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${source.citation}: ${source.title}`}
        onPress={() => {
          void Linking.openURL(source.url);
        }}
        style={({ pressed }) => [styles.link, { opacity: pressed ? 0.8 : 1 }]}>
        <Text style={[styles.linkLabel, { color: colors.accent }]}>
          {`${source.citation}: ${source.title}`}
        </Text>
      </Pressable>
      <Text style={[styles.meta, { color: colors.textMuted }]}>{source.publication}</Text>
      {source.doi === undefined ? null : (
        <Text style={[styles.meta, { color: colors.textMuted }]}>{`DOI: ${source.doi}`}</Text>
      )}
      <Text style={[styles.meta, { color: colors.textMuted }]}>
        {`Accessed ${source.accessed}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
  },
  meta: {
    fontSize: 14,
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
