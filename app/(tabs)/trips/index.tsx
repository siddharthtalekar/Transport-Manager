import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';
import { EmptyStateCard, PrimaryButton, StatCard } from '@/components';
import { formatDate, formatRupees } from '@/utils/formatters';
import {
  createTrip,
  listTrips,
  type TripListItem,
} from '@/features/trips/tripsRepo';
import { TripFormModal, type TripFormValues } from '@/features/trips/TripFormModal';

export default function TripsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [tripsList, setTripsList] = useState<TripListItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadTrips = useCallback(() => {
    const data = listTrips('all');
    setTripsList(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTrips();
    }, [loadTrips]),
  );

  const handleCreateTrip = (values: TripFormValues) => {
    const newId = createTrip(values);
    setShowCreateModal(false);
    loadTrips();
    router.push({ pathname: '/trips/[id]', params: { id: newId } });
  };

  const totalCrates = tripsList.reduce((sum, item) => sum + item.totalCrates, 0);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsRow}>
          <StatCard
            label={t('trips.title')}
            value={String(tripsList.length)}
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
            {tripsList.map((trip) => (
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
                </View>

                  <View style={styles.cardBottom}>
                    <View style={styles.leftPills}>
                      <View style={styles.metricPill}>
                        <Ionicons name="cube-outline" size={16} color={Colors.primary} />
                        <Text style={styles.metricText}>
                          {trip.totalCrates} {t('trips.crates')}
                        </Text>
                      </View>
                      {trip.totalBhadaPaise > 0 ? (
                        <View style={styles.bhadaPill}>
                          <Text style={styles.bhadaPillText}>
                            {t('trips.bhada')}: {formatRupees(trip.totalBhadaPaise)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.cardRight}>
                      <Text style={styles.amountText}>
                        {formatRupees(trip.totalAmountPaise)}
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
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
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  leftPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
    marginRight: Spacing.sm,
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
  bhadaPill: {
    backgroundColor: Colors.warningSurface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  bhadaPillText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.warning,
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
