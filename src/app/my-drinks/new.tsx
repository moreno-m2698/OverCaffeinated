// Adds a user preset (feature 003b behavior 4, route /my-drinks/new, decision D3). Saving returns
// to the screen the user came from, or to My drinks when there's no history (for example, on a
// page opened directly).
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { PresetForm } from '@/components/PresetForm';
import { useUserPresets } from '@/data/StorageProvider';
import { useTheme } from '@/theme/useTheme';

export default function NewPreset() {
  const router = useRouter();
  const userPresets = useUserPresets();
  const { colors, spacing } = useTheme();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ padding: spacing(5) }}
      keyboardShouldPersistTaps="handled">
      <PresetForm
        saveLabel="Save"
        onSave={async (preset) => {
          await userPresets.add(preset);
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/my-drinks');
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
