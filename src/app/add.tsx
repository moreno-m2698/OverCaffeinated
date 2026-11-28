// Add drink (`/add`; feature 003 behaviors 6–12, feature 003c behavior 6). It shows the preset picker
// first. Choosing a preset or "Custom drink" opens the drink form. Saving logs the drink, and also
// saves a My drinks preset when "Save to My drinks" was on (feature behavior 10). Then the screen
// goes back to Today.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { type CaffeineAmount } from '@/components/CaffeineAmountInput';
import { DrinkForm, type DrinkFormInitial } from '@/components/DrinkForm';
import { PresetPicker } from '@/components/PresetPicker';
import { useDrinks, useUserPresets } from '@/data/StorageProvider';
import type { NewDrink, NewUserPreset } from '@/data/types';
import type { Preset, UserPreset } from '@/domain/presets/types';
import { useTheme } from '@/theme/useTheme';

/** The form on screen: its starting values, and whether it offers "Save to My drinks". */
interface FormState {
  initial: DrinkFormInitial;
  showSaveToMyDrinks: boolean;
}

/** A user preset's amount: volume mode when it was saved as volume × concentration (feature 003 B1). */
function amountOfUserPreset(preset: UserPreset): CaffeineAmount {
  if (preset.volumeMl !== null && preset.mgPer100ml !== null) {
    return { mode: 'volume', volumeMl: preset.volumeMl, mgPer100ml: preset.mgPer100ml };
  }
  return { mode: 'total', caffeineMg: preset.caffeineMg };
}

/** The form's starting values for a chosen preset (feature 003c behavior 6). The amount can change, but the preset isn't touched. */
function formFor(preset: Preset): FormState {
  return {
    initial: {
      name: preset.name,
      servingLabel: preset.servingLabel,
      presetId: preset.id,
      amount:
        preset.kind === 'builtin'
          ? { mode: 'total', caffeineMg: preset.caffeineMg }
          : amountOfUserPreset(preset),
      takenAt: Date.now(),
    },
    showSaveToMyDrinks: false,
  };
}

/** The My drinks preset for a custom drink that was saved with "Save to My drinks" (feature behavior 10). */
function userPresetFrom(drink: NewDrink): NewUserPreset {
  const servingLabel = drink.servingLabel ?? null;
  if ('volumeMl' in drink) {
    return {
      name: drink.name,
      servingLabel,
      volumeMl: drink.volumeMl,
      mgPer100ml: drink.mgPer100ml,
    };
  }
  return { name: drink.name, servingLabel, caffeineMg: drink.caffeineMg };
}

export default function AddDrink() {
  const router = useRouter();
  const drinks = useDrinks();
  const userPresets = useUserPresets();
  const { colors, spacing } = useTheme();
  const [form, setForm] = useState<FormState | null>(null);

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  async function save(drink: NewDrink, saveToMyDrinks: boolean) {
    await drinks.add(drink);
    if (saveToMyDrinks) {
      await userPresets.add(userPresetFrom(drink));
    }
    goBack();
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ padding: spacing(5), gap: spacing(4) }}
      keyboardShouldPersistTaps="handled">
      {form === null ? (
        <PresetPicker
          onPick={(preset) => setForm(formFor(preset))}
          onCustom={() =>
            setForm({
              initial: {
                name: '',
                servingLabel: null,
                presetId: null,
                amount: null,
                takenAt: Date.now(),
              },
              showSaveToMyDrinks: true,
            })
          }
        />
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to drinks"
            onPress={() => setForm(null)}
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.8 : 1 }]}>
            <Text style={[styles.backLabel, { color: colors.accent }]}>Back to drinks</Text>
          </Pressable>
          <DrinkForm
            mode="add"
            initial={form.initial}
            showSaveToMyDrinks={form.showSaveToMyDrinks}
            onSubmit={save}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  backButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  backLabel: {
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
