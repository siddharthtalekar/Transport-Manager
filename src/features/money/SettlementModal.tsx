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
  Switch,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, TouchTarget, Typography } from '@/theme';
import { PrimaryButton, SelectDropdown, type DropdownOption } from '@/components';
import { calcPartialPayment, calcSettlement } from '@/domain/money';
import { formatRupees, rupeesToPaise, todayIso } from '@/utils/formatters';
import {
  listFarmersWithBalance,
  type FarmerWithBalance,
} from '@/features/farmers/farmersRepo';
import { saveSettlementRecord, type PaymentMode } from './moneyRepo';

interface SettlementModalProps {
  visible: boolean;
  initialFarmerId?: string;
  onClose: () => void;
  onSaved: () => void;
}

const MODES: PaymentMode[] = ['cash', 'upi', 'bank'];

export function SettlementModal({
  visible,
  initialFarmerId,
  onClose,
  onSaved,
}: SettlementModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [farmersList, setFarmersList] = useState<FarmerWithBalance[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [deductAdvances, setDeductAdvances] = useState(true);
  const [deductPlants, setDeductPlants] = useState(true);
  const [transportText, setTransportText] = useState('');
  const [paidNowText, setPaidNowText] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');

  useEffect(() => {
    if (visible) {
      const list = listFarmersWithBalance();
      setFarmersList(list);
      const target =
        (initialFarmerId ? list.find((f) => f.id === initialFarmerId) : undefined) ?? list[0];
      setSelectedId(target?.id ?? '');
      setDeductAdvances(true);
      setDeductPlants(true);
      setTransportText('');
      setMode('cash');
      if (target) {
        const abs = Math.abs(target.balance.netBalancePaise);
        setPaidNowText(abs > 0 ? String(abs / 100) : '');
      } else {
        setPaidNowText('');
      }
    }
  }, [visible, initialFarmerId]);

  const farmerOptions: DropdownOption[] = useMemo(
    () =>
      farmersList.map((f) => ({
        value: f.id,
        label: f.name,
        subtitle: `${f.village ? `${f.village} · ` : ''}${formatRupees(f.balance.netBalancePaise)}`,
      })),
    [farmersList],
  );

  const selectedFarmer = useMemo(
    () => farmersList.find((f) => f.id === selectedId) ?? null,
    [farmersList, selectedId],
  );

  const rawAdvancesPaise = selectedFarmer?.balance.remainingAdvancePaise ?? 0;
  const rawSaplingDuesPaise = selectedFarmer?.balance.remainingSaplingDuePaise ?? 0;
  const advancesPaise = deductAdvances ? rawAdvancesPaise : 0;
  const saplingDuesPaise = deductPlants ? rawSaplingDuesPaise : 0;
  const effectiveVeg = Math.max(
    0,
    (selectedFarmer?.balance.netBalancePaise ?? 0) + rawAdvancesPaise + rawSaplingDuesPaise,
  );

  const transportPaise = useMemo(() => {
    const p = transportText.trim() ? rupeesToPaise(transportText.trim()) : 0;
    return isNaN(p) || p < 0 ? 0 : p;
  }, [transportText]);

  const settlementResult = useMemo(() => {
    return calcSettlement({
      vegAmountPaise: effectiveVeg,
      advancesPaise,
      saplingDuesPaise,
      transportPaise,
    });
  }, [effectiveVeg, advancesPaise, saplingDuesPaise, transportPaise]);

  const paidNowPaise = useMemo(() => {
    const p = paidNowText.trim() ? rupeesToPaise(paidNowText.trim()) : 0;
    return isNaN(p) || p < 0 ? 0 : p;
  }, [paidNowText]);

  const partialResult = useMemo(() => {
    return calcPartialPayment(settlementResult.absoluteAmountPaise, paidNowPaise);
  }, [settlementResult.absoluteAmountPaise, paidNowPaise]);

  const handleSelectFarmer = (id: string) => {
    setSelectedId(id);
    const f = farmersList.find((item) => item.id === id);
    if (f) {
      const abs = Math.abs(f.balance.netBalancePaise);
      setPaidNowText(abs > 0 ? String(abs / 100) : '');
    }
  };

  const updateSuggestedPaid = (nextDeductAdv: boolean, nextDeductPlants: boolean) => {
    const nextAdv = nextDeductAdv ? rawAdvancesPaise : 0;
    const nextSap = nextDeductPlants ? rawSaplingDuesPaise : 0;
    const nextNet = Math.abs(effectiveVeg - nextAdv - nextSap - transportPaise);
    setPaidNowText(nextNet > 0 ? String(nextNet / 100) : '');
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

    const coveredPaise = settlementResult.farmerOwes
      ? effectiveVeg + partialResult.paidPaise
      : effectiveVeg;
    let remainingCover = Math.max(0, coveredPaise);
    const actualSaplingDeducted = Math.min(saplingDuesPaise, remainingCover);
    remainingCover -= actualSaplingDeducted;
    const actualAdvanceDeducted = Math.min(advancesPaise, remainingCover);

    saveSettlementRecord({
      farmerId: selectedFarmer.id,
      periodFrom: today,
      periodTo: today,
      vegAmountPaise: effectiveVeg,
      advanceDeductedPaise: actualAdvanceDeducted,
      saplingDeductedPaise: actualSaplingDeducted,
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
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('money.settlement')}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <SelectDropdown
              label={t('money.selectFarmer')}
              placeholder={t('money.selectFarmer')}
              options={farmerOptions}
              selectedValue={selectedId}
              onSelect={handleSelectFarmer}
              searchPlaceholder={t('farmers.search')}
            />

            {selectedFarmer ? (
              <>
                {/* Separate selection toggles for Cut Advances & Cut Plants Money */}
                <View style={styles.toggleCard}>
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleLabel}>{t('money.cutAdvances')}</Text>
                      <Text style={styles.toggleSub}>{formatRupees(rawAdvancesPaise)}</Text>
                    </View>
                    <Switch
                      value={deductAdvances}
                      onValueChange={(val) => {
                        setDeductAdvances(val);
                        updateSuggestedPaid(val, deductPlants);
                      }}
                      trackColor={{ false: Colors.border, true: Colors.primaryMuted }}
                      thumbColor={deductAdvances ? Colors.primary : '#F4F4F5'}
                    />
                  </View>

                  <View style={[styles.toggleRow, styles.toggleRowLast]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleLabel}>{t('money.cutPlants')}</Text>
                      <Text style={styles.toggleSub}>{formatRupees(rawSaplingDuesPaise)}</Text>
                    </View>
                    <Switch
                      value={deductPlants}
                      onValueChange={(val) => {
                        setDeductPlants(val);
                        updateSuggestedPaid(deductAdvances, val);
                      }}
                      trackColor={{ false: Colors.border, true: Colors.primaryMuted }}
                      thumbColor={deductPlants ? Colors.primary : '#F4F4F5'}
                    />
                  </View>
                </View>

                <View style={styles.breakdownCard}>
                  <View style={styles.bRow}>
                    <Text style={styles.bLabel}>{t('money.vegetableAmount')}</Text>
                    <Text style={styles.bVal}>{formatRupees(effectiveVeg)}</Text>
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
  toggleCard: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.sm,
  },
  toggleRowLast: {
    borderBottomWidth: 0,
  },
  toggleLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  toggleSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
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
