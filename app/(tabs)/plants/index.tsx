import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { formatDate, formatRupees } from '@/utils/formatters';
import {
  EmptyStateCard,
  PrimaryButton,
  SelectDropdown,
  type DropdownOption,
} from '@/components';
import {
  listSaplingDistributions,
  listSaplingTypes,
  softDeleteSaplingDistribution,
  type SaplingDistributionView,
  type SaplingTypeItem,
} from '@/features/plants/plantsRepo';
import { DistributeSaplingModal } from '@/features/plants/DistributeSaplingModal';

const MONTH_OPTIONS = [
  { value: '01', label: '01 · Jan' },
  { value: '02', label: '02 · Feb' },
  { value: '03', label: '03 · Mar' },
  { value: '04', label: '04 · Apr' },
  { value: '05', label: '05 · May' },
  { value: '06', label: '06 · Jun' },
  { value: '07', label: '07 · Jul' },
  { value: '08', label: '08 · Aug' },
  { value: '09', label: '09 · Sep' },
  { value: '10', label: '10 · Oct' },
  { value: '11', label: '11 · Nov' },
  { value: '12', label: '12 · Dec' },
] as const;

export default function PlantsScreen() {
  const { t } = useTranslation();
  const [types, setTypes] = useState<SaplingTypeItem[]>([]);
  const [distributions, setDistributions] = useState<SaplingDistributionView[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [showDistModal, setShowDistModal] = useState(false);

  const loadData = useCallback(() => {
    setTypes(listSaplingTypes());
    setDistributions(
      listSaplingDistributions({
        saplingTypeId: typeFilter === 'all' ? undefined : typeFilter,
      }),
    );
  }, [typeFilter]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const yearOptions: DropdownOption[] = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    for (const d of distributions) {
      const yr = d.distDate.slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    }
    const sorted = Array.from(years).sort((a, b) => b.localeCompare(a));
    return [
      { value: 'all', label: t('plants.allYears') },
      ...sorted.map((y) => ({ value: y, label: y })),
    ];
  }, [distributions, t]);

  const monthOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: t('plants.allMonths') },
      ...MONTH_OPTIONS.map((m) => ({ value: m.value, label: m.label })),
    ],
    [t],
  );

  const filteredDistributions = useMemo(() => {
    return distributions.filter((d) => {
      if (yearFilter !== 'all' && d.distDate.slice(0, 4) !== yearFilter) return false;
      if (monthFilter !== 'all' && d.distDate.slice(5, 7) !== monthFilter) return false;
      return true;
    });
  }, [distributions, yearFilter, monthFilter]);

  const handleDelete = (item: SaplingDistributionView) => {
    Alert.alert(t('common.delete'), `${item.farmerName} — ${item.saplingTypeName}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          softDeleteSaplingDistribution(item.id);
          loadData();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <PrimaryButton
          label={t('plants.distribute')}
          icon="leaf-outline"
          onPress={() => setShowDistModal(true)}
          style={styles.cta}
        />

        <Text style={styles.sectionTitle}>{t('plants.saplingType')}</Text>
        <View style={styles.card}>
          {types.map((item, idx) => (
            <View
              key={item.id}
              style={[styles.row, idx === types.length - 1 && styles.rowLast]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.leafBadge}>
                  <Ionicons name="leaf" size={18} color={Colors.primary} />
                </View>
                <Text style={styles.rowTitle}>{item.name}</Text>
              </View>
              <Text style={styles.pricePill}>{formatRupees(item.defaultPricePaise)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t('plants.history')}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            style={[styles.chip, typeFilter === 'all' && styles.chipActive]}
            onPress={() => setTypeFilter('all')}
          >
            <Text style={[styles.chipText, typeFilter === 'all' && styles.chipTextActive]}>
              {t('common.all')}
            </Text>
          </TouchableOpacity>
          {types.map((st) => {
            const active = typeFilter === st.id;
            return (
              <TouchableOpacity
                key={st.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setTypeFilter(st.id)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{st.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Year / Month Filter Dropdowns */}
        <View style={styles.dateFiltersRow}>
          <View style={{ flex: 1 }}>
            <SelectDropdown
              placeholder={t('plants.filterYear')}
              options={yearOptions}
              selectedValue={yearFilter}
              onSelect={setYearFilter}
              searchable={false}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SelectDropdown
              placeholder={t('plants.filterMonth')}
              options={monthOptions}
              selectedValue={monthFilter}
              onSelect={setMonthFilter}
              searchable={false}
            />
          </View>
        </View>

        {filteredDistributions.length === 0 ? (
          <EmptyStateCard
            icon="leaf-outline"
            title={t('plants.noDistributions')}
            actionLabel={t('plants.distribute')}
            onAction={() => setShowDistModal(true)}
          />
        ) : (
          <View style={styles.card}>
            {filteredDistributions.map((dist, idx) => (
              <View
                key={dist.id}
                style={[styles.distRow, idx === filteredDistributions.length - 1 && styles.rowLast]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.distFarmer}>
                    {dist.farmerName}
                    {dist.farmerVillage ? ` (${dist.farmerVillage})` : ''}
                  </Text>
                  <Text style={styles.distSub}>
                    {dist.saplingTypeName} × {dist.quantity} @{' '}
                    {formatRupees(dist.pricePerUnitPaise)} · {formatDate(dist.distDate)}
                  </Text>
                  {dist.paidInCash ? (
                    <Text style={styles.cashTag}>{t('money.modes.cash')}</Text>
                  ) : null}
                </View>
                <View style={styles.distRight}>
                  <Text style={styles.distAmount}>{formatRupees(dist.totalPaise)}</Text>
                  <TouchableOpacity
                    onPress={() => handleDelete(dist)}
                    style={{ padding: 4, marginTop: 4 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <DistributeSaplingModal
        visible={showDistModal}
        onClose={() => setShowDistModal(false)}
        onSaved={loadData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  cta: { marginBottom: Spacing.lg },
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
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  leafBadge: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
  },
  pricePill: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  filterRow: { gap: Spacing.xs, paddingBottom: Spacing.sm },
  dateFiltersRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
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
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  chipTextActive: { color: Colors.textInverse, fontWeight: Typography.weights.semibold },
  distRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  distFarmer: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  distSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  cashTag: {
    alignSelf: 'flex-start',
    marginTop: 4,
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.success,
    backgroundColor: Colors.successSurface,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
  },
  distRight: { alignItems: 'flex-end' },
  distAmount: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
});
