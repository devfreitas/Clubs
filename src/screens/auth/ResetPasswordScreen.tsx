import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing } from '../../constants/theme';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthErrorBox from '../../components/auth/AuthErrorBox';
import { useT } from '../../i18n';

const RULES: { key: string; test: (v: string) => boolean }[] = [
  { key: 'auth.rule8', test: (v) => v.length >= 8 },
  { key: 'auth.ruleUpper', test: (v) => /[A-Z]/.test(v) },
  { key: 'auth.ruleNumber', test: (v) => /[0-9]/.test(v) },
];

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const t = useT();
  const setPasswordRecovery = useAuthStore((s) => s.setPasswordRecovery);
  const confirmRef = useRef<any>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(0);

  async function submit() {
    setError(null);
    if (!RULES.every((r) => r.test(password))) {
      setError(t('auth.weakPassword'));
      setShake((n) => n + 1);
      return;
    }
    if (password !== confirm) {
      setError(t('auth.mismatch'));
      setShake((n) => n + 1);
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      setShake((n) => n + 1);
      return;
    }
    setPasswordRecovery(false);
  }

  return (
    <AuthLayout
      title={t('auth.resetTitle')}
      subtitle={t('auth.resetSubtitle')}
      shakeTrigger={shake}
    >
      <Input
        label={t('auth.newPassword')}
        icon="lock-closed-outline"
        placeholder={t('auth.newPassword')}
        passwordToggle
        autoFocus
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        onChangeText={setPassword}
        value={password}
      />
      <View style={styles.rules}>
        {RULES.map((r) => {
          const met = r.test(password);
          return (
            <View key={r.key} style={styles.ruleRow}>
              <Ionicons
                name={met ? 'checkmark-circle' : 'ellipse-outline'}
                size={16}
                color={met ? colors.success : colors.textDisabled}
              />
              <Text style={[styles.ruleText, { color: met ? colors.text : colors.textSecondary }]}>
                {t(r.key)}
              </Text>
            </View>
          );
        })}
      </View>
      <Input
        ref={confirmRef}
        label={t('auth.confirmPassword')}
        icon="lock-closed-outline"
        placeholder={t('auth.confirmPassword')}
        passwordToggle
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        onChangeText={setConfirm}
        value={confirm}
      />
      {error ? <AuthErrorBox message={error} /> : null}
      <Button label={t('auth.saveNewPassword')} onPress={submit} loading={loading} size="lg" />
      <Button
        label={t('common.cancel')}
        variant="ghost"
        onPress={() => {
          setPasswordRecovery(false);
          void useAuthStore.getState().signOut();
        }}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  rules: { gap: Spacing.xs, marginTop: -Spacing.xs },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  ruleText: { fontSize: Typography.size.sm, fontFamily: Typography.fontFamily.body },
});
