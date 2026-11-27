import React, { useEffect, useMemo, useState } from 'react';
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
  Switch,
  Alert,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton } from '@/components';
import { calcSaplingTotal } from '@/domain/money';
import { formatRupees, rupeesToPaise, todayIso } from '@/utils/formatters';
import { pickAndSavePhoto } from '@/utils/photos';
import {
  listActiveFarmers,
  quickCreateFarmer,
  type FarmerOption,
} from '@/features/trips/tripsRepo';
import {
  createSaplingDistribution,
  createSaplingType,
  listSaplingTypes,
  type SaplingTypeItem,
} from './plantsRepo';

interface DistributeSaplingModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function DistributeSaplingModal({
  visible,
  onClose,
  onSaved,
}: DistributeSaplingModalProps) {
  const { t } = useTranslation();

  const [farmersList, setFarmersList] = useState<FarmerOption[]>([]);
  const [typesList, setTypesList] = useState<SaplingTypeItem[]>([]);

  const [farmerId, setFarmerId] = useState('');
  const [typeId, setTypeId] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [distDate, setDistDate] = useState(todayIso());
  const [paidInCash, setPaidInCash] = useState(false);
  const [photoPath, setPhotoPath] = useState<string | null>(null);

  // Quick-add farmer
  const [showQuickFarmer, setShowQuickFarmer] = useState(false);
  const [qfName, setQfName] = useState('');
  const [qfVillage, setQfVillage] = useState('');
  const [qfPhone, setQfPhone] = useState('');

  // Quick-add sapling type
  const [showQuickType, setShowQuickType] = useState(false);
  const [qtName, setQtName] = useState('');
  const [qtPrice, setQtPrice] = useState('');

  useEffect(() => {
    if (visible) {
      const f = listActiveFarmers();
      const st = listSaplingTypes();
      setFarmersList(f);
      setTypesList(st);
      setFarmerId(f[0]?.id ?? '');
      const firstType = st[0];
      setTypeId(firstType?.id ?? '');
      setPriceText(firstType ? String(firstType.defaultPricePaise / 100) : '');
      setQuantityText('');
      setDistDate(todayIso());
      setPaidInCash(false);
      setPhotoPath(null);
      setShowQuickFarmer(false);
      setShowQuickType(false);
    }
  }, [visible]);

  const handleSelectType = (st: SaplingTypeItem) => {
    setTypeId(st.id);
    setPriceText(String(st.defaultPricePaise / 100));
  };

  const handleQuickAddFarmer = () => {
    if (!qfName.trim()) {
      Alert.alert(t('common.error'), t('farmers.name'));
      return;
    }
    const id = quickCreateFarmer({ name: qfName, village: qfVillage, phone: qfPhone });
    const updated = listActiveFarmers();
    setFarmersList(updated);
    setFarmerId(id);
    setQfName('');
    setQfVillage('');
    setQfPhone('');
    setShowQuickFarmer(false);
  };

  const handleQuickAddType = () => {
    if (!qtName.trim()) {
      Alert.alert(t('common.error'), t('plants.typeName'));
      return;
    }
    const pricePaise = qtPrice.trim() ? rupeesToPaise(qtPrice.trim()) : 0;
    const safePrice = isNaN(pricePaise) || pricePaise < 0 ? 0 : pricePaise;
    const id = createSaplingType(qtName, safePrice);
    const updated = listSaplingTypes();
    setTypesList(updated);
    setTypeId(id);
    setPriceText(String(safePrice / 100));
    setQtName('');
    setQtPrice('');
    setShowQuickType(false);
  };

  const handlePickPhoto = async () => {
    const uri = await pickAndSavePhoto();
    if (uri) setPhotoPath(uri);
  };

  const liveTotalPaise = useMemo(() => {
    const qty = parseInt(quantityText, 10);
    const price = priceText.trim() ? rupeesToPaise(priceText.trim()) : 0;
    if (isNaN(qty) || qty <= 0 || isNaN(price) || price < 0) return 0;
    return calcSaplingTotal(qty, price);
  }, [quantityText, priceText]);

  const handleSave = () => {
    if (!farmerId || !typeId) {
      Alert.alert(t('common.error'), t('trips.selectBothRequired'));
      return;
    }
    const qty = parseInt(quantityText, 10);
    if (isNaN(qty) || qty <= 0) {
      Alert.alert(t('common.error'), `${t('plants.quantity')} (> 0)`);
      return;
    }
    const price = priceText.trim() ? rupeesToPaise(priceText.trim()) : 0;
    if (isNaN(price) || price < 0) {
      Alert.alert(t('common.error'), t('plants.pricePerUnit'));
      return;
    }

    createSaplingDistribution({
      farmerId,
      saplingTypeId: typeId,
      quantity: qty,
      pricePerUnitPaise: price,
      distDate: distDate.trim() || todayIso(),
      photoPath,
      paidInCash,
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
            <Text style={styles.title}>{t('plants.distribute')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Farmer picker */}
            <View style={styles.labelRow}>
              <Text style={styles.label}>{t('trips.selectFarmer')}</Text>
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

            {/* Sapling Type picker */}
            <View style={styles.labelRow}>
              <Text style={styles.label}>{t('plants.saplingType')}</Text>
              <TouchableOpacity onPress={() => setShowQuickType((v) => !v)}>
                <Text style={styles.quickLink}>+ {t('plants.addType')}</Text>
              </TouchableOpacity>
            </View>

            {showQuickType ? (
              <View style={styles.quickBox}>
                <TextInput
                  style={styles.input}
                  value={qtName}
                  onChangeText={setQtName}
                  placeholder={t('plants.typeName')}
                  placeholderTextColor={Colors.textDisabled}
                />
                <TextInput
                  style={[styles.input, { marginTop: Spacing.xs }]}
                  value={qtPrice}
                  onChangeText={setQtPrice}
                  placeholder={t('plants.defaultPrice')}
                  keyboardType="decimal-pad"
                  placeholderTextColor={Colors.textDisabled}
                />
                <PrimaryButton
                  label={t('common.save')}
                  onPress={handleQuickAddType}
                  style={{ marginTop: Spacing.sm, minHeight: 40 }}
                />
              </View>
            ) : null}

            <View style={styles.chipWrap}>
              {typesList.map((st) => {
                const active = typeId === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => handleSelectType(st)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {st.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quantity & Price */}
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{t('plants.quantity')}</Text>
                <TextInput
                  style={styles.input}
                  value={quantityText}
                  onChangeText={setQuantityText}
                  keyboardType="numeric"
                  placeholder="e.g. 200"
                  placeholderTextColor={Colors.textDisabled}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>{t('plants.pricePerUnit')}</Text>
                <TextInput
                  style={styles.input}
                  value={priceText}
                  onChangeText={setPriceText}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 3"
                  placeholderTextColor={Colors.textDisabled}
                />
              </View>
            </View>

            {/* Live Auto-calculated Total */}
            <View style={styles.totalBanner}>
              <Text style={styles.totalLabel}>{t('plants.totalAuto')}</Text>
              <Text style={styles.totalValue}>{formatRupees(liveTotalPaise)}</Text>
            </View>

            <Text style={styles.label}>{t('money.date')}</Text>
            <TextInput
              style={styles.input}
              value={distDate}
              onChangeText={setDistDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textDisabled}
            />

            {/* Paid in cash toggle */}
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t('plants.paidInCash')}</Text>
              <Switch
                value={paidInCash}
                onValueChange={setPaidInCash}
                trackColor={{ false: Colors.border, true: Colors.primaryMuted }}
                thumbColor={paidInCash ? Colors.primary : '#F4F4F5'}
              />
            </View>

            {/* Optional photo */}
            <View style={styles.photoRow}>
              <PrimaryButton
                label={t('farmers.pickPhoto')}
                icon="camera-outline"
                variant="outline"
                onPress={handlePickPhoto}
                style={{ minHeight: 40 }}
              />
              {photoPath ? <Image source={{ uri: photoPath }} style={styles.thumb} /> : null}
            </View>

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
    maxHeight: '92%',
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
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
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
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: { fontSize: Typography.sizes.sm, color: Colors.text },
  chipTextActive: { color: Colors.textInverse, fontWeight: Typography.weights.semibold },
  row2: { flexDirection: 'row', gap: Spacing.sm },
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
  totalBanner: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primarySurface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primaryDark,
  },
  totalValue: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  switchLabel: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  thumb: { width: 44, height: 44, borderRadius: BorderRadius.sm },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
});
