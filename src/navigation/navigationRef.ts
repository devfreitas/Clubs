import { createNavigationContainerRef } from '@react-navigation/native';

/** Referência global para navegar fora de componentes (push, deep links). */
export const navigationRef = createNavigationContainerRef<any>();

/** Abre uma tela dentro de uma aba (Clubs/Agenda/...), seja qual for a aba atual. */
export function navigateInTab(tab: string, screen: string, params?: object) {
  if (!navigationRef.isReady()) return false;
  navigationRef.navigate('Main', { screen: tab, params: { screen, params } });
  return true;
}
