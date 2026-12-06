import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Easing,
  BackHandler,
  AccessibilityInfo,
} from 'react-native';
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
import { useLang, useT } from '../../i18n';
import { friendlyAuthError } from '../../lib/authErrors';

// ─── Validação ───────────────────────────────────────────────────────────────

const makeSchema = (t: (k: string) => string) =>
  z
    .object({
      full_name: z
        .string()
        .min(2, t('a.reg.val.name2'))
        .max(60, t('a.reg.val.name60')),
      email: z.string().email(t('a.val.email')),
      password: z
        .string()
        .min(8, t('a.reg.val.min8'))
        .regex(/[A-Z]/, t('a.reg.val.upper'))
        .regex(/[0-9]/, t('a.reg.val.number')),
      confirm_password: z.string().min(1, t('a.reg.val.repeat')),
    })
    .refine((v) => v.password === v.confirm_password, {
      message: t('a.reg.val.mismatch'),
      path: ['confirm_password'],
    });

type FormData = z.infer<ReturnType<typeof makeSchema>>;
type Field = keyof FormData;

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

// Regras exibidas ao vivo enquanto a pessoa digita a senha
const PASSWORD_RULES: { label: string; test: (v: string) => boolean }[] = [
  { label: 'a.reg.rule8', test: (v) => v.length >= 8 },
  { label: 'a.reg.ruleUpper', test: (v) => /[A-Z]/.test(v) },
  { label: 'a.reg.ruleNumber', test: (v) => /[0-9]/.test(v) },
];

/** Uma pergunta por tela (prompt/help são chaves de tradução). */
const STEPS: { field: Field; prompt: string; help: string }[] = [
  { field: 'full_name', prompt: 'a.reg.name.prompt', help: 'a.reg.name.help' },
  { field: 'email', prompt: 'a.reg.email.prompt', help: 'a.reg.email.help' },
  { field: 'password', prompt: 'a.reg.pass.prompt', help: 'a.reg.pass.help' },
  { field: 'confirm_password', prompt: 'a.reg.confirm.prompt', help: 'a.reg.confirm.help' },
];
const LAST = STEPS.length - 1;
const SHIFT = 28; // deslocamento horizontal da transição

// ─── Componente ──────────────────────────────────────────────────────────────

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const t = useT();
  const lang = useLang();
  const schema = useMemo(() => makeSchema(t), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const { initialize } = useAuthStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [shake, setShake] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const busy = useRef(false);
  const [fade] = useState(() => new Animated.Value(1));
  const [slide] = useState(() => new Animated.Value(0));

  const {
    control,
    handleSubmit,
    trigger,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { full_name: '', email: '', password: '', confirm_password: '' },
  });

  const passwordValue = useWatch({ control, name: 'password' }) ?? '';

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  // ── Transição entre etapas: sai deslizando, entra do lado oposto ──
  function go(to: number) {
    if (busy.current || to === step || to < 0 || to > LAST) return;
    busy.current = true;
    const dir = to > step ? 1 : -1;

    if (reduceMotion) {
      setStep(to);
      busy.current = false;
      return;
    }

    Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: 110,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: -dir * SHIFT,
        duration: 110,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStep(to);
      slide.setValue(dir * SHIFT);
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(slide, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        busy.current = false;
      });
    });
  }

  // Botão físico de voltar do Android volta uma etapa
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 0 && navigation.isFocused()) {
        go(step - 1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, reduceMotion, navigation]);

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
        // Volta para a etapa do e-mail, onde o problema está
        setError('email', { message: t('a.err.alreadyRegistered') });
        setShake((n) => n + 1);
        go(1);
      } else if (error.message.toLowerCase().includes('rate limit')) {
        setAuthError(t('a.reg.rateLimit'));
      } else {
        setAuthError(friendlyAuthError(error.message));
      }
      return;
    }

    await initialize();
  }

  async function next() {
    if (busy.current || isSubmitting) return;
    const field = STEPS[step].field;

    let ok = await trigger(field);
    if (ok && field === 'confirm_password') {
      const { password, confirm_password } = getValues();
      if (password !== confirm_password) {
        setError('confirm_password', { message: t('a.reg.val.mismatch') });
        ok = false;
      }
    }
    if (!ok) {
      setShake((n) => n + 1);
      return;
    }

    if (step < LAST) {
      go(step + 1);
    } else {
      void handleSubmit(onSubmit)();
    }
  }

  function back() {
    if (step > 0) go(step - 1);
  }

  const cfg = STEPS[step];

  function renderField() {
    switch (cfg.field) {
      case 'full_name':
        return (
          <Controller
            key="full_name"
            control={control}
            name="full_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                autoFocus
                label={t('a.reg.nameLabel')}
                icon="person-outline"
                placeholder={t('a.reg.namePh')}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                onSubmitEditing={next}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.full_name?.message}
              />
            )}
          />
        );
      case 'email':
        return (
          <Controller
            key="email"
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                autoFocus
                label={t('a.login.email')}
                icon="mail-outline"
                placeholder={t('a.login.emailPh')}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={next}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.email?.message}
              />
            )}
          />
        );
      case 'password':
        return (
          <View key="password" style={styles.passwordGroup}>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  autoFocus
                  label={t('a.reg.passLabel')}
                  icon="lock-closed-outline"
                  placeholder={t('a.reg.passPh')}
                  passwordToggle
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
                  onSubmitEditing={next}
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
                      {t(rule.label)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        );
      case 'confirm_password':
        return (
          <Controller
            key="confirm_password"
            control={control}
            name="confirm_password"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                autoFocus
                label={t('a.reg.confirmLabel')}
                icon="lock-closed-outline"
                placeholder={t('a.reg.confirmPh')}
                passwordToggle
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={next}
                onChangeText={onChange}
                onBlur={onBlur}
                value={value}
                error={errors.confirm_password?.message}
              />
            )}
          />
        );
    }
  }

  return (
    <AuthLayout
      title={t('a.reg.title')}
      shakeTrigger={shake}
      footer={
        <>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            {t('a.reg.haveAccount')}
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            hitSlop={12}
            accessibilityRole="link"
            style={styles.footerLink}
          >
            <Text style={[styles.link, { color: colors.accent }]}>{t('a.reg.signIn')}</Text>
          </Pressable>
        </>
      }
    >
      {/* Progresso */}
      <View style={styles.progressRow}>
        <View style={styles.backSlot}>
          {step > 0 ? (
            <Pressable
              onPress={back}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('a.reg.backStep')}
              style={({ pressed }) => [
                styles.backBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={18} color={colors.text} />
            </Pressable>
          ) : null}
        </View>

        <View
          style={styles.segments}
          accessible
          accessibilityLabel={t('a.reg.stepOf', { n: step + 1, total: STEPS.length })}
        >
          {STEPS.map((s, i) => (
            <View
              key={s.field}
              style={[
                styles.segment,
                { backgroundColor: i <= step ? colors.accent : colors.border },
              ]}
            />
          ))}
        </View>

        <Text style={[styles.counter, { color: colors.textSecondary }]}>
          {step + 1}/{STEPS.length}
        </Text>
      </View>

      {/* Etapa atual */}
      <Animated.View
        style={[
          styles.stepBox,
          { opacity: fade, transform: [{ translateX: slide }] },
        ]}
      >
        <View style={styles.promptBox}>
          <Text
            accessibilityRole="header"
            style={[styles.prompt, { color: colors.text }]}
          >
            {t(cfg.prompt)}
          </Text>
          <Text style={[styles.help, { color: colors.textSecondary }]}>
            {t(cfg.help)}
          </Text>
        </View>

        {renderField()}

        {authError ? <AuthErrorBox message={authError} /> : null}
      </Animated.View>

      <Button
        label={step === LAST ? t('a.reg.create') : t('a.reg.continue')}
        onPress={next}
        loading={isSubmitting}
        size="lg"
        style={styles.cta}
      />


      {step === LAST ? (
        <Text style={[styles.terms, { color: colors.textSecondary }]}>
          {t('a.reg.terms')}
        </Text>
      ) : null}
    </AuthLayout>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 36,
  },
  backSlot: {
    width: 36,
    height: 36,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segments: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  counter: {
    width: 36,
    textAlign: 'right',
    fontSize: Typography.size.sm,
    fontFamily: Typography.fontFamily.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  stepBox: {
    gap: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  promptBox: {
    gap: Spacing.xs,
  },
  prompt: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['2xl'] * Typography.lineHeight.tight,
  },
  help: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * Typography.lineHeight.normal,
  },
  passwordGroup: {
    gap: Spacing.md,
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
