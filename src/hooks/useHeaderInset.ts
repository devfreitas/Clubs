import { useHeaderHeight } from '@react-navigation/elements';
import { Spacing } from '../constants/theme';

/**
 * O cabeçalho das telas internas flutua sobre o conteúdo (é transparente), então o
 * conteúdo começa sob ele. Use este valor como `paddingTop` do conteúdo rolável
 * para que o primeiro item comece logo abaixo do botão de voltar e possa rolar por trás.
 */
export function useHeaderInset() {
  return useHeaderHeight() + Spacing.md;
}
