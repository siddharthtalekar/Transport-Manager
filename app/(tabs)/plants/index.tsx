import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';
import { formatRupees } from '@/utils/formatters';
import { EmptyStateCard, PrimaryButton } from '@/components';

const DEFAULT_SAPLINGS = [
  { id: 'sap-001', name: 'Tomato Sapling', pricePaise: 300 },
  { id: 'sap-002', name: 'Cabbage Sapling', pricePaise: 200 },
  { id: 'sap-003', name: 'Cauliflower Sapling', pricePaise: 250 },
  { id: 'sap-004', name: 'Brinjal Sapling', pricePaise: 200 },
];

export default function PlantsScreen() {
  const { t } = useTranslation();

  const handleDistribute = () => {
    Alert.alert(t('plants.distribute'), 'Sapling distribution will be enabled in Phase 4.');
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <PrimaryButton
        label={t('plants.distribute')}
        icon="leaf-outline"
        onPress={handleDistribute}
        style={styles.cta}
      />

      <Text style={styles.sectionTitle}>{t('plants.saplingType')}</Text>
      <View style={styles.card}>
        {DEFAULT_SAPLINGS.map((item, idx) => (
          <View
            key={item.id}
            style={[styles.row, idx === DEFAULT_SAPLINGS.length - 1 && styles.rowLast]}
          >
            <View style={styles.rowLeft}>
              <View style={styles.leafBadge}>
                <Ionicons name="leaf" size={18} color={Colors.primary} />
              </View>
              <Text style={styles.rowTitle}>{item.name}</Text>
            </View>
            <Text style={styles.pricePill}>{formatRupees(item.pricePaise)}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>{t('plants.history')}</Text>
      <EmptyStateCard
        icon="leaf-outline"
        title={t('plants.noDistributions')}
        actionLabel={t('plants.distribute')}
        onAction={handleDistribute}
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
  cta: {
    marginBottom: Spacing.lg,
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
  rowLast: {
    borderBottomWidth: 0,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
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
});
