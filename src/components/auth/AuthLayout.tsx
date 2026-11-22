import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius } from '../../constants/theme';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Conteúdo fixado no rodapé (ex.: "Já tem conta? Entrar"). */
  footer?: React.ReactNode;
  /** Se informado, exibe a seta de voltar no topo. */
  onBack?: () => void;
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
}: AuthLayoutProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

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
        <View style={styles.topRow}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Voltar"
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
          ) : (
            <View style={styles.brand}>
              <View
                style={[
                  styles.monogram,
                  { backgroundColor: colors.accentMuted },
                ]}
              >
                <Text style={[styles.monogramLetter, { color: colors.accent }]}>
                  C
                </Text>
              </View>
              <Text style={[styles.wordmark, { color: colors.text }]}>
                Cenaculum
              </Text>
            </View>
          )}
        </View>

        {/* ── Título ── */}
        <View style={styles.heading}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {/* ── Formulário ── */}
        <View style={styles.form}>{children}</View>

        {/* ── Rodapé ── */}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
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
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  monogram: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramLetter: {
    fontSize: Typography.size.xl,
    fontFamily: Typography.fontFamily.display,
    marginTop: -1,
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
