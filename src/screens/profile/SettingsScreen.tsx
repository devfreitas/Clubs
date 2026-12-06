import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore, type ThemePreference } from '../../store/themeStore';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { ProfileStackParamList } from '../../types';
import { supabase } from '../../lib/supabase';
import { useLangStore, useT } from '../../i18n';
import appConfig from '../../../app.json';
import { useTabBarInset } from '../../hooks/useTabBarInset';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Settings'>;
type IconName = React.ComponentProps<typeof Ionicons>['name'];
type ThemeColors = ReturnType<typeof useTheme>['colors'];

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'a.settings.themeSystem', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'a.settings.themeLight', icon: 'sunny-outline' },
  { value: 'dark', label: 'a.settings.themeDark', icon: 'moon-outline' },
];

const APP_VERSION = appConfig.expo.version ?? '1.0.0';

function Section({
  title,
  children,
  colors,
}: {
  title: string;
  children: React.ReactNode;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  danger,
  last,
  chevron = true,
  colors,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
  chevron?: boolean;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: danger ? `${colors.error}1A` : colors.accentMuted }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.error : colors.accent} />
      </View>
      <Text style={[styles.rowLabel, { color: danger ? colors.error : colors.text }]}>{label}</Text>
      {value ? (
        <Text numberOfLines={1} style={[styles.rowValue, { color: colors.textSecondary }]}>
          {value}
        </Text>
      ) : null}
      {onPress && chevron ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textDisabled} />
      ) : null}
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }: Props) {
  const tabInset = useTabBarInset();
  const { colors, isDark } = useTheme();
  const { user, signOut } = useAuthStore();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  const t = useT();
  const langPref = useLangStore((st) => st.pref);
  const setLangPref = useLangStore((st) => st.setPref);
  function handleSignOut() {
    Alert.alert(t('a.settings.signOut'), t('a.settings.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('a.settings.signOutShort'), style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.scroll, { paddingBottom: tabInset }]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Aparência ── */}
      <Section title={t('a.settings.appearance')} colors={colors}>
        <View style={styles.themeBlock}>
          <View style={styles.themeHead}>
            <Ionicons name={isDark ? 'moon-outline' : 'sunny-outline'} size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>{t('a.settings.theme')}</Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                {preference === 'system'
                  ? t('a.settings.autoNow', { mode: isDark ? t('a.settings.dark') : t('a.settings.light') })
                  : preference === 'dark'
                  ? t('a.settings.alwaysDark')
                  : t('a.settings.alwaysLight')}
              </Text>
            </View>
          </View>
          <View
            accessibilityRole="radiogroup"
            style={[styles.segment, { backgroundColor: colors.background, borderColor: colors.border }]}
          >
            {THEME_OPTIONS.map((opt) => {
              const selected = preference === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setPreference(opt.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${t('a.settings.theme')} ${t(opt.label)}`}
                  style={[styles.segOption, selected && { backgroundColor: colors.accent }]}
                >
                  <Ionicons name={opt.icon} size={16} color={selected ? colors.onAccent : colors.textSecondary} />
                  <Text
                    style={[
                      styles.segText,
                      { color: selected ? colors.onAccent : colors.textSecondary },
                    ]}
                  >
                    {t(opt.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Section>

      {/* ── Idioma ── */}
      <Section title={t('settings.language').toUpperCase()} colors={colors}>
        <View style={styles.themeBlock}>
          <View
            accessibilityRole="radiogroup"
            style={[styles.segment, { backgroundColor: colors.background, borderColor: colors.border }]}
          >
            {([
              ['auto', t('settings.languageAuto')],
              ['pt', t('settings.languagePt')],
              ['en', t('settings.languageEn')],
            ] as const).map(([value, label]) => {
              const selected = langPref === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setLangPref(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={label}
                  style={[styles.segOption, selected && { backgroundColor: colors.accent }]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.segText, { color: selected ? colors.onAccent : colors.textSecondary }]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Section>

      {/* ── Conta ── */}
      <Section title={t('a.settings.account')} colors={colors}>
        <Row icon="create-outline" label={t('a.settings.editProfile')} onPress={() => navigation.navigate('EditProfile')} colors={colors} />
        <Row icon="mail-outline" label={t('a.settings.email')} value={user?.email ?? '—'} chevron={false} colors={colors} />
        <Row icon="log-out-outline" label={t('a.settings.signOut')} onPress={handleSignOut} danger last chevron={false} colors={colors} />
      </Section>

      {/* ── Sobre ── */}
      <Section title={t('a.settings.about')} colors={colors}>
        <View style={styles.about}>
          <Text style={[styles.wordmark, { color: colors.text }]}>Cenaculum</Text>
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            {t('a.settings.tagline')}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row icon="information-circle-outline" label={t('a.settings.version')} value={APP_VERSION} chevron={false} last colors={colors} />
      </Section>

      <Text style={[styles.footer, { color: colors.textDisabled }]}>
        {t('a.settings.footer')}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: Spacing.xl, paddingBottom: 140, gap: Spacing.xl },
  section: { gap: Spacing.sm },
  sectionTitle: {
    fontSize: 11,
    fontFamily: Typography.fontFamily.bodySemiBold,
    letterSpacing: 1.5,
    paddingHorizontal: Spacing.xs,
  },
  group: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodyMedium },
  rowSub: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  rowValue: { flexShrink: 1, maxWidth: '55%', fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  themeBlock: { padding: Spacing.lg, gap: Spacing.md },
  themeHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  segment: { flexDirection: 'row', borderRadius: Radius.md, borderWidth: 1, padding: 3 },
  segOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: Radius.sm,
  },
  segText: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.bodySemiBold },
  about: { padding: Spacing.lg, gap: Spacing.xs },
  wordmark: { fontSize: Typography.size['2xl'], fontFamily: Typography.fontFamily.display },
  tagline: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * 1.5,
  },
  deniedBox: { padding: Spacing.lg, gap: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  deniedBtn: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.sm },
  divider: { height: StyleSheet.hairlineWidth },
  footer: {
    textAlign: 'center',
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
  },
});
