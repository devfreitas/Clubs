import React, { useRef, useState } from 'react';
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

// ─── Validação ───────────────────────────────────────────────────────────────

const schema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Mínimo de 6 caracteres'),
});

type FormData = z.infer<typeof schema>;

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// ─── Componente ──────────────────────────────────────────────────────────────

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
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
      setAuthError(
        error.message.includes('Invalid login credentials')
          ? 'E-mail ou senha incorretos.'
          : error.message
      );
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
      title="Bem-vindo de volta"
      subtitle="Entre para acompanhar seus clubes, encontros e votações."
      footer={
        <>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Ainda não tem conta?{' '}
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Register')}
            hitSlop={12}
            accessibilityRole="link"
            style={styles.footerLink}
          >
            <Text style={[styles.link, { color: colors.accent }]}>
              Criar conta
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
            label="E-mail"
            icon="mail-outline"
            placeholder="voce@email.com"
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
            label="Senha"
            icon="lock-closed-outline"
            placeholder="Sua senha"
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

      <Pressable
        onPress={() => navigation.navigate('ForgotPassword')}
        hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
        accessibilityRole="link"
        style={styles.forgotRow}
      >
        <Text style={[styles.link, { color: colors.accent }]}>
          Esqueci minha senha
        </Text>
      </Pressable>

      {authError ? <AuthErrorBox message={authError} /> : null}

      <Button
        label="Entrar"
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
