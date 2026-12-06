import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Shadow } from '../../constants/theme';
import { useT } from '../../i18n';

/** Botão de voltar redondo e opaco: legível sobre qualquer conteúdo que passe por trás. */
export function FloatingBackButton() {
  const t = useT();
  const navigation = useNavigation();
  const { colors } = useTheme();
  if (!navigation.canGoBack()) return null;
  return (
    <Pressable
      onPress={() => navigation.goBack()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('a.common.back')}
      style={({ pressed }) => [
        styles.back,
        Shadow.sm,
        {
          backgroundColor: colors.surfaceElevated,
          borderColor: colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="chevron-back" size={22} color={colors.text} />
    </Pressable>
  );
}

/**
 * Botão de ícone do cabeçalho (ex.: engrenagem). No iOS o sistema já desenha o fundo
 * (vidro no iOS 26), então fica só o ícone; no Android é um círculo opaco como o voltar.
 */
export function FloatingIconButton({
  icon,
  onPress,
  label,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  label: string;
}) {
  const { colors } = useTheme();
  const ios = Platform.OS === 'ios';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.back,
        !ios && Shadow.sm,
        !ios && { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ios && { borderWidth: 0, backgroundColor: 'transparent' },
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={ios ? 22 : 20} color={colors.text} />
    </Pressable>
  );
}

/** Título em cápsula, na mesma linguagem da tab bar. Vazio não desenha nada. */
export function FloatingTitle({ children }: { children?: React.ReactNode }) {
  const { colors } = useTheme();
  if (children == null || children === '') return null;
  // No iOS o sistema já envolve o título num fundo próprio; evitar cápsula dupla.
  const bare = Platform.OS === 'ios';
  return (
    <View
      style={[
        styles.title,
        !bare && Shadow.sm,
        bare
          ? { backgroundColor: 'transparent', borderWidth: 0 }
          : { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
      ]}
    >
      {typeof children === 'string' ? (
        <Text numberOfLines={1} style={[styles.titleText, { color: colors.text }]}>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    maxWidth: 260,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
  },
  titleText: {
    fontSize: Typography.size.md,
    fontFamily: Typography.fontFamily.display,
  },
});
