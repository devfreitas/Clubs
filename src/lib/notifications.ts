import { Linking, Platform } from 'react-native';
import { supabase } from './supabase';
import { navigateInTab, navigationRef } from '../navigation/navigationRef';

// Carregamento seguro: na web (ou sem o módulo nativo) tudo vira no-op.
let Notifications: typeof import('expo-notifications') | null = null;
let Device: typeof import('expo-device') | null = null;
let Constants: any = null;
if (Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    Device = require('expo-device');
    Constants = require('expo-constants').default;
  } catch {
    Notifications = null;
  }
}

export interface PushTarget {
  screen?: 'ClubChat' | 'EventDetail' | 'PollDetail' | string;
  params?: Record<string, any>;
}

let handlerSet = false;
let currentToken: string | null = null;
let pending: PushTarget | null = null;

/** Mostra o aviso mesmo com o app aberto. */
export function setupNotificationHandler() {
  if (!Notifications || handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

function openTarget(target: PushTarget): boolean {
  if (!target.screen) return true;
  const ok = navigateInTab('Clubs', target.screen, target.params);
  return ok;
}

/** Navega para o destino; se o navegador ainda não está pronto, guarda para depois. */
export function goToTarget(target: PushTarget) {
  if (!openTarget(target)) pending = target;
}

export function flushPendingTarget() {
  if (pending && navigationRef.isReady() && openTarget(pending)) pending = null;
}

/** Escuta toques em notificações (inclusive a que abriu o app). Retorna a função de limpeza. */
export function startNotificationListeners(): () => void {
  if (!Notifications) return () => {};
  setupNotificationHandler();

  const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
    const data = resp.notification.request.content.data as PushTarget | undefined;
    if (data?.screen) goToTarget(data);
  });

  try {
    const last = Notifications.getLastNotificationResponse?.();
    const data = last?.notification.request.content.data as PushTarget | undefined;
    if (data?.screen) goToTarget(data);
  } catch {}

  return () => sub.remove();
}

/** Pede permissão, pega o token Expo e salva em push_tokens. Nunca lança. */
export async function registerForPush(userId: string): Promise<string | null> {
  try {
    if (!Notifications || !Device) return null;
    if (!Device.isDevice) return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Cenaculum',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return null;

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) {
      if (__DEV__) {
        console.warn('[push] projectId do EAS ausente. Rode "npx eas-cli init" (veja docs/guia-push-e-login.md).');
      }
      return null;
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (!token) return null;
    currentToken = token;

    await supabase.from('push_tokens').upsert(
      { token, user_id: userId, platform: Platform.OS, updated_at: new Date().toISOString() },
      { onConflict: 'token' }
    );
    return token;
  } catch (e) {
    if (__DEV__) console.warn('[push] falha ao registrar', e);
    return null;
  }
}

/** Remove o token deste aparelho (chamar ANTES do signOut, com a sessão ainda ativa). */
export async function unregisterPush() {
  try {
    if (currentToken) {
      await supabase.from('push_tokens').delete().eq('token', currentToken);
      currentToken = null;
    }
  } catch {}
}

export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export async function getPushPermission(): Promise<PushPermission> {
  if (!Notifications) return 'unavailable';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status as PushPermission;
  } catch {
    return 'unavailable';
  }
}

export function openSystemSettings() {
  void Linking.openSettings();
}
