import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing } from '../constants/theme';

/** Altura do alvo de toque de cada aba (≥ 44pt). */
export const TAB_ITEM_SIZE = 48;
/** Cápsula: item + padding vertical (sm × 2) + borda (1 × 2). */
export const TAB_CAPSULE_HEIGHT = TAB_ITEM_SIZE + Spacing.sm * 2 + 2;

/** Espaço entre a base da tela e a cápsula (respeita a área segura). */
export function useTabBarBottomGap() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, Spacing.md);
}

/**
 * A tab bar flutua sobre as telas (o conteúdo passa por trás dela).
 * Use este valor como `paddingBottom` do conteúdo rolável para que o
 * último item possa ser rolado até ficar totalmente acima da barra.
 */
export function useTabBarInset() {
  const gap = useTabBarBottomGap();
  return TAB_CAPSULE_HEIGHT + gap + Spacing.sm + Spacing.lg;
}
