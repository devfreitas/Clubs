import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { Platform } from 'react-native';
import { Colors, Motion, Typography } from '../constants/theme';
import { FloatingBackButton, FloatingTitle } from '../components/ui/FloatingHeader';

type ThemeColors = typeof Colors.dark | typeof Colors.light;

/**
 * Header nativo padrão das telas internas (detalhe, modais, formulários).
 * - Mesmo fundo do conteúdo, sem linha divisória: o título "pousa" na página.
 * - Título em Lora Bold (Editorial Title Rule).
 * - Botão de voltar só com a seta, sem o rótulo da tela anterior.
 */
export function getStackScreenOptions(
  colors: ThemeColors
): NativeStackNavigationOptions {
  return {
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.text,
    headerTitleStyle: {
      fontFamily: Typography.fontFamily.display,
      fontSize: Typography.size.lg,
      color: colors.text,
    },
    headerTitleAlign: 'center',
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: colors.background },
    // Transições: tokens Motion (iOS respeita a duração; Android usa o padrão do sistema)
    animation: 'slide_from_right',
    animationDuration: Motion.duration.base + 50,
  };
}

/**
 * Cabeçalho flutuante: transparente, só com um botão de voltar redondo e o título em
 * cápsula. O conteúdo passa por trás, como na tab bar. As telas usam `useHeaderInset()`
 * para começar abaixo dele.
 */
export function getFloatingStackScreenOptions(
  colors: ThemeColors
): NativeStackNavigationOptions {
  if (Platform.OS === 'ios') {
    // iOS: botão de voltar nativo (no iOS 26 já vem com vidro; um botão próprio
    // dentro dele aparecia duplicado).
    return {
      ...getStackScreenOptions(colors),
      headerTransparent: true,
      headerStyle: { backgroundColor: 'transparent' },
      headerBackVisible: true,
      headerBackButtonDisplayMode: 'minimal',
      headerTintColor: colors.text,
      headerLeft: undefined,
      headerTitle: ({ children }) => React.createElement(FloatingTitle, null, children),
    };
  }
  return {
    ...getStackScreenOptions(colors),
    headerTransparent: true,
    headerStyle: { backgroundColor: 'transparent' },
    headerBackVisible: false,
    headerLeft: () => React.createElement(FloatingBackButton),
    headerTitle: ({ children }) => React.createElement(FloatingTitle, null, children),
  };
}
