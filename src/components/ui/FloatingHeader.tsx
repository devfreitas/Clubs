import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { Typography, Spacing, Radius, Shadow } from '../../constants/theme';

/** Botão de voltar redondo e opaco: legível sobre qualquer conteúdo que passe por trás. */
export function FloatingBackButton() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  if (!navigation.canGoBack()) return null;
  return (
    <Pressable
      onPress={() => navigation.goBack()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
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

/** Título em cápsula, na mesma linguagem da tab bar. Vazio não desenha nada. */
export function FloatingTitle({ children }: { children?: React.ReactNode }) {
  const { colors } = useTheme();
  if (children == null || children === '') return null;
  return (
    <View
      style={[
        styles.title,
        Shadow.sm,
        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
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
