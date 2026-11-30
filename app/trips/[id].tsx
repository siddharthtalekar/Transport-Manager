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
import { useLocalSearchParams, useRouter, Stack, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import {
  EmptyStateCard,
  PrimaryButton,
  SelectDropdown,
  type DropdownOption,
} from '@/components';
import { formatDate, formatRupees, rupeesToPaise } from '@/utils/formatters';
import {
  addTripItem,
  applyMarketRates,
  applyTripBhada,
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
  computeQualityAmountPaise,
} from '@/features/trips/tripCalculations';
import { shareTripAsPdf, shareTripAsText } from '@/features/trips/tripShare';
import { TripFormModal, type TripFormValues } from '@/features/trips/TripFormModal';

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const lang = i18n.language || 'en';

  const [detail, setDetail] = useState<TripDetail | null>(null);
  const [farmersList, setFarmersList] = useState<FarmerOption[]>([]);
  const [vegetablesList, setVegetablesList] = useState<VegetableOption[]>([]);

  // Modals
  const [showEditTrip, setShowEditTrip] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<TripItemView | null>(null);
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [showBhadaModal, setShowBhadaModal] = useState(false);

  // Item form state
  const [selectedFarmerId, setSelectedFarmerId] = useState('');
  const [selectedVegId, setSelectedVegId] = useState('');
  const [bigCratesText, setBigCratesText] = useState('');
  const [smallCratesText, setSmallCratesText] = useState('');
  const [rateText, setRateText] = useState('');
  const [smallRateText, setSmallRateText] = useState('');
  const [bhadaRateText, setBhadaRateText] = useState('');

  // Quick-add farmer inline state
  const [showQuickFarmer, setShowQuickFarmer] = useState(false);
  const [qfName, setQfName] = useState('');
  const [qfVillage, setQfVillage] = useState('');
  const [qfPhone, setQfPhone] = useState('');

  // Market rates state & bulk bhada state
  const [marketRateInputs, setMarketRateInputs] = useState<
    Record<string, { big: string; small: string }>
  >({});
  const [bulkBhadaText, setBulkBhadaText] = useState('');

  const refresh = useCallback(() => {
    if (!id) return;
    setDetail(getTripDetail(id, lang));
    setFarmersList(listActiveFarmers());
    setVegetablesList(listActiveVegetables());
  }, [id, lang]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const farmerOptions: DropdownOption[] = useMemo(
    () =>
      farmersList.map((f) => ({
        value: f.id,
        label: f.name,
        subtitle: [f.village, f.phone].filter(Boolean).join(' · ') || undefined,
      })),
    [farmersList],
  );

  const vegetableOptions: DropdownOption[] = useMemo(
    () =>
      vegetablesList.map((v) => ({
        value: v.id,
        label: getLocalizedVegetableName(v, lang),
        subtitle: v.nameEn !== getLocalizedVegetableName(v, lang) ? v.nameEn : undefined,
      })),
    [vegetablesList, lang],
  );

  const isEnded = detail?.status === 'settled';

  const openAddItem = () => {
    if (isEnded) return;
    setEditingItem(null);
    setSelectedFarmerId(farmersList[0]?.id ?? '');
    setSelectedVegId(vegetablesList[0]?.id ?? '');
    setBigCratesText('');
    setSmallCratesText('');
    setRateText('');
    setSmallRateText('');
    setBhadaRateText(
      detail?.defaultBhadaPerCratePaise
        ? String(detail.defaultBhadaPerCratePaise / 100)
        : '',
    );
    setShowQuickFarmer(false);
    setShowItemModal(true);
  };

  const openEditItem = (item: TripItemView) => {
    if (isEnded) return;
    setEditingItem(item);
    setSelectedFarmerId(item.farmerId);
    setSelectedVegId(item.vegetableId);
    const big = item.bigCrates > 0 || item.smallCrates > 0 ? item.bigCrates : item.crates;
    setBigCratesText(big > 0 ? String(big) : '');
    setSmallCratesText(item.smallCrates > 0 ? String(item.smallCrates) : '');
    setRateText(item.ratePerCratePaise > 0 ? String(item.ratePerCratePaise / 100) : '');
    setSmallRateText(
      item.smallRatePerCratePaise > 0 ? String(item.smallRatePerCratePaise / 100) : '',
    );
    setBhadaRateText(item.bhadaPerCratePaise > 0 ? String(item.bhadaPerCratePaise / 100) : '');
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
    const big = bigCratesText.trim() ? parseInt(bigCratesText.trim(), 10) : 0;
    const small = smallCratesText.trim() ? parseInt(smallCratesText.trim(), 10) : 0;
    if (isNaN(big) || isNaN(small) || big < 0 || small < 0 || big + small <= 0) {
      Alert.alert(t('common.error'), t('trips.invalidCrates'));
      return;
    }
    const parsedRate = rateText.trim() ? rupeesToPaise(rateText.trim()) : 0;
    const ratePerCratePaise = isNaN(parsedRate) || parsedRate < 0 ? 0 : parsedRate;
    const parsedSmallRate = smallRateText.trim() ? rupeesToPaise(smallRateText.trim()) : 0;
    const smallRatePerCratePaise =
      isNaN(parsedSmallRate) || parsedSmallRate < 0 ? 0 : parsedSmallRate;
    const parsedBhada = bhadaRateText.trim() ? rupeesToPaise(bhadaRateText.trim()) : 0;
    const bhadaPerCratePaise = isNaN(parsedBhada) || parsedBhada < 0 ? 0 : parsedBhada;

    if (editingItem) {
      updateTripItem(editingItem.id, {
        farmerId: selectedFarmerId,
        vegetableId: selectedVegId,
        bigCrates: big,
        smallCrates: small,
        ratePerCratePaise,
        smallRatePerCratePaise,
        bhadaPerCratePaise,
      });
    } else {
      addTripItem({
        tripId: id,
        farmerId: selectedFarmerId,
        vegetableId: selectedVegId,
        bigCrates: big,
        smallCrates: small,
        ratePerCratePaise,
        smallRatePerCratePaise,
        bhadaPerCratePaise,
      });
    }
    setShowItemModal(false);
    refresh();
  };

  const handleDeleteItem = (item: TripItemView) => {
    if (isEnded) return;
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
    const initial: Record<string, { big: string; small: string }> = {};
    for (const v of detail.summary.byVegetable) {
      const sampleItem = detail.items.find((i) => i.vegetableId === v.vegetableId);
      initial[v.vegetableId] = {
        big:
          sampleItem && sampleItem.ratePerCratePaise > 0
            ? String(sampleItem.ratePerCratePaise / 100)
            : '',
        small:
          sampleItem && sampleItem.smallRatePerCratePaise > 0
            ? String(sampleItem.smallRatePerCratePaise / 100)
            : '',
      };
    }
    setMarketRateInputs(initial);
    setShowRatesModal(true);
  };

  const handleApplyRates = () => {
    if (!id) return;
    const ratesPaise: Record<string, { bigRatePaise: number; smallRatePaise: number }> = {};
    for (const [vegId, val] of Object.entries(marketRateInputs)) {
      const bigP = val.big.trim() ? rupeesToPaise(val.big.trim()) : 0;
      const smallP = val.small.trim() ? rupeesToPaise(val.small.trim()) : 0;
      ratesPaise[vegId] = {
        bigRatePaise: isNaN(bigP) || bigP < 0 ? 0 : bigP,
        smallRatePaise: isNaN(smallP) || smallP < 0 ? 0 : smallP,
      };
    }
    applyMarketRates(id, ratesPaise);
    setShowRatesModal(false);
    refresh();
  };

  const handleEndTrip = () => {
    if (!id) return;
    Alert.alert(t('trips.endTrip'), t('trips.endTripConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('trips.endTrip'),
        style: 'destructive',
        onPress: () => {
          updateTripStatus(id, 'settled');
          refresh();
        },
      },
    ]);
  };

  const handleApplyBulkBhada = () => {
    if (!id) return;
    const paise = bulkBhadaText.trim() ? rupeesToPaise(bulkBhadaText.trim()) : 0;
    const safePaise = isNaN(paise) || paise < 0 ? 0 : paise;
    applyTripBhada(id, safePaise);
    setShowBhadaModal(false);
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
    const big = bigCratesText.trim() ? parseInt(bigCratesText.trim(), 10) : 0;
    const small = smallCratesText.trim() ? parseInt(smallCratesText.trim(), 10) : 0;
    const bigR = rateText.trim() ? rupeesToPaise(rateText.trim()) : 0;
    const smallR = smallRateText.trim() ? rupeesToPaise(smallRateText.trim()) : 0;
    if (isNaN(big) || isNaN(small) || big < 0 || small < 0 || big + small <= 0) return 0;
    return computeQualityAmountPaise(
      big,
      isNaN(bigR) || bigR < 0 ? 0 : bigR,
      small,
      isNaN(smallR) || smallR < 0 ? 0 : smallR,
    );
  }, [bigCratesText, smallCratesText, rateText, smallRateText]);

  const liveBhadaPreviewPaise = useMemo(() => {
    const big = bigCratesText.trim() ? parseInt(bigCratesText.trim(), 10) : 0;
    const small = smallCratesText.trim() ? parseInt(smallCratesText.trim(), 10) : 0;
    const total = (isNaN(big) ? 0 : Math.max(0, big)) + (isNaN(small) ? 0 : Math.max(0, small));
    const rate = bhadaRateText.trim() ? rupeesToPaise(bhadaRateText.trim()) : 0;
    if (total <= 0 || isNaN(rate) || rate < 0) return 0;
    return computeItemAmountPaise(total, rate);
  }, [bigCratesText, smallCratesText, bhadaRateText]);

  if (!detail) {
    return (
      <View style={styles.emptyWrap}>
        <Stack.Screen options={{ title: t('trips.tripDetails') }} />
        <EmptyStateCard icon="alert-circle-outline" title={t('trips.noTrips')} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: detail.destination || detail.vehicleNo || t('trips.tripDetails'),
          headerRight: () => (
            <View style={styles.headerActions}>
              {!isEnded ? (
                <TouchableOpacity onPress={() => setShowEditTrip(true)} style={styles.headerIconBtn}>
                  <Ionicons name="create-outline" size={22} color={Colors.primary} />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={handleDeleteTrip} style={styles.headerIconBtn}>
                <Ionicons name="trash-outline" size={22} color={Colors.danger} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, Spacing.xl) + Spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Compact Royal Blue Trip Header */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {detail.destination || t('trips.tripDetails')}
              </Text>
              <Text style={styles.heroMeta}>
                {formatDate(detail.tripDate)}
                {detail.vehicleNo ? `  ·  ${detail.vehicleNo}` : ''}
              </Text>
            </View>
            {detail.status === 'settled' ? (
              <View style={styles.endedBadge}>
                <Text style={styles.endedBadgeText}>{t('trips.tripEnded')}</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.endTripBtn}
                onPress={handleEndTrip}
                activeOpacity={0.8}
              >
                <Ionicons name="stop-circle-outline" size={16} color={Colors.textInverse} />
                <Text style={styles.endTripBtnText}>{t('trips.endTrip')}</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.heroMetrics}>
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal}>{detail.summary.byFarmer.length}</Text>
              <Text style={styles.heroMetricLbl}>{t('trips.farmersCount')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal}>{detail.summary.totalCrates}</Text>
              <Text style={styles.heroMetricLbl}>{t('trips.totalCrates')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricBox}>
              <Text style={styles.heroMetricVal} numberOfLines={1} adjustsFontSizeToFit>
                {formatRupees(detail.summary.totalBhadaPaise)}
              </Text>
              <Text style={styles.heroMetricLbl}>{t('trips.totalBhada')}</Text>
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

        {/* FIRST SECTION: Farmers, Vegetable Type & Quantity List */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>
            {t('trips.items')} ({detail.items.length})
          </Text>
          {!isEnded ? (
            <PrimaryButton
              label={t('trips.addItem')}
              icon="add"
              onPress={openAddItem}
              style={styles.smallAddBtn}
            />
          ) : null}
        </View>

        {detail.items.length === 0 ? (
          <EmptyStateCard
            icon="cube-outline"
            title={t('trips.noItems')}
            subtitle={!isEnded ? t('trips.addFirstItem') : undefined}
            actionLabel={!isEnded ? t('trips.addItem') : undefined}
            onAction={!isEnded ? openAddItem : undefined}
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
                  <View style={styles.indexCircle}>
                    <Text style={styles.indexText}>{idx + 1}</Text>
                  </View>

                  <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                    <Text style={styles.itemFarmer} numberOfLines={1}>
                      {item.farmerName}
                      {item.farmerVillage ? ` (${item.farmerVillage})` : ''}
                    </Text>
                    <View style={styles.itemBadgesRow}>
                      <View style={styles.vegPill}>
                        <Text style={styles.vegPillText}>{vegName}</Text>
                      </View>
                      <View style={styles.cratePill}>
                        <Text style={styles.cratePillText}>
                          {item.smallCrates > 0
                            ? `${t('trips.bigCrates')}: ${item.bigCrates} · ${t('trips.smallCrates')}: ${item.smallCrates}`
                            : `${item.crates} ${t('trips.crates')}`}
                        </Text>
                      </View>
                      {item.bhadaPaise > 0 ? (
                        <View style={styles.bhadaPill}>
                          <Text style={styles.bhadaPillText}>
                            {t('trips.bhada')}: {formatRupees(item.bhadaPaise)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.itemRight}>
                    <Text style={styles.itemAmount}>
                      {item.amountPaise > 0 ? formatRupees(item.amountPaise) : '—'}
                    </Text>
                    {item.ratePerCratePaise > 0 ? (
                      <Text style={styles.itemRateSub}>
                        @{formatRupees(item.ratePerCratePaise)}
                      </Text>
                    ) : null}
                    {!isEnded ? (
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
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* OTHER INFO: Actions, Market Rates, Set Bhada, Share & Summaries */}
        {!isEnded && detail.items.length > 0 ? (
          <View style={styles.actionRow}>
            <PrimaryButton
              label={t('trips.enterMarketRates')}
              icon="pricetag-outline"
              onPress={openMarketRates}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              label={t('trips.setBhadaAll')}
              icon="cash-outline"
              variant="outline"
              onPress={() => {
                setBulkBhadaText(
                  detail?.defaultBhadaPerCratePaise
                    ? String(detail.defaultBhadaPerCratePaise / 100)
                    : '',
                );
                setShowBhadaModal(true);
              }}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}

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
          defaultBhadaPerCratePaise: detail.defaultBhadaPerCratePaise,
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
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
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
              {/* Proper Farmer Dropdown */}
              <SelectDropdown
                label={t('trips.selectFarmer')}
                placeholder={t('trips.selectFarmer')}
                options={farmerOptions}
                selectedValue={selectedFarmerId}
                onSelect={setSelectedFarmerId}
                searchPlaceholder={t('farmers.search')}
                quickAddLabel={`+ ${t('trips.quickAddFarmer')}`}
                onQuickAddPress={() => setShowQuickFarmer(true)}
              />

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

              {/* Proper Vegetable Dropdown */}
              <SelectDropdown
                label={t('trips.selectVegetable')}
                placeholder={t('trips.selectVegetable')}
                options={vegetableOptions}
                selectedValue={selectedVegId}
                onSelect={setSelectedVegId}
                searchPlaceholder={t('common.search')}
              />

              {/* Two Quality Crates: Big & Small */}
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{t('trips.bigCrates')}</Text>
                  <TextInput
                    style={styles.input}
                    value={bigCratesText}
                    onChangeText={setBigCratesText}
                    keyboardType="numeric"
                    placeholder="e.g. 20"
                    placeholderTextColor={Colors.textDisabled}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{t('trips.smallCrates')}</Text>
                  <TextInput
                    style={styles.input}
                    value={smallCratesText}
                    onChangeText={setSmallCratesText}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.textDisabled}
                  />
                </View>
              </View>

              {/* Optional Rates for Big & Small */}
              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{t('trips.bigRate')}</Text>
                  <TextInput
                    style={styles.input}
                    value={rateText}
                    onChangeText={setRateText}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 450"
                    placeholderTextColor={Colors.textDisabled}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{t('trips.smallRate')}</Text>
                  <TextInput
                    style={styles.input}
                    value={smallRateText}
                    onChangeText={setSmallRateText}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.textDisabled}
                  />
                </View>
              </View>

              {/* Optional Bhada per crate */}
              <Text style={styles.label}>{t('trips.bhadaPerCrate')}</Text>
              <TextInput
                style={styles.input}
                value={bhadaRateText}
                onChangeText={setBhadaRateText}
                keyboardType="decimal-pad"
                placeholder="e.g. 20"
                placeholderTextColor={Colors.textDisabled}
              />

              {liveItemPreviewPaise > 0 || liveBhadaPreviewPaise > 0 ? (
                <View style={styles.previewBanner}>
                  <View>
                    <Text style={styles.previewLabel}>{t('trips.amount')}</Text>
                    <Text style={styles.previewValue}>
                      {formatRupees(liveItemPreviewPaise)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.previewLabel}>{t('trips.bhada')}</Text>
                    <Text style={styles.previewValue}>
                      {formatRupees(liveBhadaPreviewPaise)}
                    </Text>
                  </View>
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
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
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
              {detail.summary.byVegetable.map((v) => {
                const hasSmall = detail.items.some(
                  (i) => i.vegetableId === v.vegetableId && i.smallCrates > 0,
                );
                return (
                  <View key={v.vegetableId} style={styles.rateRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rateVegName}>{v.vegetableName}</Text>
                      <Text style={styles.rateVegCrates}>
                        {v.totalCrates} {t('trips.crates')}
                      </Text>
                    </View>
                    <View style={{ gap: 6 }}>
                      <TextInput
                        style={styles.rateInput}
                        value={marketRateInputs[v.vegetableId]?.big ?? ''}
                        onChangeText={(txt) =>
                          setMarketRateInputs((prev) => ({
                            ...prev,
                            [v.vegetableId]: {
                              big: txt,
                              small: prev[v.vegetableId]?.small ?? '',
                            },
                          }))
                        }
                        keyboardType="decimal-pad"
                        placeholder={t('trips.bigRate')}
                        placeholderTextColor={Colors.textDisabled}
                      />
                      {hasSmall ? (
                        <TextInput
                          style={styles.rateInput}
                          value={marketRateInputs[v.vegetableId]?.small ?? ''}
                          onChangeText={(txt) =>
                            setMarketRateInputs((prev) => ({
                              ...prev,
                              [v.vegetableId]: {
                                big: prev[v.vegetableId]?.big ?? '',
                                small: txt,
                              },
                            }))
                          }
                          keyboardType="decimal-pad"
                          placeholder={t('trips.smallRate')}
                          placeholderTextColor={Colors.textDisabled}
                        />
                      ) : null}
                    </View>
                  </View>
                );
              })}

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

      {/* Bulk Set Bhada Modal */}
      <Modal
        visible={showBhadaModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowBhadaModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('trips.setBhadaAll')}</Text>
              <TouchableOpacity
                onPress={() => setShowBhadaModal(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.rateHint}>{t('trips.bhadaHint')}</Text>
            <Text style={styles.label}>{t('trips.bhadaPerCrate')}</Text>
            <TextInput
              style={styles.input}
              value={bulkBhadaText}
              onChangeText={setBulkBhadaText}
              keyboardType="decimal-pad"
              placeholder="e.g. 20"
              placeholderTextColor={Colors.textDisabled}
            />
            <View style={styles.modalActions}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={() => setShowBhadaModal(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label={t('common.save')}
                icon="checkmark-outline"
                onPress={handleApplyBulkBhada}
                style={{ flex: 1 }}
              />
            </View>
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
  headerIconBtn: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  endTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.danger,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.md,
    minHeight: 36,
  },
  endTripBtnText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  endedBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  endedBadgeText: {
    color: Colors.textInverse,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  row2: { flexDirection: 'row', gap: Spacing.sm },
  heroTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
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
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroMetricLbl: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 4 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  smallAddBtn: {
    minHeight: 38,
    paddingHorizontal: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  indexCircle: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  itemFarmer: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  itemBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  vegPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  vegPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  cratePill: {
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  cratePillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  bhadaPill: {
    backgroundColor: Colors.warningSurface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  bhadaPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.warning,
  },
  itemRight: { alignItems: 'flex-end', marginLeft: Spacing.sm },
  itemAmount: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  itemRateSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  itemIcons: { flexDirection: 'row', gap: Spacing.xs, marginTop: 4 },
  miniIconBtn: { padding: 4 },
  actionRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  statusFlowRow: { flexDirection: 'row', gap: 6 },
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
  statusStepActive: { backgroundColor: Colors.primarySurface, borderColor: Colors.primary },
  statusStepText: { fontSize: Typography.sizes.xs, color: Colors.textSecondary },
  statusStepTextActive: { color: Colors.primary, fontWeight: Typography.weights.bold },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  summaryName: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.medium, color: Colors.text },
  summaryMeta: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.primary },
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
  modalTitle: { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold, color: Colors.text },
  closeBtn: { minWidth: TouchTarget, minHeight: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  quickFarmerBox: {
    backgroundColor: Colors.primarySurface,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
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
  previewLabel: { fontSize: Typography.sizes.sm, color: Colors.primaryDark, fontWeight: Typography.weights.semibold },
  previewValue: { fontSize: Typography.sizes.lg, color: Colors.primary, fontWeight: Typography.weights.bold },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.lg, marginBottom: Spacing.sm },
  rateHint: { fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: Spacing.md,
  },
  rateVegName: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.semibold, color: Colors.text },
  rateVegCrates: { fontSize: Typography.sizes.xs, color: Colors.textSecondary },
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
