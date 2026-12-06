import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import { resetPasswordUrl } from '../../lib/authLinks';
import { Typography, Spacing, Radius } from '../../constants/theme';
import type { AuthStackParamList } from '../../types';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthErrorBox from '../../components/auth/AuthErrorBox';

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
      { redirectTo: resetPasswordUrl() }
    );

    if (error) {
      setAuthError(error.message);
      return;
    }

    setSent(true);
  }

  const submit = () => {
    void handleSubmit(onSubmit)();
  };

  // ── Estado: e-mail enviado ──────────────────────────────────────────────────
  if (sent) {
    return (
      <AuthLayout
        title="Confira seu e-mail"
        subtitle={`Enviamos as instruções para ${getValues('email').trim()}. O link pode levar alguns minutos para chegar.`}
        onBack={() => navigation.goBack()}
      >
        <View
          style={[
            styles.sentBadge,
            { backgroundColor: `${colors.success}18`, borderColor: `${colors.success}44` },
          ]}
        >
          <Ionicons name="mail-open-outline" size={20} color={colors.success} />
          <Text style={[styles.sentText, { color: colors.text }]}>
            Não chegou? Veja a caixa de spam ou tente novamente.
          </Text>
        </View>

        <Button
          label="Voltar para o login"
          onPress={() => navigation.navigate('Login')}
          size="lg"
        />
        <Button
          label="Usar outro e-mail"
          variant="ghost"
          onPress={() => setSent(false)}
        />
      </AuthLayout>
    );
  }

  // ── Formulário ──────────────────────────────────────────────────────────────
  return (
    <AuthLayout
      title="Redefinir senha"
      subtitle="Informe seu e-mail e enviaremos um link para você criar uma nova senha."
      onBack={() => navigation.goBack()}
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
            returnKeyType="done"
            onSubmitEditing={submit}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={errors.email?.message}
          />
        )}
      />

      {authError ? <AuthErrorBox message={authError} /> : null}

      <Button
        label="Enviar link"
        onPress={submit}
        loading={isSubmitting}
        size="lg"
      />
    </AuthLayout>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  sentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  sentText: {
    flex: 1,
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.sm * Typography.lineHeight.normal,
  },
});
