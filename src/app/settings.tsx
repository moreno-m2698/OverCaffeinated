// The Settings screen (feature 004 behaviors 1–5, rules G3, G5, and G6). The Sleep section saves
// when the user confirms (SleepSchedule). Every other change saves right away and shows the stored
// value: the control moves only after the save succeeds (G5). A failed save shows the G6 message
// next to its control, and the control stays at the stored value.
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChoiceGroup, type ChoiceOption } from '@/components/ChoiceGroup';
import { SAVE_FAILED_MESSAGE, SleepSchedule } from '@/components/SleepSchedule';
import { Stepper } from '@/components/Stepper';
import { useSettings } from '@/data/StorageProvider';
import { PROFILES } from '@/domain/caffeine/profiles';
import { DEFAULT_SETTINGS, SETTING_LIMITS } from '@/domain/settings';
import type { InstantSettingKey, ProfileId, Settings as SettingsValues } from '@/domain/types';
import { useTheme } from '@/theme/useTheme';

type LimitKey = 'sleepThresholdMg' | 'dailyLimitMg';

// PD2: each label's half-life comes from PROFILES, so the numbers are never typed twice (rule M6).
const PROFILE_OPTIONS: readonly ChoiceOption<ProfileId>[] = [
  { value: 'faster', label: `Faster (about ${PROFILES.faster.halfLifeHours}-hour half-life)` },
  { value: 'average', label: `Average (about ${PROFILES.average.halfLifeHours} hours)` },
  { value: 'slower', label: `Slower (about ${PROFILES.slower.halfLifeHours} hours)` },
];

interface LimitSettingProps {
  label: string;
  description: string;
  /** The text before the "About the estimates" link. It ends with a space, and the link ends the sentence. */
  sourceBefore: string;
  settingKey: LimitKey;
  value: number;
  failed: boolean;
  onChange(next: number): void;
  onReset(): void;
  /** A note shown under the limit, if any. */
  note?: string;
}

/**
 * One limit: a stepper, a reset action, and where the default comes from. The reset action is
 * disabled when the value already is the default (G3), so it's never a no-op press.
 */
function LimitSetting({
  label,
  description,
  sourceBefore,
  settingKey,
  value,
  failed,
  onChange,
  onReset,
  note,
}: LimitSettingProps) {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const limits = SETTING_LIMITS[settingKey];
  const isDefault = value === DEFAULT_SETTINGS[settingKey];

  return (
    <View style={[styles.block, { gap: spacing(3) }]}>
      <Text style={[styles.body, { color: colors.textMuted }]}>{description}</Text>
      <Stepper
        label={label}
        value={value}
        unit="mg"
        min={limits.min}
        max={limits.max}
        step={limits.step}
        onChange={onChange}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Reset ${label} to default`}
        accessibilityState={{ disabled: isDefault }}
        aria-disabled={isDefault}
        disabled={isDefault}
        onPress={onReset}
        style={({ pressed }) => [
          styles.resetButton,
          { borderColor: colors.border },
          isDefault && styles.disabled,
          pressed && !isDefault && styles.pressed,
        ]}>
        <Text style={[styles.resetLabel, { color: colors.text }]}>Reset to default</Text>
      </Pressable>
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
          {SAVE_FAILED_MESSAGE}
        </Text>
      ) : null}
      <Text style={[styles.body, { color: colors.textMuted }]}>
        {sourceBefore}
        <Text
          accessibilityRole="link"
          onPress={() => router.push('/about')}
          style={[styles.link, { color: colors.accent }]}>
          About the estimates
        </Text>
        .
      </Text>
      {note === undefined ? null : <Text style={[styles.body, { color: colors.text }]}>{note}</Text>}
    </View>
  );
}

/** A section heading and its content. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.section, { gap: spacing(3) }]}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function Settings() {
  const router = useRouter();
  const { settings, set } = useSettings();
  const { colors, spacing } = useTheme();

  // Which controls failed their last save (G6). A new attempt clears its own flag first.
  const [failed, setFailed] = useState<Partial<Record<InstantSettingKey, boolean>>>({});

  /** Saves one instant setting. The control shows the stored value until the save succeeds (G5). */
  async function save<K extends InstantSettingKey>(key: K, value: SettingsValues[K]) {
    setFailed((prev) => ({ ...prev, [key]: false }));
    try {
      await set(key, value);
    } catch {
      setFailed((prev) => ({ ...prev, [key]: true }));
    }
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { padding: spacing(5), gap: spacing(6) }]}>
      <Section title="Sleep">
        <SleepSchedule />
      </Section>

      <Section title="Limits">
        <LimitSetting
          label="Sleep threshold"
          description="Estimated caffeine still in your body at bedtime."
          sourceBefore="The default comes from a 2023 study of coffee before bed, explained in "
          settingKey="sleepThresholdMg"
          value={settings.sleepThresholdMg}
          failed={failed.sleepThresholdMg === true}
          onChange={(next) => void save('sleepThresholdMg', next)}
          onReset={() => void save('sleepThresholdMg', DEFAULT_SETTINGS.sleepThresholdMg)}
        />
        <LimitSetting
          label="Daily guideline"
          description="Total caffeine consumed in a day."
          sourceBefore="The default comes from the U.S. Food and Drug Administration's guidance for most adults, explained in "
          settingKey="dailyLimitMg"
          value={settings.dailyLimitMg}
          failed={failed.dailyLimitMg === true}
          onChange={(next) => void save('dailyLimitMg', next)}
          onReset={() => void save('dailyLimitMg', DEFAULT_SETTINGS.dailyLimitMg)}
          note="People who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider about caffeine."
        />
      </Section>

      <Section title="How fast you clear caffeine">
        <ChoiceGroup<ProfileId>
          label="Clearance speed"
          options={PROFILE_OPTIONS}
          value={settings.profile}
          onChange={(next) => void save('profile', next)}
        />
        {failed.profile === true ? (
          <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
            {SAVE_FAILED_MESSAGE}
          </Text>
        ) : null}
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Smoking tends to speed clearance, and some medications (including oral contraceptives)
          and pregnancy slow it.
        </Text>
        <Text style={[styles.body, { color: colors.text }]}>
          People who are pregnant, trying to conceive, or breastfeeding should talk to their health
          care provider about caffeine.
        </Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          Changing this updates every estimate, including earlier ones, as if this had always been
          your setting.
        </Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          See{' '}
          <Text
            accessibilityRole="link"
            onPress={() => router.push('/about')}
            style={[styles.link, { color: colors.accent }]}>
            About the estimates
          </Text>
          .
        </Text>
      </Section>

      <Section title="Units">
        <ChoiceGroup<SettingsValues['volumeUnit']>
          label="Volume unit"
          options={[
            { value: null, label: 'Match my device' },
            { value: 'ml', label: 'Milliliters (mL)' },
            { value: 'floz', label: 'Fluid ounces (fl oz)' },
          ]}
          value={settings.volumeUnit}
          onChange={(next) => void save('volumeUnit', next)}
        />
        {failed.volumeUnit === true ? (
          <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
            {SAVE_FAILED_MESSAGE}
          </Text>
        ) : null}
      </Section>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="About the estimates"
        onPress={() => router.push('/about')}
        style={styles.bottomLink}>
        <Text style={[styles.link, { color: colors.accent }]}>About the estimates</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  section: {
    alignSelf: 'stretch',
  },
  block: {
    alignSelf: 'stretch',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
  },
  body: {
    fontSize: 16,
  },
  warning: {
    fontSize: 16,
  },
  link: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  resetButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  resetLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  bottomLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
