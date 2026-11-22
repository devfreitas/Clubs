import React from 'react';
import { View, Text, StyleSheet, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing } from '../../constants/theme';

interface ScreenHeaderProps {
  title: string;
  /** Linha pequena acima do título (saudação, contexto). */
  eyebrow?: string;
  /** Texto de apoio abaixo do título. */
  subtitle?: string;
  /** Ações alinhadas à direita do título. */
  right?: React.ReactNode;
  /**
   * Soma a área segura superior. Use `true` nas telas raiz das tabs, que
   * não têm header nativo.
   */
  safeArea?: boolean;
}

/**
 * Título editorial das telas raiz (Clubes, Agenda, Avisos, Perfil).
 * Título em Lora, eyebrow e subtítulo em Inter — "Editorial Title Rule".
 */
export default function ScreenHeader({
  title,
  eyebrow,
  subtitle,
  right,
  safeArea = true,
}: ScreenHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Fallback no Android caso o inset venha 0 (edge-to-edge sem provider).
  const topInset =
    insets.top > 0 ? insets.top : Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: (safeArea ? topInset : 0) + Spacing.xl },
      ]}
    >
      <View style={styles.textBlock}>
        {eyebrow ? (
          <Text
            style={[styles.eyebrow, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {eyebrow}
          </Text>
        ) : null}

        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
          numberOfLines={2}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  textBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  eyebrow: {
    fontSize: Typography.size.xs,
    fontFamily: Typography.fontFamily.bodyBold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: Typography.size['3xl'],
    fontFamily: Typography.fontFamily.display,
    lineHeight: Typography.size['3xl'] * Typography.lineHeight.tight,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.body,
    lineHeight: Typography.size.md * Typography.lineHeight.normal,
    marginTop: Spacing.xs,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingBottom: 2,
  },
});
