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
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';
import { formatDate, formatRupees } from '@/utils/formatters';
import {
  EmptyStateCard,
  PrimaryButton,
  SelectDropdown,
  StatCard,
  type DropdownOption,
} from '@/components';
import {
  getMoneyDashboard,
  listPaymentLedger,
  softDeletePayment,
  type LedgerEntry,
  type MoneyDashboard,
} from '@/features/money/moneyRepo';
import { listActiveFarmers, type FarmerOption } from '@/features/trips/tripsRepo';
import { GiveAdvanceModal } from '@/features/money/GiveAdvanceModal';
import { SettlementModal } from '@/features/money/SettlementModal';

export default function MoneyScreen() {
  const { t } = useTranslation();

  const [dashboard, setDashboard] = useState<MoneyDashboard>({
    totalAdvanceGivenPaise: 0,
    totalPendingRecoveryPaise: 0,
    totalPayablePaise: 0,
  });
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [farmers, setFarmers] = useState<FarmerOption[]>([]);
  const [farmerFilter, setFarmerFilter] = useState<string>('all');
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);

  const loadData = useCallback(() => {
    setDashboard(getMoneyDashboard());
    setFarmers(listActiveFarmers());
    setLedger(listPaymentLedger(farmerFilter));
  }, [farmerFilter]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const farmerFilterOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'all', label: t('common.all') },
      ...farmers.map((f) => ({
        value: f.id,
        label: f.name,
        subtitle: f.village || undefined,
      })),
    ],
    [farmers, t],
  );

  const handleDeletePayment = (entry: LedgerEntry) => {
    Alert.alert(t('common.delete'), `${entry.farmerName} — ${formatRupees(entry.amountPaise)}`, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          softDeletePayment(entry.id);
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
        <View style={styles.statsRow}>
          <StatCard
            label={t('money.totalAdvance')}
            value={formatRupees(dashboard.totalAdvanceGivenPaise)}
            icon="arrow-up-circle-outline"
            tone="primary"
          />
          <StatCard
            label={t('money.pendingRecovery')}
            value={formatRupees(dashboard.totalPendingRecoveryPaise)}
            icon="time-outline"
            tone="warning"
          />
        </View>

        <View style={styles.fullStatWrap}>
          <StatCard
            label={t('money.totalPayable')}
            value={formatRupees(dashboard.totalPayablePaise)}
            icon="wallet-outline"
            tone="success"
          />
        </View>

        <View style={styles.actionsRow}>
          <PrimaryButton
            label={t('money.giveAdvance')}
            icon="cash-outline"
            onPress={() => setShowAdvanceModal(true)}
            style={styles.actionBtn}
          />
          <PrimaryButton
            label={t('money.settlement')}
            icon="checkmark-done-outline"
            variant="outline"
            onPress={() => setShowSettleModal(true)}
            style={styles.actionBtn}
          />
        </View>

        <Text style={styles.sectionTitle}>{t('money.ledger')}</Text>
        <View style={styles.filterDropdownWrap}>
          <SelectDropdown
            placeholder={t('money.selectFarmer')}
            options={farmerFilterOptions}
            selectedValue={farmerFilter}
            onSelect={setFarmerFilter}
            searchPlaceholder={t('farmers.search')}
          />
        </View>

        {ledger.length === 0 ? (
          <EmptyStateCard
            icon="wallet-outline"
            title={t('money.noTransactions')}
            subtitle={t('money.settlement')}
            actionLabel={t('money.giveAdvance')}
            onAction={() => setShowAdvanceModal(true)}
          />
        ) : (
          <View style={styles.card}>
            {ledger.map((entry, idx) => {
              const isRecovery = entry.type === 'recovery';
              return (
                <View
                  key={entry.id}
                  style={[styles.ledgerRow, idx === ledger.length - 1 && styles.rowLast]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ledgerName}>
                      {entry.farmerName} · {t(`money.${entry.type}`)}
                    </Text>
                    <Text style={styles.ledgerMeta}>
                      {formatDate(entry.payDate)} · {t(`money.modes.${entry.mode}`)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </Text>
                  </View>
                  <View style={styles.ledgerRight}>
                    <Text
                      style={[
                        styles.ledgerAmount,
                        { color: isRecovery ? Colors.success : Colors.danger },
                      ]}
                    >
                      {isRecovery ? '+' : '-'}
                      {formatRupees(entry.amountPaise)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleDeletePayment(entry)}
                      style={{ padding: 4, marginTop: 2 }}
                    >
                      <Ionicons name="trash-outline" size={16} color={Colors.textDisabled} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <GiveAdvanceModal
        visible={showAdvanceModal}
        onClose={() => setShowAdvanceModal(false)}
        onSaved={loadData}
      />

      <SettlementModal
        visible={showSettleModal}
        onClose={() => setShowSettleModal(false)}
        onSaved={loadData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  fullStatWrap: { marginBottom: Spacing.md },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  actionBtn: { flex: 1 },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  filterDropdownWrap: { marginBottom: Spacing.md },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  ledgerName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  ledgerMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ledgerRight: { alignItems: 'flex-end' },
  ledgerAmount: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
  },
});
