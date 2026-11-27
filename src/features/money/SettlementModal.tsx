import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton } from '@/components';
import { calcPartialPayment, calcSettlement } from '@/domain/money';
import { formatRupees, rupeesToPaise, todayIso } from '@/utils/formatters';
import {
  listFarmersWithBalance,
  type FarmerWithBalance,
} from '@/features/farmers/farmersRepo';
import { saveSettlementRecord, type PaymentMode } from './moneyRepo';

interface SettlementModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const MODES: PaymentMode[] = ['cash', 'upi', 'bank'];

export function SettlementModal({ visible, onClose, onSaved }: SettlementModalProps) {
  const { t } = useTranslation();
  const [farmersList, setFarmersList] = useState<FarmerWithBalance[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [transportText, setTransportText] = useState('');
  const [paidNowText, setPaidNowText] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');

  useEffect(() => {
    if (visible) {
      const list = listFarmersWithBalance();
      setFarmersList(list);
      const first = list[0];
      setSelectedId(first?.id ?? '');
      setTransportText('');
      setMode('cash');
      if (first) {
        const net = Math.max(0, first.balance.netBalancePaise);
        setPaidNowText(net > 0 ? String(net / 100) : '');
      } else {
        setPaidNowText('');
      }
    }
  }, [visible]);

  const selectedFarmer = useMemo(
    () => farmersList.find((f) => f.id === selectedId) ?? null,
    [farmersList, selectedId],
  );

  // Remaining advances & saplings after prior recoveries/settlements
  const vegAmountPaise = selectedFarmer?.balance.vegetableAmountPaise ?? 0;
  const advancesPaise = selectedFarmer?.balance.totalAdvancePaise ?? 0;
  const saplingDuesPaise = selectedFarmer?.balance.totalSaplingDuePaise ?? 0;
  const priorRecoveredPaise = selectedFarmer?.balance.totalRecoveredPaise ?? 0;
  const priorSettledPaise = selectedFarmer?.balance.totalSettledPaise ?? 0;

  const transportPaise = useMemo(() => {
    const p = transportText.trim() ? rupeesToPaise(transportText.trim()) : 0;
    return isNaN(p) || p < 0 ? 0 : p;
  }, [transportText]);

  const settlementResult = useMemo(() => {
    // Adjust vegAmount with prior recoveries and prior settlements so net reflects current open balance
    const effectiveVeg = Math.max(0, vegAmountPaise + priorRecoveredPaise - priorSettledPaise);
    return calcSettlement({
      vegAmountPaise: effectiveVeg,
      advancesPaise,
      saplingDuesPaise,
      transportPaise,
    });
  }, [vegAmountPaise, priorRecoveredPaise, priorSettledPaise, advancesPaise, saplingDuesPaise, transportPaise]);

  const paidNowPaise = useMemo(() => {
    const p = paidNowText.trim() ? rupeesToPaise(paidNowText.trim()) : 0;
    return isNaN(p) || p < 0 ? 0 : p;
  }, [paidNowText]);

  const partialResult = useMemo(() => {
    return calcPartialPayment(settlementResult.absoluteAmountPaise, paidNowPaise);
  }, [settlementResult.absoluteAmountPaise, paidNowPaise]);

  const handleSelectFarmer = (f: FarmerWithBalance) => {
    setSelectedId(f.id);
    const abs = Math.abs(f.balance.netBalancePaise);
    setPaidNowText(abs > 0 ? String(abs / 100) : '');
  };

  const handleConfirm = () => {
    if (!selectedFarmer) {
      Alert.alert(t('common.error'), t('money.selectFarmer'));
      return;
    }

    const today = todayIso();
    const status =
      partialResult.paidPaise === 0
        ? 'pending'
        : partialResult.fullySettled
          ? 'complete'
          : 'partial';

    saveSettlementRecord({
      farmerId: selectedFarmer.id,
      periodFrom: today,
      periodTo: today,
      vegAmountPaise,
      advanceDeductedPaise: advancesPaise,
      saplingDeductedPaise: saplingDuesPaise,
      transportPaise,
      netPaidPaise: partialResult.paidPaise,
      mode,
      payDate: today,
      status,
      paymentType: settlementResult.farmerOwes ? 'recovery' : 'settlement',
    });

    onSaved();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('money.settlement')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>{t('money.selectFarmer')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {farmersList.map((f) => {
                const active = selectedId === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => handleSelectFarmer(f)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {f.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {selectedFarmer ? (
              <>
                <View style={styles.breakdownCard}>
                  <View style={styles.bRow}>
                    <Text style={styles.bLabel}>{t('money.vegetableAmount')}</Text>
                    <Text style={styles.bVal}>{formatRupees(vegAmountPaise)}</Text>
                  </View>
                  <View style={styles.bRow}>
                    <Text style={styles.bLabel}>- {t('money.advancesDeducted')}</Text>
                    <Text style={[styles.bVal, { color: Colors.danger }]}>
                      {formatRupees(advancesPaise)}
                    </Text>
                  </View>
                  <View style={styles.bRow}>
                    <Text style={styles.bLabel}>- {t('money.saplingsDeducted')}</Text>
                    <Text style={[styles.bVal, { color: Colors.danger }]}>
                      {formatRupees(saplingDuesPaise)}
                    </Text>
                  </View>
                  <View style={styles.bRow}>
                    <Text style={styles.bLabel}>- {t('money.transportCharges')}</Text>
                    <Text style={[styles.bVal, { color: Colors.danger }]}>
                      {formatRupees(transportPaise)}
                    </Text>
                  </View>
                  <View style={[styles.bRow, styles.bTotalRow]}>
                    <Text style={styles.bTotalLabel}>
                      {settlementResult.farmerOwes
                        ? t('money.farmerOwesNote')
                        : t('money.netPayable')}
                    </Text>
                    <Text
                      style={[
                        styles.bTotalVal,
                        settlementResult.farmerOwes && { color: Colors.warning },
                      ]}
                    >
                      {formatRupees(settlementResult.absoluteAmountPaise)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.label}>{t('money.transportCharges')}</Text>
                <TextInput
                  style={styles.input}
                  value={transportText}
                  onChangeText={setTransportText}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textDisabled}
                />

                <Text style={styles.label}>{t('money.amountPaidNow')}</Text>
                <TextInput
                  style={styles.input}
                  value={paidNowText}
                  onChangeText={setPaidNowText}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textDisabled}
                />

                <View style={styles.carryBox}>
                  <Text style={styles.carryLabel}>
                    {partialResult.fullySettled
                      ? t('money.fullPayment')
                      : `${t('money.partialPayment')} · ${t('money.carryForward')}`}
                  </Text>
                  <Text style={styles.carryVal}>
                    {formatRupees(partialResult.carryForwardPaise)}
                  </Text>
                </View>

                <Text style={styles.label}>{t('money.mode')}</Text>
                <View style={styles.modeRow}>
                  {MODES.map((m) => {
                    const active = mode === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[styles.modeBtn, active && styles.modeBtnActive]}
                        onPress={() => setMode(m)}
                      >
                        <Text style={[styles.modeText, active && styles.modeTextActive]}>
                          {t(`money.modes.${m}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            <View style={styles.actions}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={onClose}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                label={t('money.confirmSettlement')}
                icon="checkmark-done-outline"
                onPress={handleConfirm}
                style={{ flex: 1.3 }}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  closeBtn: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  chipRow: { gap: Spacing.xs, paddingVertical: 4 },
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.sizes.sm, color: Colors.text },
  chipTextActive: { color: Colors.textInverse, fontWeight: Typography.weights.semibold },
  breakdownCard: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    gap: 6,
  },
  bRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bLabel: { fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  bVal: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.text },
  bTotalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    marginTop: 4,
  },
  bTotalLabel: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold, color: Colors.text, flex: 1 },
  bTotalVal: { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold, color: Colors.primary },
  input: {
    minHeight: TouchTarget,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  carryBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primarySurface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  carryLabel: { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.semibold, color: Colors.primaryDark },
  carryVal: { fontSize: Typography.sizes.md, fontWeight: Typography.weights.bold, color: Colors.primary },
  modeRow: { flexDirection: 'row', gap: Spacing.sm },
  modeBtn: {
    flex: 1,
    minHeight: TouchTarget,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: { backgroundColor: Colors.primarySurface, borderColor: Colors.primary },
  modeText: { fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  modeTextActive: { color: Colors.primary, fontWeight: Typography.weights.bold },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
});
