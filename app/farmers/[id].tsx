import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing, Typography } from '@/theme';
import { EmptyStateCard, PrimaryButton, StatCard } from '@/components';
import { formatDate, formatRupees } from '@/utils/formatters';
import {
  getFarmerProfile,
  softDeleteFarmer,
  updateFarmer,
  type FarmerInput,
  type FarmerProfileData,
} from '@/features/farmers/farmersRepo';
import { FarmerFormModal } from '@/features/farmers/FarmerFormModal';
import { GiveAdvanceModal } from '@/features/money/GiveAdvanceModal';
import { SettlementModal } from '@/features/money/SettlementModal';
import { DistributeSaplingModal } from '@/features/plants/DistributeSaplingModal';

export default function FarmerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const lang = i18n.language || 'en';

  const [profile, setProfile] = useState<FarmerProfileData | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showAdvance, setShowAdvance] = useState(false);
  const [showSapling, setShowSapling] = useState(false);
  const [showSettle, setShowSettle] = useState(false);

  const loadProfile = useCallback(() => {
    if (!id) return;
    setProfile(getFarmerProfile(id, lang));
  }, [id, lang]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleEdit = (values: FarmerInput) => {
    if (!id) return;
    updateFarmer(id, values);
    setShowEdit(false);
    loadProfile();
  };

  const handleDelete = () => {
    if (!id) return;
    Alert.alert(t('farmers.deleteFarmer'), t('farmers.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          softDeleteFarmer(id);
          router.back();
        },
      },
    ]);
  };

  if (!profile) {
    return (
      <View style={styles.emptyWrap}>
        <Stack.Screen options={{ title: t('farmers.title') }} />
        <EmptyStateCard icon="person-outline" title={t('farmers.noFarmers')} />
      </View>
    );
  }

  const { farmer, history } = profile;
  const net = farmer.balance.netBalancePaise;

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: farmer.name,
          headerRight: () => (
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={() => setShowEdit(true)} style={styles.headerBtn}>
                <Ionicons name="create-outline" size={22} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.headerBtn}>
                <Ionicons name="trash-outline" size={22} color={Colors.danger} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, Spacing.xl) + Spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            {farmer.photoPath ? (
              <Image source={{ uri: farmer.photoPath }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {farmer.name.trim().charAt(0).toUpperCase() || '?'}
                </Text>
              </View>
            )}
            <View style={{ flex: 1, marginLeft: Spacing.md }}>
              <Text style={styles.heroName}>{farmer.name}</Text>
              {farmer.village ? <Text style={styles.heroSub}>{farmer.village}</Text> : null}
              {farmer.phone ? <Text style={styles.heroSub}>{farmer.phone}</Text> : null}
            </View>
          </View>

          <View style={styles.netBox}>
            <Text style={styles.netLabel}>{t('farmers.netBalance')}</Text>
            <Text style={styles.netValue}>
              {net > 0
                ? `${t('farmers.weOwe')} ${formatRupees(net)}`
                : net < 0
                  ? `${t('farmers.farmerOwes')} ${formatRupees(Math.abs(net))}`
                  : t('farmers.settled')}
            </Text>
          </View>
        </View>

        {/* Breakdown Cards */}
        <View style={styles.statsRow}>
          <StatCard
            label={t('farmers.totalVegetable')}
            value={formatRupees(farmer.balance.vegetableAmountPaise)}
            icon="nutrition-outline"
            tone="success"
          />
          <StatCard
            label={t('farmers.totalAdvance')}
            value={formatRupees(farmer.balance.totalAdvancePaise)}
            icon="cash-outline"
            tone="warning"
          />
        </View>
        <View style={styles.statsRow}>
          <StatCard
            label={t('farmers.totalSaplings')}
            value={formatRupees(farmer.balance.totalSaplingDuePaise)}
            icon="leaf-outline"
            tone="primary"
          />
          <StatCard
            label={t('money.settlement')}
            value={formatRupees(farmer.balance.totalSettledPaise)}
            icon="checkmark-done-outline"
            tone="primary"
          />
        </View>

        {/* Quick Navigate Actions */}
        <View style={styles.actionsRow}>
          <PrimaryButton
            label={t('money.giveAdvance')}
            icon="cash-outline"
            onPress={() => setShowAdvance(true)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label={t('plants.distribute')}
            icon="leaf-outline"
            variant="outline"
            onPress={() => setShowSapling(true)}
            style={{ flex: 1 }}
          />
        </View>
        <PrimaryButton
          label={t('money.settlement')}
          icon="checkmark-done-outline"
          variant="outline"
          onPress={() => setShowSettle(true)}
          style={{ marginBottom: Spacing.md }}
        />

        {farmer.address || farmer.notes ? (
          <View style={styles.infoCard}>
            {farmer.address ? (
              <Text style={styles.infoText}>
                {t('farmers.address')}: {farmer.address}
              </Text>
            ) : null}
            {farmer.notes ? (
              <Text style={styles.infoText}>
                {t('farmers.notes')}: {farmer.notes}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* History */}
        <Text style={styles.sectionTitle}>{t('farmers.history')}</Text>
        {history.length === 0 ? (
          <EmptyStateCard icon="time-outline" title={t('money.noTransactions')} />
        ) : (
          <View style={styles.historyCard}>
            {history.map((item, idx) => {
              const isCredit = item.signedPaise > 0;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.historyRow,
                    idx === history.length - 1 && styles.rowLast,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>
                      {item.kind === 'advance' || item.kind === 'recovery' || item.kind === 'settlement'
                        ? t(`money.${item.kind}`)
                        : item.title}
                    </Text>
                    <Text style={styles.historySub}>
                      {formatDate(item.date)}
                      {item.subtitle ? `  ·  ${item.subtitle}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.historyAmount,
                      {
                        color:
                          item.signedPaise === 0
                            ? Colors.textSecondary
                            : isCredit
                              ? Colors.success
                              : Colors.danger,
                      },
                    ]}
                  >
                    {item.signedPaise > 0 ? '+' : item.signedPaise < 0 ? '-' : ''}
                    {formatRupees(item.amountPaise)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <FarmerFormModal
        visible={showEdit}
        title={t('farmers.editFarmer')}
        editingFarmerId={farmer.id}
        initialValues={{
          name: farmer.name,
          phone: farmer.phone,
          village: farmer.village,
          address: farmer.address,
          photoPath: farmer.photoPath,
          notes: farmer.notes ?? '',
        }}
        onClose={() => setShowEdit(false)}
        onSubmit={handleEdit}
      />

      <GiveAdvanceModal
        visible={showAdvance}
        initialFarmerId={farmer.id}
        onClose={() => setShowAdvance(false)}
        onSaved={loadProfile}
      />

      <DistributeSaplingModal
        visible={showSapling}
        initialFarmerId={farmer.id}
        onClose={() => setShowSapling(false)}
        onSaved={loadProfile}
      />

      <SettlementModal
        visible={showSettle}
        initialFarmerId={farmer.id}
        onClose={() => setShowSettle(false)}
        onSaved={loadProfile}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  emptyWrap: { flex: 1, backgroundColor: Colors.background, padding: Spacing.lg, justifyContent: 'center' },
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  headerActions: { flexDirection: 'row', gap: Spacing.xs },
  headerBtn: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  avatar: { width: 58, height: 58, borderRadius: BorderRadius.full },
  avatarPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.textInverse,
  },
  heroSub: {
    fontSize: Typography.sizes.sm,
    color: Colors.primaryMuted,
    marginTop: 2,
  },
  netBox: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.primaryMuted,
    fontWeight: Typography.weights.semibold,
  },
  netValue: {
    fontSize: Typography.sizes.lg,
    color: Colors.textInverse,
    fontWeight: Typography.weights.bold,
  },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginVertical: Spacing.sm },
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: 4,
  },
  infoText: { fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  historyCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  historyTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  historySub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  historyAmount: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
  },
});
