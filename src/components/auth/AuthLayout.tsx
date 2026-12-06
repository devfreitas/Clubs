import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';
import CenaculumLogo from '../ui/CenaculumLogo';
import { registerIntroTarget } from '../../lib/introTarget';
import { useT } from '../../i18n';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Conteúdo fixado no rodapé (ex.: "Já tem conta? Entrar"). */
  footer?: React.ReactNode;
  /** Se informado, exibe a seta de voltar no topo. */
  onBack?: () => void;
  /** Destaca o emblema centralizado acima do título (tela de Login). */
  heroLogo?: boolean;
  /** Valor numérico incremental para disparar um leve shake horizontal em caso de erro. */
  shakeTrigger?: number;
}

/**
 * Casca editorial das telas de autenticação.
 * Sem card em volta do formulário: os campos descansam direto sobre o fundo
 * (Border-Over-Shadow), com a marca no topo e o título em Lora.
 */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  onBack,
  heroLogo = false,
  shakeTrigger = 0,
}: AuthLayoutProps) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // A abertura animada "pousa" o emblema exatamente sobre esta logo.
  const logoRef = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(
    () =>
      registerIntroTarget(
        () =>
          new Promise((resolve) => {
            const node = logoRef.current;
            if (!node) return resolve(null);
            node.measureInWindow((x, y, width, height) =>
              resolve(width > 0 ? { x, y, width, height } : null)
            );
          })
      ),
    []
  );

  const [logoAnim] = useState(() => new Animated.Value(0));
  const [headingAnim] = useState(() => new Animated.Value(0));
  const [formAnim] = useState(() => new Animated.Value(0));
  const [shakeX] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    Animated.stagger(70, [
      Animated.timing(logoAnim, {
        toValue: 1,
        duration: 280,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(headingAnim, {
        toValue: 1,
        duration: 300,
        easing: ease,
        useNativeDriver: true,
      }),
      Animated.timing(formAnim, {
        toValue: 1,
        duration: 320,
        easing: ease,
        useNativeDriver: true,
      }),
    ]).start();
  }, [logoAnim, headingAnim, formAnim]);

  useEffect(() => {
    if (!shakeTrigger) return;
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -7, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 7, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -5, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 4, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  }, [shakeTrigger, shakeX]);

  const fadeTranslate = (anim: Animated.Value, distance: number) => ({
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + Spacing.lg,
            paddingBottom: Math.max(insets.bottom, Spacing.lg) + Spacing.lg,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Marca ── */}
        <Animated.View
          style={[
            styles.topRow,
            heroLogo && styles.topRowHero,
            fadeTranslate(logoAnim, 8),
          ]}
        >
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('a.common.back')}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </Pressable>
          ) : heroLogo ? (
            <View style={styles.heroBrand}>
              <View ref={logoRef} collapsable={false}>
                <CenaculumLogo size={76} />
              </View>
              <Text style={[styles.wordmarkHero, { color: colors.text }]}>
                Cenaculum
              </Text>
            </View>
          ) : (
            <View style={styles.brand}>
              <View ref={logoRef} collapsable={false}>
                <CenaculumLogo size={40} />
              </View>
              <Text style={[styles.wordmark, { color: colors.text }]}>
                Cenaculum
              </Text>
            </View>
          )}
        </Animated.View>

        {/* ── Título ── */}
        <Animated.View
          style={[
            styles.heading,
            heroLogo && styles.headingHero,
            fadeTranslate(headingAnim, 12),
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              heroLogo && { textAlign: 'center' },
              { color: colors.text },
            ]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                heroLogo && { textAlign: 'center' },
                { color: colors.textSecondary },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </Animated.View>

        {/* ── Formulário ── */}
        <Animated.View
          style={[
            styles.form,
            fadeTranslate(formAnim, 14),
            { transform: [{ translateY: formAnim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { translateX: shakeX }] },
          ]}
        >
          {children}
        </Animated.View>

        {/* ── Rodapé ── */}
        {footer ? (
          <Animated.View style={[styles.footer, fadeTranslate(formAnim, 10)]}>
            {footer}
          </Animated.View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: Spacing.xl,
  },
  topRow: {
    minHeight: 44,
    justifyContent: 'center',
  },
  topRowHero: {
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  heroBrand: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  wordmarkHero: {
    fontSize: Typography.size['2xl'],
    fontFamily: Typography.fontFamily.display,
    letterSpacing: -0.3,
  },
  headingHero: {
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  wordmark: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    letterSpacing: -0.2,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    marginTop: Spacing['2xl'],
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.size['4xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['4xl'] * Typography.lineHeight.tight,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * Typography.lineHeight.normal,
  },
  form: {
    gap: Spacing.lg,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: Spacing['2xl'],
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
});
