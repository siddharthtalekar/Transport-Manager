import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, TouchTarget, BorderRadius } from '@/theme';
import i18n, { type SupportedLocale, SUPPORTED_LOCALES } from '@/i18n';

function SettingRow({
  label,
  icon,
  onPress,
  isLast,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress?: () => void;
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
      <Ionicons name="chevron-forward" size={18} color={Colors.textDisabled} />
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const [currentLang, setCurrentLang] = React.useState<SupportedLocale>(
    (i18n.language as SupportedLocale) ?? 'en',
  );

  const changeLanguage = (lang: SupportedLocale) => {
    i18n.changeLanguage(lang);
    setCurrentLang(lang);
  };

  const handleSoon = (title: string) => {
    Alert.alert(title, `${title} will be enabled in an upcoming phase.`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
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
          label={t('settings.changePin')}
          icon="lock-closed-outline"
          onPress={() => handleSoon(t('settings.changePin'))}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.business')} />
      <View style={styles.card}>
        <SettingRow
          label={t('settings.businessName')}
          icon="business-outline"
          onPress={() => handleSoon(t('settings.businessName'))}
        />
        <SettingRow
          label={t('settings.businessPhone')}
          icon="call-outline"
          onPress={() => handleSoon(t('settings.businessPhone'))}
          isLast
        />
      </View>

      <SectionHeader title="Data" />
      <View style={styles.card}>
        <SettingRow
          label={t('settings.backup')}
          icon="cloud-upload-outline"
          onPress={() => handleSoon(t('settings.backup'))}
        />
        <SettingRow
          label={t('settings.export')}
          icon="document-text-outline"
          onPress={() => handleSoon(t('settings.export'))}
        />
        <SettingRow
          label={t('settings.vegetables')}
          icon="nutrition-outline"
          onPress={() => handleSoon(t('settings.vegetables'))}
        />
        <SettingRow
          label={t('settings.saplings')}
          icon="leaf-outline"
          onPress={() => handleSoon(t('settings.saplings'))}
          isLast
        />
      </View>

      <SectionHeader title={t('settings.about')} />
      <View style={[styles.card, styles.aboutCard]}>
        <Text style={styles.appName}>Transport Manager</Text>
        <Text style={styles.version}>100% Offline · SQLite · Expo SDK 58</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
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
  rowLast: {
    borderBottomWidth: 0,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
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
  langRowActive: {
    backgroundColor: Colors.primarySurface,
  },
  langLabel: {
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  langLabelActive: {
    color: Colors.primary,
    fontWeight: Typography.weights.bold,
  },
  aboutCard: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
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
});
