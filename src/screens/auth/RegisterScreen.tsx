import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { AuthStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';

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

// ─── Componente ──────────────────────────────────────────────────────────────

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { initialize } = useAuthStore();
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const emailRef = useRef<any>(null);
  const passRef  = useRef<any>(null);
  const confRef  = useRef<any>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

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

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Logo ── */}
        <View style={styles.header}>
          <Text style={[styles.appName, { color: colors.accent }]}>
            Clubes
          </Text>
          <Text style={[styles.tagline, { color: colors.textSecondary }]}>
            Crie sua conta e comece a explorar
          </Text>
        </View>

        {/* ── Card de formulário ── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Criar conta
          </Text>

          {/* Nome */}
          <Controller
            control={control}
            name="full_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Nome completo"
                placeholder="Seu nome"
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.full_name?.message}
              />
            )}
          />

          {/* E-mail */}
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                ref={emailRef}
                label="E-mail"
                placeholder="voce@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passRef.current?.focus()}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.email?.message}
              />
            )}
          />

          {/* Senha */}
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                ref={passRef}
                label="Senha"
                placeholder="••••••••"
                secureTextEntry={!showPass}
                autoCapitalize="none"
                returnKeyType="next"
                onSubmitEditing={() => confRef.current?.focus()}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.password?.message}
                rightElement={
                  <Pressable onPress={() => setShowPass((v) => !v)} hitSlop={8}>
                    <Text style={{ color: colors.textSecondary, fontSize: Typography.size.sm }}>
                      {showPass ? 'Ocultar' : 'Ver'}
                    </Text>
                  </Pressable>
                }
              />
            )}
          />

          {/* Confirmar senha */}
          <Controller
            control={control}
            name="confirm_password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                ref={confRef}
                label="Confirmar senha"
                placeholder="••••••••"
                secureTextEntry={!showPass}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={() => handleSubmit(onSubmit)()}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.confirm_password?.message}
              />
            )}
          />

          {/* Erro de auth */}
          {authError ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: `${colors.error}18`, borderColor: `${colors.error}44` },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.error }]}>
                {authError}
              </Text>
            </View>
          ) : null}

          {/* CTA */}
          <Button
            label="Criar conta"
            onPress={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
            style={styles.cta}
          />

          <Text style={[styles.terms, { color: colors.textDisabled }]}>
            Ao criar uma conta você concorda com os nossos Termos de Uso e
            Política de Privacidade.
          </Text>
        </View>

        {/* ── Ir para login ── */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Já tem conta?{' '}
          </Text>
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={[styles.link, { color: colors.accent }]}>Entrar</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  appName: {
    fontSize: Typography.size['4xl'],
    fontFamily: Typography.fontFamily.display,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  cardTitle: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    marginBottom: Spacing.xs,
  },
  errorBox: {
    borderRadius: Radius.sm,
    borderWidth: 1,
    padding: Spacing.md,
  },
  errorText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  cta: {
    marginTop: Spacing.xs,
  },
  terms: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.xs * 1.6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  footerText: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
  },
  link: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },
});
