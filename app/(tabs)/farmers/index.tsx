import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';
import { formatDate, formatRupees, todayIso } from '@/utils/formatters';
import {
  EmptyStateCard,
  PrimaryButton,
  SearchBar,
  SelectDropdown,
  type DropdownOption,
} from '@/components';
import {
  createFarmer,
  listFarmersWithBalance,
  listUniqueVillages,
  type FarmerInput,
  type FarmerWithBalance,
} from '@/features/farmers/farmersRepo';
import { FarmerFormModal } from '@/features/farmers/FarmerFormModal';
import {
  createTrip,
  listTrips,
  type TripListItem,
} from '@/features/trips/tripsRepo';
import { TripFormModal, type TripFormValues } from '@/features/trips/TripFormModal';
import { GiveAdvanceModal } from '@/features/money/GiveAdvanceModal';
import { DistributeSaplingModal } from '@/features/plants/DistributeSaplingModal';
import { getBusinessProfile } from '@/features/settings/settingsRepo';

type BalanceFilter = 'all' | 'payable' | 'advanceDue';

export default function FarmersHomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [businessName, setBusinessName] = useState('');
  const [farmersList, setFarmersList] = useState<FarmerWithBalance[]>([]);
  const [villages, setVillages] = useState<string[]>([]);
  const [recentTrips, setRecentTrips] = useState<TripListItem[]>([]);
  const [todaysTripsCount, setTodaysTripsCount] = useState(0);
  const [activeCratesCount, setActiveCratesCount] = useState(0);
  const [remainingPlantPaise, setRemainingPlantPaise] = useState(0);
  const [remainingAdvancePaise, setRemainingAdvancePaise] = useState(0);

  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('all');

  // Quick action modals directly accessible from Home
  const [showAddFarmer, setShowAddFarmer] = useState(false);
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [showAdvance, setShowAdvance] = useState(false);
  const [showSapling, setShowSapling] = useState(false);

  const loadData = useCallback(() => {
    setBusinessName(getBusinessProfile().name);
    const farmers = listFarmersWithBalance();
    setFarmersList(farmers);
    setVillages(listUniqueVillages());
    const allTrips = listTrips('all');
    const today = todayIso();
    const activeTrips = allTrips.filter((tr) => tr.status !== 'settled');
    setTodaysTripsCount(allTrips.filter((tr) => tr.tripDate === today).length);
    setActiveCratesCount(activeTrips.reduce((sum, tr) => sum + tr.totalCrates, 0));
    setRemainingPlantPaise(
      farmers.reduce((sum, f) => sum + f.balance.remainingSaplingDuePaise, 0),
    );
    setRemainingAdvancePaise(
      farmers.reduce((sum, f) => sum + f.balance.remainingAdvancePaise, 0),
    );
    setRecentTrips(allTrips.slice(0, 3));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const villageOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: t('farmers.allVillages') },
      ...villages.map((v) => ({ value: v, label: v })),
    ],
    [villages, t],
  );

  const balanceOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: t('common.all') },
      { value: 'payable', label: t('farmers.balanceDue') },
      { value: 'advanceDue', label: t('farmers.advanceDue') },
    ],
    [t],
  );

  const filteredFarmers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return farmersList.filter((f) => {
      if (q) {
        const match =
          f.name.toLowerCase().includes(q) ||
          f.village.toLowerCase().includes(q) ||
          f.phone.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (villageFilter !== 'all' && f.village.trim() !== villageFilter) {
        return false;
      }
      if (balanceFilter === 'payable' && f.balance.netBalancePaise <= 0) {
        return false;
      }
      if (balanceFilter === 'advanceDue' && f.balance.netBalancePaise >= 0) {
        return false;
      }
      return true;
    });
  }, [farmersList, search, villageFilter, balanceFilter]);

  const handleCreateFarmer = (values: FarmerInput) => {
    const newId = createFarmer(values);
    setShowAddFarmer(false);
    loadData();
    router.push({ pathname: '/farmers/[id]', params: { id: newId } });
  };

  const handleCreateTrip = (values: TripFormValues) => {
    const newId = createTrip(values);
    setShowNewTrip(false);
    loadData();
    router.push({ pathname: '/trips/[id]', params: { id: newId } });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Royal Blue Hero Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {businessName || t('home.greeting')}
              </Text>
              <Text style={styles.heroSubtitle}>
                {formatDate(new Date())} · {t('home.subtitle')}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.heroBadge}
              onPress={() => router.push('/(tabs)/settings')}
              activeOpacity={0.75}
            >
              <Ionicons name="settings-outline" size={20} color={Colors.textInverse} />
            </TouchableOpacity>
          </View>

          <View style={styles.heroGrid}>
            <View style={styles.heroRow}>
              <View style={styles.heroCompactCard}>
                <Text style={styles.heroVal} numberOfLines={1} adjustsFontSizeToFit>
                  {farmersList.length}
                </Text>
                <Text style={styles.heroLbl} numberOfLines={1}>
                  {t('home.totalFarmers')}
                </Text>
              </View>
              <View style={styles.heroCompactCard}>
                <Text style={styles.heroVal} numberOfLines={1} adjustsFontSizeToFit>
                  {todaysTripsCount}
                </Text>
                <Text style={styles.heroLbl} numberOfLines={1}>
                  {t('home.todaysTrips')}
                </Text>
              </View>
              <View style={styles.heroCompactCard}>
                <Text style={styles.heroVal} numberOfLines={1} adjustsFontSizeToFit>
                  {activeCratesCount}
                </Text>
                <Text style={styles.heroLbl} numberOfLines={1}>
                  {t('home.activeCrates')}
                </Text>
              </View>
            </View>

            <View style={styles.heroRow}>
              <View style={styles.heroStatCard}>
                <View style={styles.heroStatIcon}>
                  <Ionicons name="leaf" size={18} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroVal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatRupees(remainingPlantPaise)}
                  </Text>
                  <Text style={styles.heroLbl} numberOfLines={1}>
                    {t('home.remainingPlantAmount')}
                  </Text>
                </View>
              </View>
              <View style={styles.heroStatCard}>
                <View style={styles.heroStatIcon}>
                  <Ionicons name="cash" size={18} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroVal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatRupees(remainingAdvancePaise)}
                  </Text>
                  <Text style={styles.heroLbl} numberOfLines={1}>
                    {t('home.remainingAdvanceAmount')}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
        <View style={styles.actionsGrid}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => setShowAddFarmer(true)}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="person-add-outline" size={22} color={Colors.primary} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {t('farmers.addFarmer')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => setShowNewTrip(true)}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="car-outline" size={22} color={Colors.primary} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {t('trips.addTrip')}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => setShowAdvance(true)}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="cash-outline" size={22} color={Colors.primary} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {t('money.giveAdvance')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => setShowSapling(true)}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconWrap}>
                <Ionicons name="leaf-outline" size={22} color={Colors.primary} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={2}>
                {t('plants.distribute')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Trips */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>{t('home.recentTrips')}</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/trips')}>
            <Text style={styles.viewAllLink}>{t('home.viewAll')} ›</Text>
          </TouchableOpacity>
        </View>

        {recentTrips.length === 0 ? (
          <TouchableOpacity
            style={styles.emptyTripBanner}
            onPress={() => setShowNewTrip(true)}
            activeOpacity={0.75}
          >
            <Ionicons name="car-outline" size={22} color={Colors.primary} />
            <Text style={styles.emptyTripText}>{t('home.noRecentTrips')}</Text>
            <Ionicons name="add-circle" size={22} color={Colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.recentList}>
            {recentTrips.map((trip) => (
              <TouchableOpacity
                key={trip.id}
                style={styles.recentTripCard}
                activeOpacity={0.75}
                onPress={() =>
                  router.push({ pathname: '/trips/[id]', params: { id: trip.id } })
                }
              >
                <View style={styles.recentIcon}>
                  <Ionicons name="car" size={20} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recentDest} numberOfLines={1}>
                    {trip.destination || trip.vehicleNo || t('trips.title')}
                  </Text>
                  <Text style={styles.recentMeta}>
                    {formatDate(trip.tripDate)} · {trip.totalCrates} {t('trips.crates')}
                    {trip.vehicleNo ? ` · ${trip.vehicleNo}` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Farmers Directory Section */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>
            {t('farmers.title')} ({filteredFarmers.length})
          </Text>
          <PrimaryButton
            label={t('farmers.addFarmer')}
            icon="add"
            onPress={() => setShowAddFarmer(true)}
            style={styles.smallAddBtn}
          />
        </View>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('farmers.search')}
        />

        {/* Dropdown Filters */}
        <View style={styles.dropdownFiltersRow}>
          <View style={{ flex: 1 }}>
            <SelectDropdown
              placeholder={t('farmers.filterVillage')}
              options={villageOptions}
              selectedValue={villageFilter}
              onSelect={setVillageFilter}
              searchable={villages.length > 5}
              searchPlaceholder={t('farmers.village')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SelectDropdown
              placeholder={t('farmers.filterBalance')}
              options={balanceOptions}
              selectedValue={balanceFilter}
              onSelect={(v) => setBalanceFilter(v as BalanceFilter)}
              searchable={false}
            />
          </View>
        </View>

        {filteredFarmers.length === 0 ? (
          <EmptyStateCard
            icon="people-outline"
            title={t('farmers.noFarmers')}
            subtitle={t('farmers.addFirst')}
            actionLabel={t('farmers.addFarmer')}
            onAction={() => setShowAddFarmer(true)}
          />
        ) : (
          <View style={styles.list}>
            {filteredFarmers.map((farmer) => {
              const net = farmer.balance.netBalancePaise;
              const pillBg =
                net > 0
                  ? Colors.successSurface
                  : net < 0
                    ? Colors.warningSurface
                    : '#F1F5F9';
              const pillText =
                net > 0
                  ? Colors.success
                  : net < 0
                    ? Colors.warning
                    : Colors.textSecondary;
              const statusLabel =
                net > 0
                  ? `${t('farmers.weOwe')} ${formatRupees(net)}`
                  : net < 0
                    ? `${t('farmers.farmerOwes')} ${formatRupees(Math.abs(net))}`
                    : t('farmers.settled');

              return (
                <TouchableOpacity
                  key={farmer.id}
                  style={styles.farmerCard}
                  activeOpacity={0.75}
                  onPress={() =>
                    router.push({ pathname: '/farmers/[id]', params: { id: farmer.id } })
                  }
                >
                  {farmer.photoPath ? (
                    <Image source={{ uri: farmer.photoPath }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <Text style={styles.avatarInitial}>
                        {farmer.name.trim().charAt(0).toUpperCase() || '?'}
                      </Text>
                    </View>
                  )}

                  <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                    <Text style={styles.farmerName} numberOfLines={1}>
                      {farmer.name}
                    </Text>
                    <Text style={styles.farmerMeta} numberOfLines={1}>
                      {[farmer.village, farmer.phone].filter(Boolean).join('  ·  ') || '—'}
                    </Text>
                  </View>

                  <View style={styles.farmerRight}>
                    <View style={[styles.balancePill, { backgroundColor: pillBg }]}>
                      <Text
                        style={[styles.balanceText, { color: pillText }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                      >
                        {statusLabel}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modals */}
      <FarmerFormModal
        visible={showAddFarmer}
        title={t('farmers.addFarmer')}
        onClose={() => setShowAddFarmer(false)}
        onSubmit={handleCreateFarmer}
      />

      <TripFormModal
        visible={showNewTrip}
        title={t('trips.addTrip')}
        onClose={() => setShowNewTrip(false)}
        onSubmit={handleCreateTrip}
      />

      <GiveAdvanceModal
        visible={showAdvance}
        onClose={() => setShowAdvance(false)}
        onSaved={loadData}
      />

      <DistributeSaplingModal
        visible={showSapling}
        onClose={() => setShowSapling(false)}
        onSaved={loadData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  heroTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  heroBadge: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroGrid: {
    gap: Spacing.sm,
  },
  heroRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  heroCompactCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
  },
  heroStatCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
  },
  heroStatIcon: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroVal: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroLbl: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  viewAllLink: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  smallAddBtn: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
  },
  actionsGrid: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 84,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  actionLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  emptyTripBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.primaryMuted,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  emptyTripText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.primaryDark,
    fontWeight: Typography.weights.medium,
  },
  recentList: {
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  recentTripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  recentIcon: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentDest: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  recentMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  dropdownFiltersRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  list: { gap: Spacing.sm },
  farmerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 72,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.full,
  },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  farmerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  farmerMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  farmerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balancePill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    maxWidth: 136,
  },
  balanceText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
});
