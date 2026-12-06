import { Linking } from 'react-native';
import * as ExpoLinking from 'expo-linking';

import { useAuthStore } from '../store/authStore';
import { navigateInTab } from '../navigation/navigationRef';

/** Convite por link: cenaculum://join/CODIGO */
export function inviteLink(code: string): string {
  return ExpoLinking.createURL(`join/${code}`);
}

// ─── Convite pendente (link aberto antes do login) ───────────────────────────

let pendingJoinCode: string | null = null;

export function consumePendingJoin(): boolean {
  if (!pendingJoinCode) return false;
  const code = pendingJoinCode;
  if (navigateInTab('Clubs', 'JoinClub', { code })) {
    pendingJoinCode = null;
    return true;
  }
  return false;
}

function routeOf(url: string): string {
  const noScheme = url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const noQuery = noScheme.split('#')[0].split('?')[0];
  return noQuery.replace(/^--\//, '').replace(/^\/+/, '').replace(/\/+$/, '');
}

/** Trata links do app (hoje, só convites). Seguro de chamar com URLs que não são nossas. */
export function handleAppUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const route = routeOf(url);
  if (route.startsWith('join/')) {
    const code = decodeURIComponent(route.slice('join/'.length)).trim();
    if (!code) return false;
    pendingJoinCode = code;
    if (useAuthStore.getState().user) consumePendingJoin();
    return true;
  }
  return false;
}

/** Liga o app aos links: URL de abertura + links recebidos com o app aberto. */
export function startLinkListener(): () => void {
  void Linking.getInitialURL().then((u) => {
    if (u) handleAppUrl(u);
  });
  const sub = Linking.addEventListener('url', ({ url }) => {
    handleAppUrl(url);
  });
  return () => sub.remove();
}
