import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, Typography } from '@/theme';
import { formatRupees } from '@/utils/formatters';
import { EmptyStateCard, PrimaryButton, StatCard } from '@/components';

export default function MoneyScreen() {
  const { t } = useTranslation();

  const handleAction = (label: string) => {
    Alert.alert(label, `${label} will be enabled in Phase 6.`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.statsRow}>
        <StatCard
          label={t('money.totalAdvance')}
          value={formatRupees(0)}
          icon="arrow-up-circle-outline"
          tone="primary"
        />
        <StatCard
          label={t('money.pendingRecovery')}
          value={formatRupees(0)}
          icon="time-outline"
          tone="warning"
        />
      </View>

      <View style={styles.fullStatWrap}>
        <StatCard
          label={t('money.totalPayable')}
          value={formatRupees(0)}
          icon="wallet-outline"
          tone="success"
        />
      </View>

      <View style={styles.actionsRow}>
        <PrimaryButton
          label={t('money.giveAdvance')}
          icon="cash-outline"
          onPress={() => handleAction(t('money.giveAdvance'))}
          style={styles.actionBtn}
        />
        <PrimaryButton
          label={t('money.settlement')}
          icon="checkmark-done-outline"
          variant="outline"
          onPress={() => handleAction(t('money.settlement'))}
          style={styles.actionBtn}
        />
      </View>

      <Text style={styles.sectionTitle}>{t('money.ledger')}</Text>
      <EmptyStateCard
        icon="wallet-outline"
        title={t('money.noTransactions')}
        subtitle={t('money.settlement')}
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
    marginBottom: Spacing.sm,
  },
  fullStatWrap: {
    marginBottom: Spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  actionBtn: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
});
