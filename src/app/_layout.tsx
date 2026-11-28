import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';

import { useTheme } from '@/theme/useTheme';

export default function RootLayout() {
  const { colors } = useTheme();

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text },
        }}>
        {/* The page shows its own heading, so the index route hides the header. */}
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
