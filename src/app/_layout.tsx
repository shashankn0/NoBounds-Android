import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { Palettes, type PaletteId } from '@/constants/palettes';
import { SessionProvider, useSession } from '@/contexts/session-context';
import { PaletteProvider, usePalette } from '@/contexts/palette-context';
import { markAppOpened } from '@/lib/pets';
import { registerForPush, watchNotificationTaps, watchPushTokenRefresh } from '@/lib/push';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isLoading, session, appSettings } = useSession();
  const { isDark, colors, setPaletteId, setAppearanceMode } = usePalette();
  const hasHydratedPalette = useRef(false);

  // hydrate saved theme once per session so local changes aren't overwritten
  useEffect(() => {
    if (!appSettings || hasHydratedPalette.current) return;
    hasHydratedPalette.current = true;
    if (appSettings.palette_id in Palettes) {
      setPaletteId(appSettings.palette_id as PaletteId);
    }
    setAppearanceMode(appSettings.appearance_mode);
  }, [appSettings, setPaletteId, setAppearanceMode]);

  useEffect(() => {
    if (!session) {
      hasHydratedPalette.current = false;
    }
  }, [session]);

  const navTheme = useMemo<Theme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.background,
        text: colors.textPrimary,
        border: colors.border,
      },
    };
  }, [isDark, colors]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId || isLoading) return;
    registerForPush(userId);
    const stopRefresh = watchPushTokenRefresh(userId);
    const stopTaps = watchNotificationTaps();
    return () => {
      stopRefresh();
      stopTaps();
    };
  }, [userId, isLoading]);

  // refresh last_opened_at every 15 min; partner's pet naps after 2h stale
  useEffect(() => {
    if (!userId || isLoading) return;
    markAppOpened(userId);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') markAppOpened(userId);
    });
    const heartbeat = setInterval(() => {
      if (AppState.currentState === 'active') markAppOpened(userId);
    }, 15 * 60 * 1000);
    return () => {
      sub.remove();
      clearInterval(heartbeat);
    };
  }, [userId, isLoading]);

  if (isLoading) {
    return null;
  }

  return (
    <ThemeProvider value={navTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="pairing" options={{ presentation: 'modal', headerShown: false }} />
          <Stack.Screen name="profile" options={{ headerShown: true, title: 'Profile' }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="settings/index" options={{ headerShown: true, title: 'Settings' }} />
          <Stack.Screen name="settings/appearance" options={{ headerShown: true, title: 'Appearance' }} />
          <Stack.Screen name="account" options={{ headerShown: true, title: 'Account' }} />
          <Stack.Screen name="about" options={{ headerShown: true, title: 'From the creators' }} />
          <Stack.Screen name="feedback-support" options={{ headerShown: true, title: 'Feedback & support' }} />
          <Stack.Screen name="request-data" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pet" options={{ headerShown: false }} />
          <Stack.Screen name="habit-detail" options={{ headerShown: false }} />
          <Stack.Screen name="send-prompt" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="date-ideas"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              sheetInitialDetentIndex: 0,
              sheetExpandsWhenScrolledToEdge: true,
            }}
          />
          <Stack.Screen name="date-idea-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="gifts" options={{ headerShown: false }} />
          <Stack.Screen name="gift-idea-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="calendar" options={{ headerShown: true, title: 'Calendar' }} />
          <Stack.Screen name="cycle-tracking" options={{ headerShown: false }} />
          <Stack.Screen name="cycle-sharing-settings" options={{ headerShown: true, title: 'Sharing settings' }} />
          <Stack.Screen name="weekly-share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="habit-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="memory-form" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="extensions"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.5, 1],
              sheetGrabberVisible: true,
              sheetInitialDetentIndex: 0,
              sheetExpandsWhenScrolledToEdge: true,
            }}
          />
          <Stack.Screen
            name="day-habits"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.5, 1],
              sheetGrabberVisible: true,
              sheetInitialDetentIndex: 0,
              sheetExpandsWhenScrolledToEdge: true,
            }}
          />
          <Stack.Screen
            name="cycle-log"
            options={{
              presentation: 'formSheet',
              sheetAllowedDetents: [0.75, 1],
              sheetGrabberVisible: true,
              sheetInitialDetentIndex: 0,
              sheetExpandsWhenScrolledToEdge: true,
            }}
          />
          <Stack.Screen name="photo-detail" options={{ headerShown: false }} />
          <Stack.Screen
            name="todo-list"
            options={{
              headerShown: false,
              presentation: 'formSheet',
              sheetAllowedDetents: [1],
              sheetGrabberVisible: true,
              sheetInitialDetentIndex: 0,
              sheetExpandsWhenScrolledToEdge: true,
            }}
          />
          <Stack.Screen name="todo-item-detail" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaletteProvider>
        <SessionProvider>
          <AnimatedSplashOverlay />
          <RootNavigator />
        </SessionProvider>
      </PaletteProvider>
    </GestureHandlerRootView>
  );
}
