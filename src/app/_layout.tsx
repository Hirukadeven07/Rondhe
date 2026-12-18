import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="suggest" options={{ presentation: 'modal' }} />
        <Stack.Screen name="walk" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
