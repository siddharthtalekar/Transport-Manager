import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  TextInput,
  Switch,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography, TouchTarget, BorderRadius } from '@/theme';
import { PrimaryButton } from '@/components';
import i18n, { type SupportedLocale, SUPPORTED_LOCALES } from '@/i18n';
import { useAppLockStore } from '@/features/settings/appLockStore';
import {
  createMarket,
  createVegetable,
  getBusinessProfile,
  listAllVegetables,
  listMarkets,
  removeMarket,
  saveBusinessProfile,
  saveLanguagePreference,
  toggleMarketActive,
  toggleVegetableActive,
  type MarketMasterItem,
  type VegetableMasterItem,
} from '@/features/settings/settingsRepo';
import {
  createSaplingType,
  listSaplingTypes,
  updateSaplingType,
  type SaplingTypeItem,
} from '@/features/plants/plantsRepo';
import {
  createLocalBackup,
  exportFarmersCsv,
  exportFarmersPdf,
  isExternalBackupOverdue,
  pickAndRestoreBackup,
  shareBackupFile,
} from '@/utils/backup';
import { pickAndSavePhoto } from '@/utils/photos';
import { formatRupees, rupeesToPaise } from '@/utils/formatters';

function SettingRow({
  label,
  icon,
  onPress,
  right,
  isLast,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress?: () => void;
  right?: React.ReactNode;
  isLast?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.row, isLast && styles.rowLast]}
      onPress={onPress}
      activeOpacity={onPress ? 0.65 : 1}
      disabled={!onPress}
    >
      <View style={styles.rowLeft}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={18} color={Colors.primary} />
        </View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      {right ?? <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { lockEnabled, isPinSet, setPin, setLockEnabled } = useAppLockStore();

  const [currentLang, setCurrentLang] = useState<SupportedLocale>(
    (i18n.language as SupportedLocale) ?? 'en',
  );
  const [backupOverdue, setBackupOverdue] = useState(false);

  // Business profile modal
  const [showBizModal, setShowBizModal] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizVehicleNo, setBizVehicleNo] = useState('');
  const [bizLogo, setBizLogo] = useState<string | null>(null);

  // PIN modal
  const [showPinModal, setShowPinModal] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');

  // Vegetables modal
  const [showVegModal, setShowVegModal] = useState(false);
  const [vegList, setVegList] = useState<VegetableMasterItem[]>([]);
  const [newVegEn, setNewVegEn] = useState('');
  const [newVegMr, setNewVegMr] = useState('');

  // Saplings modal
  const [showSapModal, setShowSapModal] = useState(false);
  const [sapList, setSapList] = useState<SaplingTypeItem[]>([]);
  const [newSapName, setNewSapName] = useState('');
  const [newSapPrice, setNewSapPrice] = useState('');

  // Markets modal
  const [showMarketModal, setShowMarketModal] = useState(false);
  const [marketList, setMarketList] = useState<MarketMasterItem[]>([]);
  const [newMarketName, setNewMarketName] = useState('');
  const [newMarketBhada, setNewMarketBhada] = useState('');

  const loadMeta = useCallback(() => {
    setBackupOverdue(isExternalBackupOverdue());
    const profile = getBusinessProfile();
    setBizName(profile.name);
    setBizPhone(profile.phone);
    setBizVehicleNo(profile.vehicleNo);
    setBizLogo(profile.logoPath);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMeta();
    }, [loadMeta]),
  );

  const changeLanguage = (lang: SupportedLocale) => {
    i18n.changeLanguage(lang);
    setCurrentLang(lang);
    saveLanguagePreference(lang);
  };

  const handleToggleLock = async (val: boolean) => {
    if (val && !isPinSet) {
      setPin1('');
      setPin2('');
      setShowPinModal(true);
      return;
    }
    await setLockEnabled(val);
  };

  const handleSavePin = async () => {
    if (pin1.length !== 4 || !/^\d{4}$/.test(pin1)) {
      Alert.alert(t('common.error'), t('lock.pinPlaceholder'));
      return;
    }
    if (pin1 !== pin2) {
      Alert.alert(t('common.error'), t('lock.pinMismatch'));
      return;
    }
    await setPin(pin1);
    await setLockEnabled(true);
    setShowPinModal(false);
    Alert.alert(t('settings.appLock'), t('lock.pinSaved'));
  };

  const handleSaveBusiness = () => {
    saveBusinessProfile({
      name: bizName,
      phone: bizPhone,
      vehicleNo: bizVehicleNo,
      logoPath: bizLogo,
    });
    setShowBizModal(false);
  };

  const handleLocalBackup = () => {
    try {
      createLocalBackup();
      Alert.alert(t('settings.backup'), t('settings.backupCreated'));
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    }
  };

  const handleShareBackup = async () => {
    try {
      await shareBackupFile();
      setBackupOverdue(isExternalBackupOverdue());
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    }
  };

  const handleRestoreBackup = () => {
    Alert.alert(t('settings.restoreBackup'), t('settings.restoreWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: async () => {
          const res = await pickAndRestoreBackup();
          if (res === 'restored') {
            loadMeta();
            Alert.alert(t('settings.restoreBackup'), t('settings.restoreSuccess'));
          } else if (res === 'invalid') {
            Alert.alert(t('common.error'), 'Invalid backup file.');
          }
        },
      },
    ]);
  };

  const openVegModal = () => {
    setVegList(listAllVegetables());
    setShowVegModal(true);
  };

  const handleAddVeg = () => {
    if (!newVegEn.trim()) return;
    createVegetable({ nameEn: newVegEn, nameMr: newVegMr, nameHi: '' });
    setNewVegEn('');
    setNewVegMr('');
    setVegList(listAllVegetables());
  };

  const openSapModal = () => {
    setSapList(listSaplingTypes(true));
    setShowSapModal(true);
  };

  const handleAddSap = () => {
    if (!newSapName.trim()) return;
    const paise = newSapPrice.trim() ? rupeesToPaise(newSapPrice.trim()) : 0;
    createSaplingType(newSapName, isNaN(paise) || paise < 0 ? 0 : paise);
    setNewSapName('');
    setNewSapPrice('');
    setSapList(listSaplingTypes(true));
  };

  const openMarketModal = () => {
    setMarketList(listMarkets(true));
    setShowMarketModal(true);
  };

  const handleAddMarket = () => {
    if (!newMarketName.trim()) return;
    const paise = newMarketBhada.trim() ? rupeesToPaise(newMarketBhada.trim()) : 0;
    createMarket(newMarketName, isNaN(paise) || paise < 0 ? 0 : paise);
    setNewMarketName('');
    setNewMarketBhada('');
    setMarketList(listMarkets(true));
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {backupOverdue ? (
        <TouchableOpacity
          style={styles.reminderBanner}
          onPress={handleShareBackup}
          activeOpacity={0.8}
        >
          <Ionicons name="warning-outline" size={20} color={Colors.warning} />
          <Text style={styles.reminderText}>{t('settings.backupReminder')}</Text>
        </TouchableOpacity>
      ) : null}

      <SectionHeader title={t('settings.language')} />
      <View style={styles.card}>
        {SUPPORTED_LOCALES.map((lang, idx) => {
          const active = currentLang === lang;
          return (
            <TouchableOpacity
              key={lang}
              style={[
                styles.langRow,
                active && styles.langRowActive,
                idx === SUPPORTED_LOCALES.length - 1 && styles.rowLast,
              ]}
              onPress={() => changeLanguage(lang)}
              activeOpacity={0.7}
            >
              <Text style={[styles.langLabel, active && styles.langLabelActive]}>
                {t(`settings.languages.${lang}`)}
              </Text>
              {active ? (
                <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <SectionHeader title={t('settings.appLock')} />
      <View style={styles.card}>
        <SettingRow
          label={t('settings.enableLock')}
          icon="shield-checkmark-outline"
          right={
            <Switch
              value={lockEnabled}
              onValueChange={handleToggleLock}
              trackColor={{ false: Colors.border, true: Colors.primaryMuted }}
              thumbColor={lockEnabled ? Colors.primary : '#F4F4F5'}
            />
          }
        />
        <SettingRow
          label={t('settings.changePin')}
          icon="lock-closed-outline"
          onPress={() => {
            setPin1('');
            setPin2('');
            setShowPinModal(true);
          }}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.business')} />
      <View style={styles.card}>
        <SettingRow
          label={
            bizName || bizVehicleNo
              ? [bizName, bizVehicleNo, bizPhone].filter(Boolean).join(' · ')
              : t('settings.business')
          }
          icon="business-outline"
          onPress={() => setShowBizModal(true)}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.backup')} />
      <View style={styles.card}>
        <SettingRow
          label={t('settings.createBackup')}
          icon="save-outline"
          onPress={handleLocalBackup}
        />
        <SettingRow
          label={t('settings.shareBackup')}
          icon="share-social-outline"
          onPress={handleShareBackup}
        />
        <SettingRow
          label={t('settings.restoreBackup')}
          icon="refresh-outline"
          onPress={handleRestoreBackup}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.export')} />
      <View style={styles.card}>
        <SettingRow
          label={t('settings.exportCsv')}
          icon="grid-outline"
          onPress={() => exportFarmersCsv()}
        />
        <SettingRow
          label={t('settings.exportPdf')}
          icon="document-text-outline"
          onPress={() => exportFarmersPdf()}
        />
        <SettingRow
          label={t('settings.vegetables')}
          icon="nutrition-outline"
          onPress={openVegModal}
        />
        <SettingRow
          label={t('settings.saplings')}
          icon="leaf-outline"
          onPress={openSapModal}
        />
        <SettingRow
          label={t('settings.markets')}
          icon="location-outline"
          onPress={openMarketModal}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.about')} />
      <View style={[styles.card, styles.aboutCard]}>
        <Text style={styles.appName}>Transport Manager</Text>
        <Text style={styles.version}>Developed by Siddharth Talekar</Text>
      </View>

      {/* Business Profile Modal */}
      <Modal visible={showBizModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.modalTitle}>{t('settings.business')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginVertical: Spacing.sm }}>
              {bizLogo ? <Image source={{ uri: bizLogo }} style={styles.logoPreview} /> : null}
              <PrimaryButton
                label={t('farmers.pickPhoto')}
                variant="outline"
                onPress={async () => {
                  const uri = await pickAndSavePhoto();
                  if (uri) setBizLogo(uri);
                }}
                style={{ minHeight: 40 }}
              />
            </View>
            <TextInput
              style={styles.input}
              value={bizName}
              onChangeText={setBizName}
              placeholder={t('settings.businessName')}
              placeholderTextColor={Colors.textDisabled}
            />
            <TextInput
              style={[styles.input, { marginTop: Spacing.sm }]}
              value={bizPhone}
              onChangeText={setBizPhone}
              placeholder={t('settings.businessPhone')}
              keyboardType="phone-pad"
              placeholderTextColor={Colors.textDisabled}
            />
            <TextInput
              style={[styles.input, { marginTop: Spacing.sm }]}
              value={bizVehicleNo}
              onChangeText={setBizVehicleNo}
              placeholder={t('settings.vehicleNo')}
              autoCapitalize="characters"
              placeholderTextColor={Colors.textDisabled}
            />
            <View style={styles.modalBtns}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={() => setShowBizModal(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton label={t('common.save')} onPress={handleSaveBusiness} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* PIN Modal */}
      <Modal visible={showPinModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.modalTitle}>{t('lock.pinSetTitle')}</Text>
            <TextInput
              style={[styles.input, { marginTop: Spacing.sm }]}
              value={pin1}
              onChangeText={(v) => setPin1(v.replace(/\D/g, '').slice(0, 4))}
              placeholder={t('lock.pinPlaceholder')}
              keyboardType="numeric"
              secureTextEntry
              maxLength={4}
              placeholderTextColor={Colors.textDisabled}
            />
            <TextInput
              style={[styles.input, { marginTop: Spacing.sm }]}
              value={pin2}
              onChangeText={(v) => setPin2(v.replace(/\D/g, '').slice(0, 4))}
              placeholder={t('lock.pinConfirm')}
              keyboardType="numeric"
              secureTextEntry
              maxLength={4}
              placeholderTextColor={Colors.textDisabled}
            />
            <View style={styles.modalBtns}>
              <PrimaryButton
                label={t('common.cancel')}
                variant="outline"
                onPress={() => setShowPinModal(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton label={t('common.save')} onPress={handleSavePin} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Vegetables Master Modal */}
      <Modal visible={showVegModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { maxHeight: '85%', paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.modalTitle}>{t('settings.vegetables')}</Text>
            <View style={{ gap: Spacing.xs, marginVertical: Spacing.sm }}>
              <TextInput
                style={styles.input}
                value={newVegEn}
                onChangeText={setNewVegEn}
                placeholder="English name"
                placeholderTextColor={Colors.textDisabled}
              />
              <TextInput
                style={styles.input}
                value={newVegMr}
                onChangeText={setNewVegMr}
                placeholder="Marathi name"
                placeholderTextColor={Colors.textDisabled}
              />
              <PrimaryButton label={t('common.add')} onPress={handleAddVeg} style={{ minHeight: 42 }} />
            </View>
            <ScrollView>
              {vegList.map((v) => (
                <View key={v.id} style={styles.masterRow}>
                  <Text style={styles.masterName}>
                    {v.nameEn} {v.nameMr ? `(${v.nameMr})` : ''}
                  </Text>
                  <Switch
                    value={v.isActive}
                    onValueChange={(val) => {
                      toggleVegetableActive(v.id, val);
                      setVegList(listAllVegetables());
                    }}
                  />
                </View>
              ))}
            </ScrollView>
            <PrimaryButton
              label={t('common.done')}
              variant="outline"
              onPress={() => setShowVegModal(false)}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Saplings Master Modal */}
      <Modal visible={showSapModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { maxHeight: '85%', paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.modalTitle}>{t('settings.saplings')}</Text>
            <View style={{ gap: Spacing.xs, marginVertical: Spacing.sm }}>
              <TextInput
                style={styles.input}
                value={newSapName}
                onChangeText={setNewSapName}
                placeholder={t('plants.typeName')}
                placeholderTextColor={Colors.textDisabled}
              />
              <TextInput
                style={styles.input}
                value={newSapPrice}
                onChangeText={setNewSapPrice}
                placeholder={t('plants.defaultPrice')}
                keyboardType="decimal-pad"
                placeholderTextColor={Colors.textDisabled}
              />
              <PrimaryButton label={t('common.add')} onPress={handleAddSap} style={{ minHeight: 42 }} />
            </View>
            <ScrollView>
              {sapList.map((s) => (
                <View key={s.id} style={styles.masterRow}>
                  <View>
                    <Text style={styles.masterName}>{s.name}</Text>
                    <Text style={{ fontSize: Typography.sizes.xs, color: Colors.primary }}>
                      {formatRupees(s.defaultPricePaise)}
                    </Text>
                  </View>
                  <Switch
                    value={s.isActive}
                    onValueChange={(val) => {
                      updateSaplingType(s.id, s.name, s.defaultPricePaise, val);
                      setSapList(listSaplingTypes(true));
                    }}
                  />
                </View>
              ))}
            </ScrollView>
            <PrimaryButton
              label={t('common.done')}
              variant="outline"
              onPress={() => setShowSapModal(false)}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Markets Master Modal */}
      <Modal visible={showMarketModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalSheet, { maxHeight: '85%', paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.modalTitle}>{t('settings.markets')}</Text>
            <View style={{ gap: Spacing.xs, marginVertical: Spacing.sm }}>
              <TextInput
                style={styles.input}
                value={newMarketName}
                onChangeText={setNewMarketName}
                placeholder={t('trips.marketName')}
                placeholderTextColor={Colors.textDisabled}
              />
              <TextInput
                style={styles.input}
                value={newMarketBhada}
                onChangeText={setNewMarketBhada}
                placeholder={t('trips.bhadaPerCrate')}
                keyboardType="decimal-pad"
                placeholderTextColor={Colors.textDisabled}
              />
              <PrimaryButton label={t('common.add')} onPress={handleAddMarket} style={{ minHeight: 42 }} />
            </View>
            <ScrollView>
              {marketList.map((m) => (
                <View key={m.id} style={styles.masterRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.masterName}>{m.name}</Text>
                    {m.bhadaPerCratePaise > 0 ? (
                      <Text style={{ fontSize: Typography.sizes.xs, color: Colors.primary }}>
                        {t('trips.bhada')}: {formatRupees(m.bhadaPerCratePaise)}/{t('trips.crate')}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                    <Switch
                      value={m.isActive}
                      onValueChange={(val) => {
                        toggleMarketActive(m.id, val);
                        setMarketList(listMarkets(true));
                      }}
                    />
                    <TouchableOpacity
                      onPress={() => {
                        removeMarket(m.id);
                        setMarketList(listMarkets(true));
                      }}
                      style={{ padding: 4 }}
                    >
                      <Ionicons name="trash-outline" size={20} color={Colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
            <PrimaryButton
              label={t('common.done')}
              variant="outline"
              onPress={() => setShowMarketModal(false)}
              style={{ marginTop: Spacing.sm }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  reminderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningSurface,
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  reminderText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
  },
  sectionHeader: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: Typography.sizes.md,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
    flex: 1,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  langRowActive: { backgroundColor: Colors.primarySurface },
  langLabel: { fontSize: Typography.sizes.md, color: Colors.text },
  langLabelActive: { color: Colors.primary, fontWeight: Typography.weights.bold },
  aboutCard: { alignItems: 'center', paddingVertical: Spacing.lg },
  appName: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.primary,
  },
  version: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  logoPreview: { width: 48, height: 48, borderRadius: BorderRadius.md },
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
  modalBtns: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  masterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  masterName: { fontSize: Typography.sizes.md, color: Colors.text, fontWeight: Typography.weights.medium },
});
