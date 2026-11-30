import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, AppState, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import i18n from '@/i18n';

import { runMigrations } from '@/db/migrate';
import { useAppLockStore } from '@/features/settings/appLockStore';
import { getLanguagePreference } from '@/features/settings/settingsRepo';
import { Colors } from '@/theme';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { initialize, lock, isLocked, lockEnabled, isPinSet, isCheckingLock } = useAppLockStore();

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background') {
        lock();
      }
    });
    return () => sub.remove();
  }, [lock]);

  useEffect(() => {
    async function boot() {
      try {
        // 1. Run DB migrations (idempotent, safe to call every startup)
        await runMigrations();
        // 2. Restore saved language preference if any
        const savedLang = getLanguagePreference();
        if (savedLang && (savedLang === 'en' || savedLang === 'mr' || savedLang === 'hi')) {
          await i18n.changeLanguage(savedLang);
        }
      } catch (err) {
        console.error('Boot error:', err);
      } finally {
        // 3. Always load lock config so app never hangs on splash spinner
        await initialize();
      }
    }
    boot();
  }, [initialize]);

  // Redirect between lock screen and main tabs based on lock state
  useEffect(() => {
    if (isCheckingLock) return;
    const onLockScreen = segments[0] === 'lock';
    if (isLocked && lockEnabled && isPinSet && !onLockScreen) {
      router.replace('/lock');
    } else if (!isLocked && onLockScreen) {
      router.replace('/(tabs)/farmers');
    }
  }, [isCheckingLock, isLocked, lockEnabled, isPinSet, segments, router]);

  if (isCheckingLock) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.primary }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="farmers/[id]"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: Colors.surface },
            headerTintColor: Colors.primary,
            headerTitleStyle: { color: Colors.text },
          }}
        />
        <Stack.Screen
          name="trips/[id]"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: Colors.surface },
            headerTintColor: Colors.primary,
            headerTitleStyle: { color: Colors.text },
          }}
        />
        <Stack.Screen name="lock" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
