// Edits a user preset (feature 003b behavior 4, route /my-drinks/[id], decisions D3 and D8). Saving
// changes only the preset: drinks already logged from it keep their own values (feature 003 L3).
// Delete soft-deletes the preset and offers Undo (behavior 5). An unknown or deleted ID shows a
// message instead of the form.
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { PresetForm } from '@/components/PresetForm';
import { useUndo } from '@/components/UndoBar';
import { useUserPresets } from '@/data/StorageProvider';
import type { UserPreset } from '@/domain/presets/types';
import { useTheme } from '@/theme/useTheme';

type Lookup =
  | { phase: 'loading' }
  | { phase: 'failed' }
  | { phase: 'missing' }
  | { phase: 'found'; preset: UserPreset };

export default function EditPreset() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const userPresets = useUserPresets();
  const { show } = useUndo();
  const { colors, spacing } = useTheme();
  const [lookup, setLookup] = useState<Lookup>({ phase: 'loading' });
  const [deleteFailed, setDeleteFailed] = useState(false);

  // Looks the preset up once for this ID. Saving or deleting leaves the screen, so the lookup
  // doesn't need to repeat after each write.
  useEffect(() => {
    let active = true;
    userPresets.list().then(
      (all) => {
        if (!active) {
          return;
        }
        const preset = all.find((p) => p.id === id);
        setLookup(preset === undefined ? { phase: 'missing' } : { phase: 'found', preset });
      },
      () => {
        if (active) {
          setLookup({ phase: 'failed' });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [userPresets, id]);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/my-drinks');
    }
  }

  const screenStyle = [styles.screen, { backgroundColor: colors.background }];

  if (lookup.phase === 'loading') {
    return <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5) }} />;
  }

  if (lookup.phase === 'failed') {
    return (
      <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5), gap: spacing(4) }}>
        <Text style={[styles.message, { color: colors.warning }]}>
          {"Couldn't load this drink. Try again from My drinks."}
        </Text>
      </ScrollView>
    );
  }

  if (lookup.phase === 'missing') {
    return (
      <ScrollView style={screenStyle} contentContainerStyle={{ padding: spacing(5), gap: spacing(4) }}>
        <Text style={[styles.message, { color: colors.text }]}>This drink no longer exists.</Text>
        <Link href="/my-drinks" accessibilityRole="link" style={[styles.link, { color: colors.accent }]}>
          Back to My drinks
        </Link>
      </ScrollView>
    );
  }

  const { preset } = lookup;

  async function remove() {
    setDeleteFailed(false);
    try {
      await userPresets.softDelete(preset.id);
    } catch {
      setDeleteFailed(true);
      return;
    }
    show({
      text: `Deleted ${preset.name}`,
      onUndo: () => {
        void userPresets.restore(preset.id).catch(() => undefined);
      },
    });
    goBack();
  }

  return (
    <ScrollView
      style={screenStyle}
      contentContainerStyle={{ padding: spacing(5), gap: spacing(5) }}
      keyboardShouldPersistTaps="handled">
      <PresetForm
        initial={preset}
        saveLabel="Save"
        onSave={async (updated) => {
          await userPresets.update(preset.id, updated);
          goBack();
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${preset.name}`}
        onPress={() => {
          void remove();
        }}
        style={({ pressed }) => [
          styles.deleteButton,
          { borderColor: colors.warning, opacity: pressed ? 0.8 : 1 },
        ]}>
        <Text style={[styles.deleteLabel, { color: colors.warning }]}>Delete</Text>
      </Pressable>
      {deleteFailed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.warning }]}>
          {"Couldn't delete this drink. Try again."}
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    fontSize: 18,
  },
  link: {
    fontSize: 18,
    fontWeight: '600',
    textDecorationLine: 'underline',
    minHeight: 44,
  },
  deleteButton: {
    minHeight: 44,
    minWidth: 44,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  deleteLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
