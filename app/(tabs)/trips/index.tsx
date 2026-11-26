import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { EmptyStateCard, PrimaryButton, StatCard } from '@/components';

type TripFilter = 'all' | 'draft' | 'loaded' | 'sold' | 'settled';

export default function TripsScreen() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<TripFilter>('all');

  const filters: { key: TripFilter; label: string }[] = [
    { key: 'all', label: t('common.all') },
    { key: 'draft', label: t('trips.status.draft') },
    { key: 'loaded', label: t('trips.status.loaded') },
    { key: 'sold', label: t('trips.status.sold') },
    { key: 'settled', label: t('trips.status.settled') },
  ];

  const handleNewTrip = () => {
    Alert.alert(t('trips.addTrip'), 'Trip creation will be enabled in Phase 5.');
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.statsRow}>
        <StatCard label={t('home.activeTrips')} value="0" icon="car-outline" tone="primary" />
        <StatCard label={t('trips.crates')} value="0" icon="cube-outline" tone="success" />
      </View>

      <PrimaryButton
        label={t('trips.addTrip')}
        icon="add-circle-outline"
        onPress={handleNewTrip}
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

      <EmptyStateCard
        icon="car-outline"
        title={t('trips.noTrips')}
        subtitle={t('trips.summary')}
        actionLabel={t('trips.addTrip')}
        onAction={handleNewTrip}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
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
});
