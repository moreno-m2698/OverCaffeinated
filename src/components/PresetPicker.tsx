// The preset list at the top of Add drink (feature 003c behavior 6; feature 003 behaviors 7 and 16,
// rule P4). It shows Recent (only when it has presets), Your drinks, and Built-in (without hidden
// presets). A search field filters every section by name, ignoring case. Choosing a preset calls
// onPick; "Custom drink" calls onCustom.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { useDataVersion, useDrinks, useHiddenPresets, useUserPresets } from '@/data/StorageProvider';
import { BUILTIN_PRESETS } from '@/domain/presets/builtin';
import { RECENT_FETCH_LIMIT, recentPresets, recentSince } from '@/domain/presets/recent';
import type { BuiltinPreset, Preset, UserPreset } from '@/domain/presets/types';
import { useTheme } from '@/theme/useTheme';


export interface PresetPickerProps {
  onPick(preset: Preset): void;
  onCustom(): void;
}

interface Loaded {
  recent: Preset[];
  user: UserPreset[];
  builtin: BuiltinPreset[];
}

/** The screen-reader sentence for a preset row, for example "Brewed coffee, 8 fl oz (237 mL), 95 milligrams". */
function presetSentence(preset: Preset): string {
  const parts = [preset.name];
  if (preset.servingLabel !== null) {
    parts.push(preset.servingLabel);
  }
  parts.push(`${Math.round(preset.caffeineMg)} milligrams`);
  return parts.join(', ');
}

export function PresetPicker({ onPick, onCustom }: PresetPickerProps) {
  const drinks = useDrinks();
  const userPresets = useUserPresets();
  const hiddenPresets = useHiddenPresets();
  const dataVersion = useDataVersion();
  const { colors, spacing } = useTheme();

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [query, setQuery] = useState('');

  // Re-reads the lists after every write (dataVersion changes, feature 003c C3).
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        // Rule P4: the window comes from the domain (rule L1). Fetching more than RECENT_LIMIT lets
        // recentPresets skip hidden or deleted presets and still show up to RECENT_LIMIT.
        const since = recentSince(Date.now());
        const [user, hidden, recentIds] = await Promise.all([
          userPresets.list(),
          hiddenPresets.list(),
          drinks.recentPresetIds(since, RECENT_FETCH_LIMIT),
        ]);
        if (!active) {
          return;
        }
        setLoaded({
          recent: recentPresets(recentIds, [...user, ...BUILTIN_PRESETS], hidden),
          user,
          builtin: BUILTIN_PRESETS.filter((preset) => !hidden.includes(preset.id)),
        });
        setLoadFailed(false);
      } catch {
        if (active) {
          setLoadFailed(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [drinks, userPresets, hiddenPresets, dataVersion]);

  if (loaded === null) {
    return loadFailed ? (
      <Text accessibilityLiveRegion="polite" style={[styles.warning, { color: colors.warning }]}>
        {"Couldn't load your drinks. Close and reopen this page to try again."}
      </Text>
    ) : null;
  }

  const search = query.trim().toLowerCase();
  const matches = (preset: Preset) => search === '' || preset.name.toLowerCase().includes(search);
  const recent = loaded.recent.filter(matches);
  const user = loaded.user.filter(matches);
  const builtin = loaded.builtin.filter(matches);
  const nothingMatches = recent.length + user.length + builtin.length === 0;

  return (
    <View style={{ gap: spacing(5) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Custom drink"
        onPress={onCustom}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.accent,
            borderColor: colors.accent,
            paddingHorizontal: spacing(5),
            opacity: pressed ? 0.8 : 1,
          },
        ]}>
        <Text style={[styles.buttonLabel, { color: colors.background }]}>Custom drink</Text>
      </Pressable>

      <View style={{ gap: spacing(2) }}>
        <Text style={[styles.label, { color: colors.text }]}>Search drinks</Text>
        <TextInput
          accessibilityLabel="Search drinks"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          style={[
            styles.input,
            { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        />
      </View>

      {nothingMatches ? (
        <Text accessibilityLiveRegion="polite" style={[styles.body, { color: colors.textMuted }]}>
          {`No drinks match "${query.trim()}". Try another search, or choose Custom drink.`}
        </Text>
      ) : null}

      {recent.length > 0 ? (
        <Section title="Recent" style={{ gap: spacing(3) }}>
          {recent.map((preset) => (
            <PresetRow key={`recent-${preset.id}`} preset={preset} onPick={onPick} />
          ))}
        </Section>
      ) : null}

      {user.length > 0 ? (
        <Section title="Your drinks" style={{ gap: spacing(3) }}>
          {user.map((preset) => (
            <PresetRow key={`user-${preset.id}`} preset={preset} onPick={onPick} />
          ))}
        </Section>
      ) : null}

      {builtin.length > 0 ? (
        <Section title="Built-in" style={{ gap: spacing(3) }}>
          {builtin.map((preset) => (
            <PresetRow key={`builtin-${preset.id}`} preset={preset} onPick={onPick} />
          ))}
        </Section>
      ) : null}
    </View>
  );
}

function Section({
  title,
  style,
  children,
}: {
  title: string;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={style}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function PresetRow({ preset, onPick }: { preset: Preset; onPick(preset: Preset): void }) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={presetSentence(preset)}
      onPress={() => onPick(preset)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: spacing(3),
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Text style={[styles.rowName, { color: colors.text }]}>{preset.name}</Text>
      {preset.servingLabel === null ? null : (
        <Text style={[styles.rowDetail, { color: colors.textMuted }]}>{preset.servingLabel}</Text>
      )}
      <Text style={[styles.rowDetail, { color: colors.textMuted }]}>
        {`${Math.round(preset.caffeineMg)} mg`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 18,
    fontWeight: '700',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
  },
  body: {
    fontSize: 16,
  },
  warning: {
    fontSize: 16,
  },
  input: {
    minHeight: 44,
    fontSize: 18,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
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
  row: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 8,
    gap: 2,
  },
  rowName: {
    fontSize: 17,
    fontWeight: '600',
  },
  rowDetail: {
    fontSize: 15,
  },
});
