import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { Colors, Typography } from '../constants/theme';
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
  return {
    ...getStackScreenOptions(colors),
    headerTransparent: true,
    headerStyle: { backgroundColor: 'transparent' },
    headerBackVisible: false,
    headerLeft: () => React.createElement(FloatingBackButton),
    headerTitle: ({ children }) => React.createElement(FloatingTitle, null, children),
  };
}
