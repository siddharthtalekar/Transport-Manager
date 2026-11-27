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
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { formatRupees } from '@/utils/formatters';
import { EmptyStateCard, PrimaryButton, SearchBar } from '@/components';
import {
  createFarmer,
  listFarmersWithBalance,
  listUniqueVillages,
  type FarmerInput,
  type FarmerWithBalance,
} from '@/features/farmers/farmersRepo';
import { FarmerFormModal } from '@/features/farmers/FarmerFormModal';
import { listTrips } from '@/features/trips/tripsRepo';

type BalanceFilter = 'all' | 'payable' | 'advanceDue';

export default function FarmersHomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const [farmersList, setFarmersList] = useState<FarmerWithBalance[]>([]);
  const [villages, setVillages] = useState<string[]>([]);
  const [activeTripsCount, setActiveTripsCount] = useState(0);
  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const loadData = useCallback(() => {
    setFarmersList(listFarmersWithBalance());
    setVillages(listUniqueVillages());
    const trips = listTrips('all');
    setActiveTripsCount(trips.filter((tr) => tr.status !== 'settled').length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const netPayableTotalPaise = useMemo(() => {
    return farmersList.reduce((sum, f) => sum + Math.max(0, f.balance.netBalancePaise), 0);
  }, [farmersList]);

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
    setShowAddModal(false);
    loadData();
    router.push({ pathname: '/farmers/[id]', params: { id: newId } });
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
            <View>
              <Text style={styles.heroTitle}>{t('home.greeting')}</Text>
              <Text style={styles.heroSubtitle}>{t('home.subtitle')}</Text>
            </View>
            <View style={styles.heroBadge}>
              <Ionicons name="shield-checkmark-outline" size={22} color={Colors.textInverse} />
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatBox}>
              <Text style={styles.heroStatValue}>{farmersList.length}</Text>
              <Text style={styles.heroStatLabel}>{t('home.totalFarmers')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStatBox}>
              <Text style={styles.heroStatValue}>{activeTripsCount}</Text>
              <Text style={styles.heroStatLabel}>{t('home.activeTrips')}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStatBox}>
              <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatRupees(netPayableTotalPaise)}
              </Text>
              <Text style={styles.heroStatLabel}>{t('home.pendingBalance')}</Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={styles.actionTile}
            onPress={() => setShowAddModal(true)}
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
            onPress={() => router.push('/(tabs)/trips')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Ionicons name="car-outline" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.actionLabel} numberOfLines={2}>
              {t('trips.addTrip')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionTile}
            onPress={() => router.push('/(tabs)/money')}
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
            onPress={() => router.push('/(tabs)/plants')}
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

        {/* Farmers Directory Section */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>{t('farmers.title')}</Text>
          <PrimaryButton
            label={t('farmers.addFarmer')}
            icon="add"
            onPress={() => setShowAddModal(true)}
            style={styles.smallAddBtn}
          />
        </View>

        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('farmers.search')}
        />

        {/* Balance filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'all', label: t('common.all') },
              { key: 'payable', label: t('farmers.balanceDue') },
              { key: 'advanceDue', label: t('farmers.advanceDue') },
            ] as const
          ).map((chip) => {
            const isActive = balanceFilter === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setBalanceFilter(chip.key)}
                activeOpacity={0.75}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {villages.map((v) => {
            const isActive = villageFilter === v;
            return (
              <TouchableOpacity
                key={v}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setVillageFilter(isActive ? 'all' : v)}
                activeOpacity={0.75}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>{v}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filteredFarmers.length === 0 ? (
          <EmptyStateCard
            icon="people-outline"
            title={t('farmers.noFarmers')}
            subtitle={t('farmers.addFirst')}
            actionLabel={t('farmers.addFarmer')}
            onAction={() => setShowAddModal(true)}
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
                      <Text style={[styles.balanceText, { color: pillText }]}>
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

      <FarmerFormModal
        visible={showAddModal}
        title={t('farmers.addFarmer')}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleCreateFarmer}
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
    marginBottom: Spacing.lg,
  },
  heroTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  heroBadge: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
  },
  heroStatBox: { flex: 1, alignItems: 'center' },
  heroStatValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroStatLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.primaryMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  heroDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 4,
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
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  smallAddBtn: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  actionTile: {
    width: '48.5%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 88,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  actionLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  filterChip: {
    minHeight: TouchTarget - 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  filterTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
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
  },
  balanceText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
});
