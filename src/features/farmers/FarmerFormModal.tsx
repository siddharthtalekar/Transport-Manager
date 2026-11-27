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
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton } from '@/components';
import { pickAndSavePhoto } from '@/utils/photos';
import { checkDuplicateFarmer, type FarmerInput } from './farmersRepo';

interface FarmerFormModalProps {
  visible: boolean;
  title: string;
  editingFarmerId?: string;
  initialValues?: FarmerInput;
  onClose: () => void;
  onSubmit: (values: FarmerInput) => void;
}

export function FarmerFormModal({
  visible,
  title,
  editingFarmerId,
  initialValues,
  onClose,
  onSubmit,
}: FarmerFormModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [photoPath, setPhotoPath] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName(initialValues?.name ?? '');
      setPhone(initialValues?.phone ?? '');
      setVillage(initialValues?.village ?? '');
      setAddress(initialValues?.address ?? '');
      setNotes(initialValues?.notes ?? '');
      setPhotoPath(initialValues?.photoPath ?? null);
    }
  }, [visible, initialValues]);

  const handlePickPhoto = async () => {
    const uri = await pickAndSavePhoto();
    if (uri) setPhotoPath(uri);
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert(t('common.error'), `${t('farmers.name')} ${t('common.required')}`);
      return;
    }

    const payload: FarmerInput = {
      name: name.trim(),
      phone: phone.trim(),
      village: village.trim(),
      address: address.trim(),
      photoPath,
      notes: notes.trim(),
    };

    if (checkDuplicateFarmer(payload.name, payload.village, payload.phone, editingFarmerId)) {
      Alert.alert(t('farmers.addFarmer'), t('farmers.duplicate'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('farmers.saveAnyway'), onPress: () => onSubmit(payload) },
      ]);
      return;
    }

    onSubmit(payload);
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
            {/* Photo picker */}
            <View style={styles.photoRow}>
              {photoPath ? (
                <Image source={{ uri: photoPath }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person-outline" size={28} color={Colors.primary} />
                </View>
              )}
              <View style={styles.photoActions}>
                <PrimaryButton
                  label={t('farmers.pickPhoto')}
                  icon="camera-outline"
                  variant="outline"
                  onPress={handlePickPhoto}
                  style={{ minHeight: 40 }}
                />
                {photoPath ? (
                  <TouchableOpacity onPress={() => setPhotoPath(null)}>
                    <Text style={styles.removePhotoText}>{t('farmers.removePhoto')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <Text style={styles.label}>{t('farmers.name')} *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder={t('farmers.name')}
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('farmers.phone')}</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 9876543210"
              keyboardType="phone-pad"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('farmers.village')}</Text>
            <TextInput
              style={styles.input}
              value={village}
              onChangeText={setVillage}
              placeholder="e.g. Pimpalgaon"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('farmers.address')}</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder={t('farmers.address')}
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('farmers.notes')}</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('farmers.notes')}
              multiline
              numberOfLines={2}
              placeholderTextColor={Colors.textDisabled}
            />

            <View style={styles.actions}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={onClose}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label={t('common.save')}
                icon="checkmark-outline"
                onPress={handleSave}
                style={{ flex: 1 }}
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
    maxHeight: '90%',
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
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.full,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActions: {
    flex: 1,
    gap: 6,
    alignItems: 'flex-start',
  },
  removePhotoText: {
    color: Colors.danger,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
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
  multiline: {
    minHeight: 72,
    paddingTop: Spacing.sm,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
});
