import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppLockStore } from '@/features/settings/appLockStore';
import { Colors, Spacing, Typography, TouchTarget } from '@/theme';

export default function LockScreen() {
  const { t } = useTranslation();
  const { unlockWithPin, unlockWithBiometric } = useAppLockStore();
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pinError, setPinError] = useState(false);

  // Try biometric on mount
  useEffect(() => {
    tryBiometric();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryBiometric = useCallback(async () => {
    setIsLoading(true);
    const success = await unlockWithBiometric();
    setIsLoading(false);
    if (!success) {
      // Fall back to PIN silently
    }
  }, [unlockWithBiometric]);

  const handlePinInput = useCallback(
    async (value: string) => {
      const sanitized = value.replace(/\D/g, '').slice(0, 4);
      setPin(sanitized);
      setPinError(false);

      if (sanitized.length === 4) {
        setIsLoading(true);
        const success = await unlockWithPin(sanitized);
        setIsLoading(false);
        if (!success) {
          setPinError(true);
          setPin('');
        }
      }
    },
    [unlockWithPin],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.primary }}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <View style={styles.card}>
        <Text style={styles.title}>{t('lock.title')}</Text>
        <Text style={styles.subtitle}>{t('lock.subtitle')}</Text>

        {/* PIN Dots */}
        <View style={styles.dotsRow}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[styles.dot, pin.length > i && styles.dotFilled]}
            />
          ))}
        </View>

        {pinError && (
          <Text style={styles.errorText}>{t('lock.pinError')}</Text>
        )}

        <TextInput
          style={styles.hiddenInput}
          value={pin}
          onChangeText={handlePinInput}
          keyboardType="numeric"
          secureTextEntry
          maxLength={4}
          autoFocus
          caretHidden
        />

        {isLoading && <ActivityIndicator color={Colors.primary} style={{ marginTop: Spacing.md }} />}

        <TouchableOpacity
          style={styles.biometricBtn}
          onPress={tryBiometric}
          activeOpacity={0.7}
        >
          <Text style={styles.biometricText}>{t('lock.biometric')}</Text>
        </TouchableOpacity>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.sizes.md,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginBottom: Spacing.md,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: Colors.primary,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  errorText: {
    color: Colors.danger,
    fontSize: Typography.sizes.sm,
    marginTop: Spacing.xs,
  },
  biometricBtn: {
    marginTop: Spacing.xl,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: 8,
    backgroundColor: Colors.primarySurface,
    minHeight: TouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  biometricText: {
    color: Colors.primary,
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
  },
});
