import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { StorageErrorScreen } from '@/components/StorageErrorScreen';
import { UndoProvider } from '@/components/UndoBar';
import { StorageProvider } from '@/data/StorageProvider';
import { useTheme } from '@/theme/useTheme';

export default function RootLayout() {
  const { scheme, colors } = useTheme();

  // Give the navigation container our colors too. Without this it keeps React
  // Navigation's default light background behind every screen, which shows
  // during transitions in dark mode.
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };

  // The database opens before any screen renders (003a D1). The provider shows the loading
  // view, or the storage error screen, until storage is ready.
  return (
    <StorageProvider
      renderLoading={() => <StorageLoadingView />}
      renderError={(props) => <StorageErrorScreen {...props} />}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="auto" />
        <UndoProvider>
          <Stack
            screenOptions={{
              contentStyle: { backgroundColor: colors.background },
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: { color: colors.text },
            }}>
            {/* The page shows its own heading, so the index route hides the header. */}
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="my-drinks/index" options={{ title: 'My drinks' }} />
            <Stack.Screen name="my-drinks/new" options={{ title: 'Add to My drinks' }} />
            <Stack.Screen name="my-drinks/[id]" options={{ title: 'Edit drink' }} />
            <Stack.Screen name="add" options={{ title: 'Add drink' }} />
            <Stack.Screen name="drink/[id]" options={{ title: 'Edit drink' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="about" options={{ title: 'About the estimates' }} />
          </Stack>
        </UndoProvider>
      </ThemeProvider>
    </StorageProvider>
  );
}

/** Shown while the database opens and migrates (003a behavior 1). */
function StorageLoadingView() {
  const { colors } = useTheme();

  return (
    <View style={[styles.loading, { backgroundColor: colors.background }]}>
      <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
