import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { EmptyStateCard, PrimaryButton } from '@/components';
import { formatDate, formatRupees, rupeesToPaise } from '@/utils/formatters';
import {
  addTripItem,
  applyMarketRates,
  deleteTripItem,
  getLocalizedVegetableName,
  getTripDetail,
  listActiveFarmers,
  listActiveVegetables,
  quickCreateFarmer,
  softDeleteTrip,
  updateTrip,
  updateTripItem,
  updateTripStatus,
  type FarmerOption,
  type TripDetail,
  type TripItemView,
  type VegetableOption,
} from '@/features/trips/tripsRepo';
import {
  computeItemAmountPaise,
  getNextTripStatus,
  TRIP_STATUS_FLOW,
  type TripStatus,
} from '@/features/trips/tripCalculations';
import { shareTripAsPdf, shareTripAsText } from '@/features/trips/tripShare';
import { TripFormModal, type TripFormValues } from '@/features/trips/TripFormModal';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';

  const [detail, setDetail] = useState<TripDetail | null>(() =>
    id ? getTripDetail(id, lang) : null,
  );
  const [farmersList, setFarmersList] = useState<FarmerOption[]>(() => listActiveFarmers());
  const [vegetablesList, setVegetablesList] = useState<VegetableOption[]>(() =>
    listActiveVegetables(),
  );

  // Modals
  const [showEditTrip, setShowEditTrip] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<TripItemView | null>(null);
  const [showRatesModal, setShowRatesModal] = useState(false);

  // Item form state
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [selectedVegId, setSelectedVegId] = useState('');
  const [cratesText, setCratesText] = useState('');
  const [rateText, setRateText] = useState('');

  // Quick-add farmer inline state
  const [showQuickFarmer, setShowQuickFarmer] = useState(false);
  const [qfName, setQfName] = useState('');
  const [qfVillage, setQfVillage] = useState('');
  const [qfPhone, setQfPhone] = useState('');

  // Market rates state: vegId -> rupee string
  const [marketRateInputs, setMarketRateInputs] = useState<Record<string, string>>({});

  const refresh = useCallback(() => {
    if (!id) return;
    setDetail(getTripDetail(id, lang));
    setFarmersList(listActiveFarmers());
    setVegetablesList(listActiveVegetables());
  }, [id, lang]);

  const openAddItem = () => {
    setEditingItem(null);
    setSelectedFarmerId(farmersList[0]?.id ?? '');
    setSelectedVegId(vegetablesList[0]?.id ?? '');
    setCratesText('');
    setRateText('');
    setShowQuickFarmer(false);
    setShowItemModal(true);
  };

  const openEditItem = (item: TripItemView) => {
    setEditingItem(item);
    setSelectedFarmerId(item.farmerId);
    setSelectedVegId(item.vegetableId);
    setCratesText(String(item.crates));
    setRateText(item.ratePerCratePaise > 0 ? String(item.ratePerCratePaise / 100) : '');
    setShowQuickFarmer(false);
    setShowItemModal(true);
  };

  const handleQuickAddFarmer = () => {
    if (!qfName.trim()) {
      Alert.alert(t('common.error'), t('farmers.name'));
      return;
    }
    const newFarmerId = quickCreateFarmer({
      name: qfName,
      village: qfVillage,
      phone: qfPhone,
    });
    setFarmersList(listActiveFarmers());
    setSelectedFarmerId(newFarmerId);
    setQfName('');
    setQfVillage('');
    setQfPhone('');
    setShowQuickFarmer(false);
  };

  const handleSaveItem = () => {
    if (!id) return;
    if (!selectedFarmerId || !selectedVegId) {
      Alert.alert(t('common.error'), t('trips.selectBothRequired'));
      return;
    }
    const crates = parseInt(cratesText, 10);
    if (isNaN(crates) || crates <= 0) {
      Alert.alert(t('common.error'), t('trips.invalidCrates'));
      return;
    }
    const parsedRate = rateText.trim() ? rupeesToPaise(rateText.trim()) : 0;
    const ratePerCratePaise = isNaN(parsedRate) || parsedRate < 0 ? 0 : parsedRate;

    if (editingItem) {
      updateTripItem(editingItem.id, {
        farmerId: selectedFarmerId,
        vegetableId: selectedVegId,
        crates,
        ratePerCratePaise,
      });
    } else {
      addTripItem({
        tripId: id,
        farmerId: selectedFarmerId,
        vegetableId: selectedVegId,
        crates,
        ratePerCratePaise,
      });
    }
    setShowItemModal(false);
    refresh();
  };

  const handleDeleteItem = (item: TripItemView) => {
    Alert.alert(t('trips.deleteItem'), item.farmerName, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteTripItem(item.id);
          refresh();
        },
      },
    ]);
  };

  const openMarketRates = () => {
    if (!detail) return;
    const initial: Record<string, string> = {};
    for (const v of detail.summary.byVegetable) {
      const sampleItem = detail.items.find((i) => i.vegetableId === v.vegetableId);
      initial[v.vegetableId] =
        sampleItem && sampleItem.ratePerCratePaise > 0
          ? String(sampleItem.ratePerCratePaise / 100)
          : '';
    }
    setMarketRateInputs(initial);
    setShowRatesModal(true);
  };

  const handleApplyRates = () => {
    if (!id) return;
    const ratesPaise: Record<string, number> = {};
    for (const [vegId, val] of Object.entries(marketRateInputs)) {
      const paise = val.trim() ? rupeesToPaise(val.trim()) : 0;
      ratesPaise[vegId] = isNaN(paise) || paise < 0 ? 0 : paise;
    }
    applyMarketRates(id, ratesPaise, true);
    setShowRatesModal(false);
    refresh();
  };

  const handleStatusChange = (status: TripStatus) => {
    if (!id) return;
    updateTripStatus(id, status);
    refresh();
  };

  const handleEditTrip = (values: TripFormValues) => {
    if (!id) return;
    updateTrip(id, values);
    setShowEditTrip(false);
    refresh();
  };

  const handleDeleteTrip = () => {
    if (!id) return;
    Alert.alert(t('trips.deleteTrip'), t('trips.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          softDeleteTrip(id);
          router.back();
        },
      },
    ]);
  };

  const handleShareText = async () => {
    if (!detail) return;
    try {
      await shareTripAsText(detail, lang);
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    }
  };

  const handleSharePdf = async () => {
    if (!detail) return;
    try {
      await shareTripAsPdf(detail, lang);
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    }
  };

  const liveItemPreviewPaise = useMemo(() => {
    const crates = parseInt(cratesText, 10);
    const rate = rateText.trim() ? rupeesToPaise(rateText.trim()) : 0;
    if (isNaN(crates) || crates <= 0 || isNaN(rate) || rate < 0) return 0;
    return computeItemAmountPaise(crates, rate);
  }, [cratesText, rateText]);

  if (!detail) {
    return (
      <View style={styles.emptyWrap}>
        <Stack.Screen options={{ title: t('trips.tripDetails') }} />
        <EmptyStateCard icon="alert-circle-outline" title={t('trips.noTrips')} />
      </View>
    );
  }

  const nextStatus = getNextTripStatus(detail.status);

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: detail.destination || detail.vehicleNo || t('trips.tripDetails'),
          headerRight: () => (
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={() => setShowEditTrip(true)} style={styles.headerIconBtn}>
                <Ionicons name="create-outline" size={22} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDeleteTrip} style={styles.headerIconBtn}>
                <Ionicons name="trash-outline" size={22} color={Colors.danger} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Royal Blue Summary Header */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {detail.destination || t('trips.tripDetails')}
              </Text>
              <Text style={styles.heroMeta}>
                {formatDate(detail.tripDate)}
                {detail.vehicleNo ? `  ·  ${detail.vehicleNo}` : ''}
                {detail.driver ? `  ·  ${detail.driver}` : ''}
              </Text>
            </View>
            <View style={styles.heroStatusPill}>
              <Text style={styles.heroStatusText}>
                {t(`trips.status.${detail.status}`)}
              </Text>
            </View>
          </View>

          <View style={styles.heroMetrics}>
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal}>{detail.summary.totalCrates}</Text>
              <Text style={styles.heroMetricLbl}>{t('trips.totalCrates')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal}>{detail.summary.byFarmer.length}</Text>
              <Text style={styles.heroMetricLbl}>{t('trips.farmersCount')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal} numberOfLines={1} adjustsFontSizeToFit>
                {formatRupees(detail.summary.totalAmountPaise)}
              </Text>
              <Text style={styles.heroMetricLbl}>{t('trips.totalAmount')}</Text>
            </View>
          </View>
        </View>

        {/* Status Flow Bar */}
        <View style={styles.card}>
          <View style={styles.statusFlowRow}>
            {TRIP_STATUS_FLOW.map((st) => {
              const active = detail.status === st;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.statusStep, active && styles.statusStepActive]}
                  onPress={() => handleStatusChange(st)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.statusStepText, active && styles.statusStepTextActive]}>
                    {t(`trips.status.${st}`)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {nextStatus ? (
            <PrimaryButton
              label={`${t('trips.advanceStatus')} ${t(`trips.status.${nextStatus}`)}`}
              icon="arrow-forward-circle-outline"
              onPress={() => handleStatusChange(nextStatus)}
              style={{ marginTop: Spacing.sm }}
            />
          ) : null}
        </View>

        {/* Primary Action Buttons */}
        <View style={styles.actionRow}>
          <PrimaryButton
            label={t('trips.addItem')}
            icon="add"
            onPress={openAddItem}
            style={{ flex: 1 }}
          />
          {detail.items.length > 0 ? (
            <PrimaryButton
              label={t('trips.enterMarketRates')}
              icon="pricetag-outline"
              variant="outline"
              onPress={openMarketRates}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>

        {/* Share Buttons */}
        <View style={styles.actionRow}>
          <PrimaryButton
            label={t('trips.shareText')}
            icon="chatbubble-ellipses-outline"
            variant="outline"
            onPress={handleShareText}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label={t('trips.sharePdf')}
            icon="document-text-outline"
            variant="outline"
            onPress={handleSharePdf}
            style={{ flex: 1 }}
          />
        </View>

        {/* Trip Items */}
        <Text style={styles.sectionTitle}>{t('trips.items')}</Text>
        {detail.items.length === 0 ? (
          <EmptyStateCard
            icon="cube-outline"
            title={t('trips.noItems')}
            subtitle={t('trips.addFirstItem')}
            actionLabel={t('trips.addItem')}
            onAction={openAddItem}
          />
        ) : (
          <View style={styles.card}>
            {detail.items.map((item, idx) => {
              const vegName = getLocalizedVegetableName(
                {
                  nameEn: item.vegetableNameEn,
                  nameMr: item.vegetableNameMr,
                  nameHi: item.vegetableNameHi,
                },
                lang,
              );
              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemRow,
                    idx === detail.items.length - 1 && styles.rowLast,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemFarmer}>
                      {item.farmerName}
                      {item.farmerVillage ? ` (${item.farmerVillage})` : ''}
                    </Text>
                    <Text style={styles.itemSub}>
                      {vegName} · {item.crates} {t('trips.crates')}
                      {item.ratePerCratePaise > 0
                        ? ` × ${formatRupees(item.ratePerCratePaise)}`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.itemRight}>
                    <Text style={styles.itemAmount}>
                      {item.amountPaise > 0 ? formatRupees(item.amountPaise) : '—'}
                    </Text>
                    <View style={styles.itemIcons}>
                      <TouchableOpacity
                        onPress={() => openEditItem(item)}
                        style={styles.miniIconBtn}
                      >
                        <Ionicons name="create-outline" size={18} color={Colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteItem(item)}
                        style={styles.miniIconBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Summary by Vegetable & Farmer */}
        {detail.items.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>
              {t('trips.summary')} — {t('trips.byVegetable')}
            </Text>
            <View style={styles.card}>
              {detail.summary.byVegetable.map((v, idx) => (
                <View
                  key={v.vegetableId}
                  style={[
                    styles.summaryRow,
                    idx === detail.summary.byVegetable.length - 1 && styles.rowLast,
                  ]}
                >
                  <Text style={styles.summaryName}>{v.vegetableName}</Text>
                  <Text style={styles.summaryMeta}>
                    {v.totalCrates} {t('trips.crates')}
                    {v.totalAmountPaise > 0 ? `  ·  ${formatRupees(v.totalAmountPaise)}` : ''}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionTitle}>
              {t('trips.summary')} — {t('trips.byFarmer')}
            </Text>
            <View style={styles.card}>
              {detail.summary.byFarmer.map((f, idx) => (
                <View
                  key={f.farmerId}
                  style={[
                    styles.summaryRow,
                    idx === detail.summary.byFarmer.length - 1 && styles.rowLast,
                  ]}
                >
                  <Text style={styles.summaryName}>{f.farmerName}</Text>
                  <Text style={styles.summaryMeta}>
                    {f.totalCrates} {t('trips.crates')}
                    {f.totalAmountPaise > 0 ? `  ·  ${formatRupees(f.totalAmountPaise)}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* Edit Trip Modal */}
      <TripFormModal
        visible={showEditTrip}
        title={t('trips.editTrip')}
        initialValues={{
          tripDate: detail.tripDate,
          vehicleNo: detail.vehicleNo,
          driver: detail.driver,
          destination: detail.destination,
        }}
        onClose={() => setShowEditTrip(false)}
        onSubmit={handleEditTrip}
      />

      {/* Add / Edit Item Modal */}
      <Modal
        visible={showItemModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowItemModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? t('trips.editItem') : t('trips.addItem')}
              </Text>
              <TouchableOpacity
                onPress={() => setShowItemModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Farmer Picker + Quick Add */}
              <View style={styles.labelRow}>
                <Text style={styles.label}>{t('trips.selectFarmer')}</Text>
                <TouchableOpacity onPress={() => setShowQuickFarmer((v) => !v)}>
                  <Text style={styles.quickAddLink}>+ {t('trips.quickAddFarmer')}</Text>
                </TouchableOpacity>
              </View>

              {showQuickFarmer ? (
                <View style={styles.quickFarmerBox}>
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
                  const active = selectedFarmerId === f.id;
                  return (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.pickChip, active && styles.pickChipActive]}
                      onPress={() => setSelectedFarmerId(f.id)}
                    >
                      <Text style={[styles.pickChipText, active && styles.pickChipTextActive]}>
                        {f.name}
                        {f.village ? ` (${f.village})` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Vegetable Picker */}
              <Text style={styles.label}>{t('trips.selectVegetable')}</Text>
              <View style={styles.chipWrap}>
                {vegetablesList.map((v) => {
                  const active = selectedVegId === v.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.pickChip, active && styles.pickChipActive]}
                      onPress={() => setSelectedVegId(v.id)}
                    >
                      <Text style={[styles.pickChipText, active && styles.pickChipTextActive]}>
                        {getLocalizedVegetableName(v, lang)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Crates */}
              <Text style={styles.label}>{t('trips.crates')}</Text>
              <TextInput
                style={styles.input}
                value={cratesText}
                onChangeText={setCratesText}
                keyboardType="numeric"
                placeholder="e.g. 25"
                placeholderTextColor={Colors.textDisabled}
              />

              {/* Optional Rate */}
              <Text style={styles.label}>{t('trips.rateOptional')}</Text>
              <TextInput
                style={styles.input}
                value={rateText}
                onChangeText={setRateText}
                keyboardType="decimal-pad"
                placeholder="e.g. 450"
                placeholderTextColor={Colors.textDisabled}
              />

              {liveItemPreviewPaise > 0 ? (
                <View style={styles.previewBanner}>
                  <Text style={styles.previewLabel}>{t('trips.amount')}</Text>
                  <Text style={styles.previewValue}>
                    {formatRupees(liveItemPreviewPaise)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.modalActions}>
                <PrimaryButton
                  label={t('common.cancel')}
                  variant="outline"
                  onPress={() => setShowItemModal(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label={t('common.save')}
                  icon="checkmark-outline"
                  onPress={handleSaveItem}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Market Rates Modal */}
      <Modal
        visible={showRatesModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowRatesModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('trips.enterMarketRates')}</Text>
              <TouchableOpacity
                onPress={() => setShowRatesModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.rateHint}>{t('trips.marketRateHint')}</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {detail.summary.byVegetable.map((v) => (
                <View key={v.vegetableId} style={styles.rateRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rateVegName}>{v.vegetableName}</Text>
                    <Text style={styles.rateVegCrates}>
                      {v.totalCrates} {t('trips.crates')}
                    </Text>
                  </View>
                  <TextInput
                    style={styles.rateInput}
                    value={marketRateInputs[v.vegetableId] ?? ''}
                    onChangeText={(txt) =>
                      setMarketRateInputs((prev) => ({ ...prev, [v.vegetableId]: txt }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="₹ / crate"
                    placeholderTextColor={Colors.textDisabled}
                  />
                </View>
              ))}

              <View style={styles.modalActions}>
                <PrimaryButton
                  label={t('common.cancel')}
                  variant="outline"
                  onPress={() => setShowRatesModal(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  label={t('trips.applyRates')}
                  icon="checkmark-done-outline"
                  onPress={handleApplyRates}
                  style={{ flex: 1.4 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  emptyWrap: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg, justifyContent: 'center' },
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  headerActions: { flexDirection: 'row', gap: Spacing.xs },
  headerIconBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  heroTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 4,
  },
  heroStatusPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  heroStatusText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  heroMetrics: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
  },
  heroMetricBox: { flex: 1, alignItems: 'center' },
  heroMetricVal: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroMetricLbl: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 4 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  statusFlowRow: {
    flexDirection: 'row',
    gap: 6,
  },
  statusStep: {
    flex: 1,
    minHeight: 38,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  statusStepActive: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primary,
  },
  statusStepText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  statusStepTextActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  itemFarmer: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  itemSub: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  itemRight: { alignItems: 'flex-end' },
  itemAmount: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  itemIcons: { flexDirection: 'row', gap: Spacing.xs, marginTop: 4 },
  miniIconBtn: { padding: 4 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  summaryName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
  },
  summaryMeta: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  modalTitle: {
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
  quickAddLink: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  quickFarmerBox: {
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
  chipRow: {
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  pickChip: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pickChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
  },
  pickChipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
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
  previewBanner: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primarySurface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.primaryDark,
    fontWeight: Typography.weights.semibold,
  },
  previewValue: {
    fontSize: Typography.sizes.lg,
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  rateHint: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: Spacing.md,
  },
  rateVegName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  rateVegCrates: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  rateInput: {
    width: 120,
    minHeight: TouchTarget,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.sizes.md,
    color: Colors.text,
    textAlign: 'right',
  },
});
