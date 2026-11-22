import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller, useWatch } from 'react-hook-form';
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

const schema = z
  .object({
    full_name: z
      .string()
      .min(2, 'Mínimo de 2 caracteres')
      .max(60, 'Máximo de 60 caracteres'),
    email: z.string().email('E-mail inválido'),
    password: z
      .string()
      .min(8, 'Mínimo de 8 caracteres')
      .regex(/[A-Z]/, 'Inclua ao menos uma letra maiúscula')
      .regex(/[0-9]/, 'Inclua ao menos um número'),
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'As senhas não coincidem',
    path: ['confirm_password'],
  });

type FormData = z.infer<typeof schema>;

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

// Regras exibidas ao vivo enquanto a pessoa digita a senha
const PASSWORD_RULES: { label: string; test: (v: string) => boolean }[] = [
  { label: 'Ao menos 8 caracteres', test: (v) => v.length >= 8 },
  { label: 'Uma letra maiúscula', test: (v) => /[A-Z]/.test(v) },
  { label: 'Um número', test: (v) => /[0-9]/.test(v) },
];

// ─── Componente ──────────────────────────────────────────────────────────────

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { initialize } = useAuthStore();
  const [authError, setAuthError] = useState<string | null>(null);

  const emailRef = useRef<any>(null);
  const passRef = useRef<any>(null);
  const confRef = useRef<any>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const passwordValue = useWatch({ control, name: 'password' }) ?? '';

  async function onSubmit(data: FormData) {
    setAuthError(null);

    const { error } = await supabase.auth.signUp({
      email: data.email.trim(),
      password: data.password,
      options: {
        data: { full_name: data.full_name.trim() },
      },
    });

    if (error) {
      if (error.message.includes('already registered')) {
        setAuthError('Este e-mail já está cadastrado.');
      } else if (error.message.toLowerCase().includes('rate limit')) {
        setAuthError(
          'Limite de envio de e-mails do Supabase atingido. Desative a opção "Confirm email" no painel do Supabase para liberar o cadastro imediato.'
        );
      } else {
        setAuthError(error.message);
      }
      return;
    }

    await initialize();
  }

  const submit = () => {
    void handleSubmit(onSubmit)();
  };

  return (
    <AuthLayout
      title="Crie sua conta"
      subtitle="Leva menos de um minuto. Depois é só criar um clube ou entrar com um convite."
      footer={
        <>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Já tem conta?{' '}
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            hitSlop={12}
            accessibilityRole="link"
            style={styles.footerLink}
          >
            <Text style={[styles.link, { color: colors.accent }]}>Entrar</Text>
          </Pressable>
        </>
      }
    >
      <Controller
        control={control}
        name="full_name"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            label="Nome completo"
            icon="person-outline"
            placeholder="Como os outros membros vão te ver"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={errors.full_name?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            ref={emailRef}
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

      <View style={styles.passwordGroup}>
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              ref={passRef}
              label="Senha"
              icon="lock-closed-outline"
              placeholder="Crie uma senha"
              passwordToggle
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confRef.current?.focus()}
              onChangeText={onChange}
              onBlur={onBlur}
              value={value}
              // A lista abaixo já explica o que falta; aqui só marcamos a borda.
              invalid={!!errors.password}
            />
          )}
        />

        <View style={styles.rules}>
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(passwordValue);
            return (
              <View key={rule.label} style={styles.ruleRow}>
                <Ionicons
                  name={met ? 'checkmark-circle' : 'ellipse-outline'}
                  size={16}
                  color={met ? colors.success : colors.textDisabled}
                />
                <Text
                  style={[
                    styles.ruleText,
                    { color: met ? colors.text : colors.textSecondary },
                  ]}
                >
                  {rule.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <Controller
        control={control}
        name="confirm_password"
        render={({ field: { onChange, onBlur, value } }) => (
          <Input
            ref={confRef}
            label="Confirmar senha"
            icon="lock-closed-outline"
            placeholder="Repita a senha"
            passwordToggle
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={submit}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={errors.confirm_password?.message}
          />
        )}
      />

      {authError ? <AuthErrorBox message={authError} /> : null}

      <Button
        label="Criar conta"
        onPress={submit}
        loading={isSubmitting}
        size="lg"
        style={styles.cta}
      />

      <Text style={[styles.terms, { color: colors.textSecondary }]}>
        Ao criar uma conta você concorda com os nossos Termos de Uso e
        Política de Privacidade.
      </Text>
    </AuthLayout>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  passwordGroup: {
    gap: Spacing.sm,
  },
  rules: {
    gap: Spacing.xs,
    paddingLeft: Spacing.xs,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  ruleText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  cta: {
    marginTop: Spacing.sm,
  },
  terms: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.xs * 1.6,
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
