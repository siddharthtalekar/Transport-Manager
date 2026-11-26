import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

// i18n must be imported before any component that uses translations
import '@/i18n';

import { runMigrations } from '@/db/migrate';
import { useAppLockStore } from '@/features/settings/appLockStore';
import { Colors } from '@/theme';

export default function RootLayout() {
  const router = useRouter();
  const { initialize, isLocked, lockEnabled, isPinSet, isCheckingLock } = useAppLockStore();

  useEffect(() => {
    async function boot() {
      // 1. Run DB migrations (idempotent, safe to call every startup)
      await runMigrations();
      // 2. Load lock config from SecureStore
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
        <Stack.Screen name="lock" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      </Stack>
    </>
  );
}
