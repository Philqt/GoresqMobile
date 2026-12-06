import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import ResidentAlertBridge from '@/components/ResidentAlertBridge';
import OfflineSync from '@/components/OfflineSync';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ThemeProvider as CustomThemeProvider } from '@/providers/ThemeProvider';

function InitialLayout() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, isLoading, segments]);

  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <CustomThemeProvider>
          <AnimatedSplashOverlay />
          <ResidentAlertBridge />
          <OfflineSync />
          <InitialLayout />
        </CustomThemeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
