import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppLockStore } from '@/features/settings/appLockStore';
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export default function LockScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { unlockWithPin, unlockWithBiometric } = useAppLockStore();
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pinError, setPinError] = useState(false);

  const tryBiometric = useCallback(async () => {
    setIsLoading(true);
    const success = await unlockWithBiometric();
    setIsLoading(false);
    if (success) {
      router.replace('/(tabs)/farmers');
    }
  }, [unlockWithBiometric, router]);

  useEffect(() => {
    tryBiometric();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitPin = useCallback(
    async (sanitized: string) => {
      setPin(sanitized);
      setPinError(false);

      if (sanitized.length === 4) {
        setIsLoading(true);
        const success = await unlockWithPin(sanitized);
        setIsLoading(false);
        if (success) {
          router.replace('/(tabs)/farmers');
        } else {
          setPinError(true);
          setPin('');
        }
      }
    },
    [unlockWithPin, router],
  );

  const handleDigitPress = (digit: string) => {
    if (isLoading || pin.length >= 4) return;
    void submitPin(pin + digit);
  };

  const handleBackspace = () => {
    if (isLoading || pin.length === 0) return;
    setPinError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.lockIconCircle}>
            <Ionicons name="lock-closed" size={28} color={Colors.primary} />
          </View>
          <Text style={styles.title}>{t('lock.title')}</Text>
          <Text style={styles.subtitle}>{t('lock.subtitle')}</Text>

          {/* PIN Dots */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.dot, pin.length > i && styles.dotFilled, pinError && styles.dotError]}
              />
            ))}
          </View>

          {pinError ? <Text style={styles.errorText}>{t('lock.pinError')}</Text> : null}

          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginVertical: Spacing.sm }} />
          ) : null}

          {/* Clean On-Screen Keypad */}
          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row) => (
              <View key={row.join('')} style={styles.keypadRow}>
                {row.map((digit) => (
                  <TouchableOpacity
                    key={digit}
                    style={styles.keyBtn}
                    onPress={() => handleDigitPress(digit)}
                    activeOpacity={0.65}
                  >
                    <Text style={styles.keyText}>{digit}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            <View style={styles.keypadRow}>
              <TouchableOpacity
                style={[styles.keyBtn, styles.keyActionBtn]}
                onPress={tryBiometric}
                activeOpacity={0.65}
              >
                <Ionicons name="finger-print" size={24} color={Colors.primary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.keyBtn}
                onPress={() => handleDigitPress('0')}
                activeOpacity={0.65}
              >
                <Text style={styles.keyText}>0</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.keyBtn, styles.keyActionBtn]}
                onPress={handleBackspace}
                activeOpacity={0.65}
              >
                <Ionicons name="backspace-outline" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  lockIconCircle: {
    width: 54,
    height: 54,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.xs,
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
  dotError: {
    borderColor: Colors.danger,
  },
  errorText: {
    color: Colors.danger,
    fontSize: Typography.sizes.sm,
    marginBottom: Spacing.xs,
  },
  keypad: {
    width: '100%',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  keyBtn: {
    flex: 1,
    height: 54,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyActionBtn: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primaryMuted,
  },
  keyText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
});
