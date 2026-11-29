import { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { initDatabase } from '@/db/client';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initDatabase();
    setReady(true);
    SplashScreen.hideAsync();
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="vehicle/new" options={{ title: 'New Vehicle', presentation: 'modal' }} />
        <Stack.Screen name="vehicle/[id]/index" options={{ title: 'Vehicle' }} />
        <Stack.Screen name="vehicle/[id]/edit" options={{ title: 'Edit Vehicle', presentation: 'modal' }} />
        <Stack.Screen name="job/new" options={{ title: 'New Job', presentation: 'modal' }} />
        <Stack.Screen name="job/[id]/edit" options={{ title: 'Edit Job', presentation: 'modal' }} />
        <Stack.Screen name="client/new" options={{ title: 'New Client', presentation: 'modal' }} />
        <Stack.Screen name="client/[id]/index" options={{ title: 'Client' }} />
        <Stack.Screen name="client/[id]/edit" options={{ title: 'Edit Client', presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}
