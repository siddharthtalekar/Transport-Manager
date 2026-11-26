import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { formatRupees } from '@/utils/formatters';
import { EmptyStateCard, PrimaryButton, SearchBar } from '@/components';

interface QuickAction {
  id: string;
  labelKey: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}

export default function FarmersHomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'village' | 'balance'>('all');

  const handleComingSoon = (feature: string) => {
    Alert.alert(feature, `${feature} will be enabled in the next phase.`);
  };

  const quickActions: QuickAction[] = [
    {
      id: 'add-farmer',
      labelKey: 'farmers.addFarmer',
      icon: 'person-add-outline',
      onPress: () => handleComingSoon(t('farmers.addFarmer')),
    },
    {
      id: 'new-trip',
      labelKey: 'trips.addTrip',
      icon: 'car-outline',
      onPress: () => router.push('/(tabs)/trips'),
    },
    {
      id: 'give-advance',
      labelKey: 'money.giveAdvance',
      icon: 'cash-outline',
      onPress: () => router.push('/(tabs)/money'),
    },
    {
      id: 'distribute-sapling',
      labelKey: 'plants.distribute',
      icon: 'leaf-outline',
      onPress: () => router.push('/(tabs)/plants'),
    },
  ];

  return (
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
            <Text style={styles.heroStatValue}>0</Text>
            <Text style={styles.heroStatLabel}>{t('home.totalFarmers')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStatBox}>
            <Text style={styles.heroStatValue}>0</Text>
            <Text style={styles.heroStatLabel}>{t('home.activeTrips')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStatBox}>
            <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupees(0)}
            </Text>
            <Text style={styles.heroStatLabel}>{t('home.pendingBalance')}</Text>
          </View>
        </View>
      </View>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
      <View style={styles.actionsGrid}>
        {quickActions.map((action) => (
          <TouchableOpacity
            key={action.id}
            style={styles.actionTile}
            onPress={action.onPress}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconWrap}>
              <Ionicons name={action.icon} size={22} color={Colors.primary} />
            </View>
            <Text style={styles.actionLabel} numberOfLines={2}>
              {t(action.labelKey)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Farmers Directory Section */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{t('farmers.title')}</Text>
        <PrimaryButton
          label={t('farmers.addFarmer')}
          icon="add"
          onPress={() => handleComingSoon(t('farmers.addFarmer'))}
          style={styles.smallAddBtn}
        />
      </View>

      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder={t('farmers.search')}
      />

      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: t('common.all') },
            { key: 'village', label: t('farmers.filterVillage') },
            { key: 'balance', label: t('farmers.filterBalance') },
          ] as const
        ).map((chip) => {
          const isActive = activeFilter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              style={[styles.filterChip, isActive && styles.filterChipActive]}
              onPress={() => setActiveFilter(chip.key)}
              activeOpacity={0.75}
            >
              <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <EmptyStateCard
        icon="people-outline"
        title={t('farmers.noFarmers')}
        subtitle={t('farmers.addFirst')}
        actionLabel={t('farmers.addFarmer')}
        onAction={() => handleComingSoon(t('farmers.addFarmer'))}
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
  heroStatBox: {
    flex: 1,
    alignItems: 'center',
  },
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
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
    flexWrap: 'wrap',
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
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primary,
  },
  filterText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  filterTextActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
});
