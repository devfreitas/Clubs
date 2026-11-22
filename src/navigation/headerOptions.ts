import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { Colors, Typography } from '../constants/theme';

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
