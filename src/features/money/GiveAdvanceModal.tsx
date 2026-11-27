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
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton } from '@/components';
import { rupeesToPaise, todayIso } from '@/utils/formatters';
import {
  listActiveFarmers,
  quickCreateFarmer,
  type FarmerOption,
} from '@/features/trips/tripsRepo';
import { createPayment, type PaymentMode } from './moneyRepo';

interface GiveAdvanceModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const MODES: PaymentMode[] = ['cash', 'upi', 'bank'];

export function GiveAdvanceModal({ visible, onClose, onSaved }: GiveAdvanceModalProps) {
  const { t } = useTranslation();
  const [farmersList, setFarmersList] = useState<FarmerOption[]>([]);
  const [farmerId, setFarmerId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [payDate, setPayDate] = useState(todayIso());
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [note, setNote] = useState('');

  const [showQuickFarmer, setShowQuickFarmer] = useState(false);
  const [qfName, setQfName] = useState('');
  const [qfVillage, setQfVillage] = useState('');
  const [qfPhone, setQfPhone] = useState('');

  useEffect(() => {
    if (visible) {
      const f = listActiveFarmers();
      setFarmersList(f);
      setFarmerId(f[0]?.id ?? '');
      setAmountText('');
      setPayDate(todayIso());
      setMode('cash');
      setNote('');
      setShowQuickFarmer(false);
    }
  }, [visible]);

  const handleQuickAddFarmer = () => {
    if (!qfName.trim()) {
      Alert.alert(t('common.error'), t('farmers.name'));
      return;
    }
    const id = quickCreateFarmer({ name: qfName, village: qfVillage, phone: qfPhone });
    setFarmersList(listActiveFarmers());
    setFarmerId(id);
    setQfName('');
    setQfVillage('');
    setQfPhone('');
    setShowQuickFarmer(false);
  };

  const handleSave = () => {
    if (!farmerId) {
      Alert.alert(t('common.error'), t('money.selectFarmer'));
      return;
    }
    const paise = rupeesToPaise(amountText.trim());
    if (isNaN(paise) || paise <= 0) {
      Alert.alert(t('common.error'), t('money.enterValidAmount'));
      return;
    }

    createPayment({
      farmerId,
      type: 'advance',
      amountPaise: paise,
      mode,
      payDate: payDate.trim() || todayIso(),
      note,
    });
    onSaved();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('money.giveAdvance')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>{t('money.selectFarmer')}</Text>
              <TouchableOpacity onPress={() => setShowQuickFarmer((v) => !v)}>
                <Text style={styles.quickLink}>+ {t('trips.quickAddFarmer')}</Text>
              </TouchableOpacity>
            </View>

            {showQuickFarmer ? (
              <View style={styles.quickBox}>
                <TextInput
                  style={styles.input}
                  value={qfName}
                  onChangeText={setQfName}
                  placeholder={t('farmers.name')}
                  placeholderTextColor={Colors.textDisabled}
                />
                <TextInput
                  style={[styles.input, { marginTop: Spacing.xs }]}
                  value={qfVillage}
                  onChangeText={setQfVillage}
                  placeholder={t('farmers.village')}
                  placeholderTextColor={Colors.textDisabled}
                />
                <TextInput
                  style={[styles.input, { marginTop: Spacing.xs }]}
                  value={qfPhone}
                  onChangeText={setQfPhone}
                  placeholder={t('farmers.phone')}
                  keyboardType="phone-pad"
                  placeholderTextColor={Colors.textDisabled}
                />
                <PrimaryButton
                  label={t('common.save')}
                  onPress={handleQuickAddFarmer}
                  style={{ marginTop: Spacing.sm, minHeight: 40 }}
                />
              </View>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {farmersList.map((f) => {
                const active = farmerId === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setFarmerId(f.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {f.name}
                      {f.village ? ` (${f.village})` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>{t('money.advanceAmount')}</Text>
            <TextInput
              style={styles.input}
              value={amountText}
              onChangeText={setAmountText}
              keyboardType="decimal-pad"
              placeholder="e.g. 2000"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('money.mode')}</Text>
            <View style={styles.modeRow}>
              {MODES.map((m) => {
                const active = mode === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.modeBtn, active && styles.modeBtnActive]}
                    onPress={() => setMode(m)}
                  >
                    <Text style={[styles.modeText, active && styles.modeTextActive]}>
                      {t(`money.modes.${m}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>{t('money.date')}</Text>
            <TextInput
              style={styles.input}
              value={payDate}
              onChangeText={setPayDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textDisabled}
            />

            <Text style={styles.label}>{t('money.note')}</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder={t('common.optional')}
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
    marginBottom: Spacing.sm,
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
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  quickLink: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  quickBox: {
    backgroundColor: Colors.primarySurface,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  chipRow: { gap: Spacing.xs, paddingVertical: 4 },
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.sizes.sm, color: Colors.text },
  chipTextActive: { color: Colors.textInverse, fontWeight: Typography.weights.semibold },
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
  modeRow: { flexDirection: 'row', gap: Spacing.sm },
  modeBtn: {
    flex: 1,
    minHeight: TouchTarget,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primary,
  },
  modeText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  modeTextActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
});
