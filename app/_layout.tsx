import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import i18n from '@/i18n';

import { runMigrations } from '@/db/migrate';
import { useAppLockStore } from '@/features/settings/appLockStore';
import { getLanguagePreference } from '@/features/settings/settingsRepo';
import { Colors } from '@/theme';

export default function RootLayout() {
  const router = useRouter();
  const { initialize, isLocked, lockEnabled, isPinSet, isCheckingLock } = useAppLockStore();

  useEffect(() => {
    async function boot() {
      // 1. Run DB migrations (idempotent, safe to call every startup)
      await runMigrations();
      // 2. Restore saved language preference if any
      const savedLang = getLanguagePreference();
      if (savedLang && (savedLang === 'en' || savedLang === 'mr' || savedLang === 'hi')) {
        await i18n.changeLanguage(savedLang);
      }
      // 3. Load lock config from SecureStore
      await initialize();
    }
    boot();
  }, [initialize]);

  // Redirect to lock screen when appropriate
  useEffect(() => {
    if (!isCheckingLock && isLocked && lockEnabled && isPinSet) {
      router.replace('/lock');
    }
  }, [isCheckingLock, isLocked, lockEnabled, isPinSet, router]);

  if (isCheckingLock) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.primary }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="auto" />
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
    </>
  );
}
