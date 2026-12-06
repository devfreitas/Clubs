import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import { signInWithGoogle } from '../../lib/authLinks';
import { useT } from '../../i18n';

interface Props {
  onError?: (message: string) => void;
  /** 'button' = botão cheio; 'link' = linha discreta. */
  variant?: 'button' | 'link';
}

export default function GoogleButton({ onError, variant = 'button' }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const [loading, setLoading] = useState(false);

  async function press() {
    if (loading) return;
    setLoading(true);
    const res = await signInWithGoogle();
    setLoading(false);
    if (res.error) onError?.(res.error);
  }

  if (variant === 'link') {
    return (
      <Pressable
        onPress={press}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('auth.google')}
        style={styles.linkRow}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <Text style={[styles.linkText, { color: colors.textSecondary }]}>
            {t('auth.orGoogle')}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={t('auth.google')}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.accent} />
      ) : (
        <>
          <Ionicons name="logo-google" size={18} color={colors.text} />
          <Text style={[styles.label, { color: colors.text }]}>{t('auth.google')}</Text>
        </>
      )}
    </Pressable>
  );
}

export function OrDivider() {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={styles.divider}>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <Text style={[styles.or, { color: colors.textSecondary }]}>{t('auth.or')}</Text>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  label: { fontSize: Typography.size.md, fontFamily: Typography.fontFamily.bodySemiBold },
  divider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  or: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
  linkRow: { alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
  linkText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    textDecorationLine: 'underline',
  },
});
