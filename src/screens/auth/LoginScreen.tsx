import React, { useMemo, useRef, useState } from 'react';
import { Text, StyleSheet, Pressable } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing } from '../../constants/theme';
import type { AuthStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthErrorBox from '../../components/auth/AuthErrorBox';
import { useLang, useT } from '../../i18n';
import { friendlyAuthError } from '../../lib/authErrors';

// ─── Validação ───────────────────────────────────────────────────────────────

const makeSchema = (t: (k: string) => string) =>
  z.object({
    email: z.string().email(t('a.val.email')),
    password: z.string().min(6, t('a.val.min6')),
  });

type FormData = z.infer<ReturnType<typeof makeSchema>>;

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// ─── Componente ──────────────────────────────────────────────────────────────

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const lang = useLang();
  const schema = useMemo(() => makeSchema(t), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const { initialize } = useAuthStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const passRef = useRef<any>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email.trim(),
      password: data.password,
    });

    if (error) {
      setAuthError(friendlyAuthError(error.message));
      setShakeCount((c) => c + 1);
      return;
    }

    await initialize();
  }

  const submit = () => {
    void handleSubmit(onSubmit)();
  };

  return (
    <AuthLayout
      heroLogo
      shakeTrigger={shakeCount}
      title={t('a.login.title')}
      subtitle={t('a.login.subtitle')}
      footer={
        <>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            {t('a.login.noAccount')}
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Register')}
            hitSlop={12}
            accessibilityRole="link"
            style={styles.footerLink}
          >
            <Text style={[styles.link, { color: colors.accent }]}>
              {t('a.login.create')}
            </Text>
          </Pressable>
        </>
      }
    >
      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            label={t('a.login.email')}
            icon="mail-outline"
            placeholder={t('a.login.emailPh')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passRef.current?.focus()}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={errors.email?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            ref={passRef}
            label={t('a.login.password')}
            icon="lock-closed-outline"
            placeholder={t('a.login.passwordPh')}
            passwordToggle
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={submit}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={errors.password?.message}
          />
        )}
      />

      {authError ? <AuthErrorBox message={authError} /> : null}

      <Button
        label={t('a.login.submit')}
        onPress={submit}
        loading={isSubmitting}
        size="lg"
      />

    </AuthLayout>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  forgotRow: {
    alignSelf: 'flex-end',
    minHeight: 32,
    justifyContent: 'center',
    marginTop: -Spacing.sm,
  },
  footerText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
  },
  footerLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  link: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
});
