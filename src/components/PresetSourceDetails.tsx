// The source view for a built-in preset (feature 003b behavior 3, decision D4). It shows the
// serving, the caffeine amount, and each source's publisher, title, access date, and derivation,
// plus an "Open source" link. The link opens through React Native's Linking (in a new tab on the
// web, and in the system browser on native).
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { BuiltinPreset } from '@/domain/presets/types';
import { useTheme } from '@/theme/useTheme';

export interface PresetSourceDetailsProps {
  preset: BuiltinPreset;
}

export function PresetSourceDetails({ preset }: PresetSourceDetailsProps) {
  const { colors, spacing } = useTheme();
  const mg = new Intl.NumberFormat().format(Math.round(preset.caffeineMg));

  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: spacing(3),
          gap: spacing(3),
        },
      ]}>
      <Text style={[styles.text, { color: colors.text }]}>{`Serving: ${preset.servingLabel}`}</Text>
      <Text style={[styles.text, { color: colors.text }]}>{`Caffeine: ${mg} mg`}</Text>
      {preset.sources.map((source, index) => (
        <View key={`${source.url}-${index}`} style={[styles.source, { gap: spacing(2) }]}>
          <Text style={[styles.publisher, { color: colors.text }]}>{source.publisher}</Text>
          <Text style={[styles.text, { color: colors.text }]}>{source.title}</Text>
          <Text style={[styles.text, { color: colors.textMuted }]}>
            {`Accessed ${source.accessed}`}
          </Text>
          {source.derivation === undefined ? null : (
            <Text style={[styles.text, { color: colors.textMuted }]}>
              {`How it's worked out: ${source.derivation}`}
            </Text>
          )}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Open source: ${source.title}`}
            onPress={() => {
              void Linking.openURL(source.url);
            }}
            style={({ pressed }) => [
              styles.link,
              { opacity: pressed ? 0.8 : 1, paddingVertical: spacing(2) },
            ]}>
            <Text style={[styles.linkLabel, { color: colors.accent }]}>Open source</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: 8,
  },
  source: {
    paddingTop: 4,
  },
  text: {
    fontSize: 16,
  },
  publisher: {
    fontSize: 16,
    fontWeight: '700',
  },
  link: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  linkLabel: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
