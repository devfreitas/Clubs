import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { AuthStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';

// ─── Validação ───────────────────────────────────────────────────────────────

const schema = z.object({
  email: z.string().email('E-mail inválido'),
});

type FormData = z.infer<typeof schema>;
type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

// ─── Componente ──────────────────────────────────────────────────────────────

export default function ForgotPasswordScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [sent, setSent] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(
      data.email.trim(),
      { redirectTo: 'clubes://reset-password' }
    );

    if (error) {
      setAuthError(error.message);
      return;
    }

    setSent(true);
  }

  // ── Estado: e-mail enviado ──────────────────────────────────────────────────
  if (sent) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.successIcon]}>📬</Text>
        <Text style={[styles.successTitle, { color: colors.text }]}>
          E-mail enviado!
        </Text>
        <Text style={[styles.successBody, { color: colors.textSecondary }]}>
          Enviamos as instruções para{'\n'}
          <Text style={{ color: colors.accent, fontFamily: Typography.fontFamily.bodyMedium }}>
            {getValues('email')}
          </Text>
        </Text>
        <Pressable onPress={() => navigation.navigate('Login')} style={styles.backBtn}>
          <Text style={[styles.link, { color: colors.accent }]}>
            Voltar para o login
          </Text>
        </Pressable>
      </View>
    );
  }

  // ── Formulário ──────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Redefinir senha
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Informe seu e-mail e enviaremos um link para redefinir sua senha.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="E-mail"
                placeholder="voce@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => handleSubmit(onSubmit)()}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.email?.message}
              />
            )}
          />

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

          <Button
            label="Enviar link"
            onPress={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
          />
        </View>

        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backRow}
        >
          <Text style={[styles.link, { color: colors.accent }]}>
            ← Voltar
          </Text>
        </Pressable>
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
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
  },
  subtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * 1.6,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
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
  backRow: {
    alignSelf: 'center',
  },
  link: {
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodySemiBold,
  },

  // ── Success state ──────────────────────────────────────────────────────────
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  successIcon: {
    fontSize: 56,
  },
  successTitle: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    textAlign: 'center',
  },
  successBody: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    textAlign: 'center',
    lineHeight: Typography.size.md * 1.6,
  },
  backBtn: {
    marginTop: Spacing.sm,
  },
});
