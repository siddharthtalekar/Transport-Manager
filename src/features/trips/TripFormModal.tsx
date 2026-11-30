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
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton, SelectDropdown, type DropdownOption } from '@/components';
import { formatRupees, rupeesToPaise, todayIso } from '@/utils/formatters';
import {
  createMarket,
  getBusinessProfile,
  listMarkets,
  type MarketMasterItem,
} from '@/features/settings/settingsRepo';

export interface TripFormValues {
  tripDate: string;
  vehicleNo: string;
  driver: string;
  destination: string;
  defaultBhadaPerCratePaise?: number;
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
  const [destination, setDestination] = useState('');
  const [bhadaText, setBhadaText] = useState('');
  const [marketsList, setMarketsList] = useState<MarketMasterItem[]>([]);

  // Inline add new market state
  const [showAddMarket, setShowAddMarket] = useState(false);
  const [newMarketName, setNewMarketName] = useState('');
  const [newMarketBhada, setNewMarketBhada] = useState('');

  useEffect(() => {
    if (visible) {
      const mList = listMarkets();
      const bizVehicle = getBusinessProfile().vehicleNo;
      const defaultDest = initialValues?.destination ?? mList[0]?.name ?? '';
      const matchedMarket = mList.find((m) => m.name === defaultDest);
      const initBhadaPaise =
        initialValues?.defaultBhadaPerCratePaise ?? matchedMarket?.bhadaPerCratePaise ?? 0;

      setMarketsList(mList);
      setTripDate(initialValues?.tripDate ?? todayIso());
      setVehicleNo(initialValues?.vehicleNo ?? bizVehicle);
      setDestination(defaultDest);
      setBhadaText(initBhadaPaise > 0 ? String(initBhadaPaise / 100) : '');
      setShowAddMarket(false);
      setNewMarketName('');
      setNewMarketBhada('');
    }
  }, [visible, initialValues]);

  const marketOptions: DropdownOption[] = useMemo(() => {
    const base = marketsList.map((m) => ({
      value: m.name,
      label: m.name,
      subtitle:
        m.bhadaPerCratePaise > 0
          ? `${t('trips.bhada')}: ${formatRupees(m.bhadaPerCratePaise)}/${t('trips.crate')}`
          : undefined,
    }));
    // Ensure an existing trip's custom destination still appears if removed from master list
    if (destination && !base.some((o) => o.value === destination)) {
      base.unshift({ value: destination, label: destination, subtitle: undefined });
    }
    return base;
  }, [marketsList, destination, t]);

  const handleSelectMarket = (marketName: string) => {
    setDestination(marketName);
    const matched = marketsList.find((m) => m.name === marketName);
    if (matched) {
      setBhadaText(matched.bhadaPerCratePaise > 0 ? String(matched.bhadaPerCratePaise / 100) : '');
    }
  };

  const handleAddNewMarket = () => {
    const trimmed = newMarketName.trim();
    if (!trimmed) {
      Alert.alert(t('common.error'), t('trips.marketName'));
      return;
    }
    const bhadaPaise = newMarketBhada.trim() ? rupeesToPaise(newMarketBhada.trim()) : 0;
    const safeBhada = isNaN(bhadaPaise) || bhadaPaise < 0 ? 0 : bhadaPaise;
    createMarket(trimmed, safeBhada);
    setMarketsList(listMarkets());
    setDestination(trimmed);
    setBhadaText(safeBhada > 0 ? String(safeBhada / 100) : '');
    setNewMarketName('');
    setNewMarketBhada('');
    setShowAddMarket(false);
  };

  const handleSave = () => {
    if (!destination.trim() && !vehicleNo.trim()) {
      Alert.alert(t('common.error'), t('trips.enterValidDetails'));
      return;
    }
    const bhadaPaise = bhadaText.trim() ? rupeesToPaise(bhadaText.trim()) : 0;
    onSubmit({
      tripDate: tripDate.trim() || todayIso(),
      vehicleNo: vehicleNo.trim(),
      driver: initialValues?.driver ?? '',
      destination: destination.trim(),
      defaultBhadaPerCratePaise: isNaN(bhadaPaise) || bhadaPaise < 0 ? 0 : bhadaPaise,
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

            <View style={styles.marketHeaderRow}>
              <Text style={styles.label}>{t('trips.destination')}</Text>
              <TouchableOpacity onPress={() => setShowAddMarket((v) => !v)}>
                <Text style={styles.addMarketLink}>+ {t('trips.addMarket')}</Text>
              </TouchableOpacity>
            </View>

            {showAddMarket ? (
              <View style={styles.quickMarketBox}>
                <TextInput
                  style={styles.input}
                  value={newMarketName}
                  onChangeText={setNewMarketName}
                  placeholder={t('trips.marketName')}
                  placeholderTextColor={Colors.textDisabled}
                />
                <TextInput
                  style={[styles.input, { marginTop: Spacing.xs }]}
                  value={newMarketBhada}
                  onChangeText={setNewMarketBhada}
                  placeholder={t('trips.bhadaPerCrate')}
                  keyboardType="decimal-pad"
                  placeholderTextColor={Colors.textDisabled}
                />
                <PrimaryButton
                  label={t('common.save')}
                  onPress={handleAddNewMarket}
                  style={{ marginTop: Spacing.xs, minHeight: 40 }}
                />
              </View>
            ) : null}

            <SelectDropdown
              placeholder={t('trips.selectMarket')}
              options={marketOptions}
              selectedValue={destination}
              onSelect={handleSelectMarket}
              searchPlaceholder={t('common.search')}
              quickAddLabel={`+ ${t('trips.addMarket')}`}
              onQuickAddPress={() => setShowAddMarket(true)}
            />

            <Text style={styles.label}>{t('trips.bhadaPerCrate')}</Text>
            <TextInput
              style={styles.input}
              value={bhadaText}
              onChangeText={setBhadaText}
              placeholder="0"
              keyboardType="decimal-pad"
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
  marketHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addMarketLink: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    marginTop: Spacing.sm,
  },
  quickMarketBox: {
    backgroundColor: Colors.primarySurface,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.xs,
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
});
