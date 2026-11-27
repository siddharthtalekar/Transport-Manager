import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { EmptyStateCard, PrimaryButton, StatCard } from '@/components';
import { formatDate, formatRupees } from '@/utils/formatters';
import {
  createTrip,
  listTrips,
  type TripListItem,
} from '@/features/trips/tripsRepo';
import type { TripStatus } from '@/features/trips/tripCalculations';
import { TripFormModal, type TripFormValues } from '@/features/trips/TripFormModal';

type TripFilter = 'all' | TripStatus;

const STATUS_BADGE_STYLES: Record<TripStatus, { bg: string; text: string }> = {
  draft: { bg: '#F1F5F9', text: '#475569' },
  loaded: { bg: Colors.primarySurface, text: Colors.primary },
  sold: { bg: Colors.warningSurface, text: Colors.warning },
  settled: { bg: Colors.successSurface, text: Colors.success },
};

export default function TripsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<TripFilter>('all');
  const [tripsList, setTripsList] = useState<TripListItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadTrips = useCallback(() => {
    const data = listTrips(statusFilter);
    setTripsList(data);
  }, [statusFilter]);

  useFocusEffect(
    useCallback(() => {
      loadTrips();
    }, [loadTrips]),
  );

  const filters: { key: TripFilter; label: string }[] = [
    { key: 'all', label: t('common.all') },
    { key: 'draft', label: t('trips.status.draft') },
    { key: 'loaded', label: t('trips.status.loaded') },
    { key: 'sold', label: t('trips.status.sold') },
    { key: 'settled', label: t('trips.status.settled') },
  ];

  const handleCreateTrip = (values: TripFormValues) => {
    const newId = createTrip(values);
    setShowCreateModal(false);
    loadTrips();
    router.push({ pathname: '/trips/[id]', params: { id: newId } });
  };

  const totalCrates = tripsList.reduce((sum, item) => sum + item.totalCrates, 0);
  const activeCount = tripsList.filter((item) => item.status !== 'settled').length;

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsRow}>
          <StatCard
            label={t('home.activeTrips')}
            value={String(activeCount)}
            icon="car-outline"
            tone="primary"
          />
          <StatCard
            label={t('trips.totalCrates')}
            value={String(totalCrates)}
            icon="cube-outline"
            tone="success"
          />
        </View>

        <PrimaryButton
          label={t('trips.addTrip')}
          icon="add-circle-outline"
          onPress={() => setShowCreateModal(true)}
          style={styles.cta}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(f.key)}
                activeOpacity={0.75}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {tripsList.length === 0 ? (
          <EmptyStateCard
            icon="car-outline"
            title={t('trips.noTrips')}
            subtitle={t('trips.summary')}
            actionLabel={t('trips.addTrip')}
            onAction={() => setShowCreateModal(true)}
          />
        ) : (
          <View style={styles.list}>
            {tripsList.map((trip) => {
              const badge = STATUS_BADGE_STYLES[trip.status];
              return (
                <TouchableOpacity
                  key={trip.id}
                  style={styles.tripCard}
                  activeOpacity={0.75}
                  onPress={() =>
                    router.push({ pathname: '/trips/[id]', params: { id: trip.id } })
                  }
                >
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleWrap}>
                      <Text style={styles.destination} numberOfLines={1}>
                        {trip.destination || trip.vehicleNo || t('trips.title')}
                      </Text>
                      <Text style={styles.metaText}>
                        {formatDate(trip.tripDate)}
                        {trip.vehicleNo ? `  ·  ${trip.vehicleNo}` : ''}
                        {trip.driver ? `  ·  ${trip.driver}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusText, { color: badge.text }]}>
                        {t(`trips.status.${trip.status}`)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBottom}>
                    <View style={styles.metricPill}>
                      <Ionicons name="cube-outline" size={16} color={Colors.primary} />
                      <Text style={styles.metricText}>
                        {trip.totalCrates} {t('trips.crates')}
                      </Text>
                    </View>
                    <View style={styles.cardRight}>
                      <Text style={styles.amountText}>
                        {formatRupees(trip.totalAmountPaise)}
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <TripFormModal
        visible={showCreateModal}
        title={t('trips.addTrip')}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateTrip}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cta: {
    marginBottom: Spacing.md,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  chip: {
    minHeight: TouchTarget - 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  chipTextActive: {
    color: Colors.textInverse,
    fontWeight: Typography.weights.semibold,
  },
  list: {
    gap: Spacing.sm,
  },
  tripCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  cardTitleWrap: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  destination: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  metaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  metricText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  amountText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
});
