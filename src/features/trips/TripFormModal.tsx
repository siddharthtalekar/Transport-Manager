import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton } from '@/components';
import { todayIso } from '@/utils/formatters';

export interface TripFormValues {
  tripDate: string;
  vehicleNo: string;
  driver: string;
  destination: string;
}

interface TripFormModalProps {
  visible: boolean;
  title: string;
  initialValues?: TripFormValues;
  onClose: () => void;
  onSubmit: (values: TripFormValues) => void;
}

export function TripFormModal({
  visible,
  title,
  initialValues,
  onClose,
  onSubmit,
}: TripFormModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [tripDate, setTripDate] = useState(todayIso());
  const [vehicleNo, setVehicleNo] = useState('');
  const [driver, setDriver] = useState('');
  const [destination, setDestination] = useState('');

  useEffect(() => {
    if (visible) {
      setTripDate(initialValues?.tripDate ?? todayIso());
      setVehicleNo(initialValues?.vehicleNo ?? '');
      setDriver(initialValues?.driver ?? '');
      setDestination(initialValues?.destination ?? '');
    }
  }, [visible, initialValues]);

  const handleSave = () => {
    if (!destination.trim() && !vehicleNo.trim()) {
      Alert.alert(t('common.error'), t('trips.enterValidDetails'));
      return;
    }
    onSubmit({
      tripDate: tripDate.trim() || todayIso(),
      vehicleNo: vehicleNo.trim(),
      driver: driver.trim(),
      destination: destination.trim(),
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>{t('trips.date')}</Text>
            <TextInput
              style={styles.input}
              value={tripDate}
              onChangeText={setTripDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('trips.destination')}</Text>
            <TextInput
              style={styles.input}
              value={destination}
              onChangeText={setDestination}
              placeholder="e.g. Pune Market / Nashik"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('trips.vehicle')}</Text>
            <TextInput
              style={styles.input}
              value={vehicleNo}
              onChangeText={setVehicleNo}
              placeholder="e.g. MH-15-AB-1234"
              autoCapitalize="characters"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('trips.driver')}</Text>
            <TextInput
              style={styles.input}
              value={driver}
              onChangeText={setDriver}
              placeholder="e.g. Ramesh"
              placeholderTextColor={Colors.textDisabled}
            />

            <View style={styles.actions}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={onClose}
                style={styles.btn}
              />
              <PrimaryButton
                label={t('common.save')}
                icon="checkmark-outline"
                onPress={handleSave}
                style={styles.btn}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  closeBtn: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  input: {
    minHeight: TouchTarget,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  btn: {
    flex: 1,
  },
});
