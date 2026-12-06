import { t } from '../i18n';

/** Traduz mensagens conhecidas do Supabase Auth para o idioma atual. */
export function friendlyAuthError(message: string | undefined | null): string {
  const m = (message || '').toLowerCase();
  if (!m) return t('a.err.generic');
  if (m.includes('invalid login credentials')) return t('a.err.badCreds');
  if (m.includes('already registered') || m.includes('already been registered')) return t('a.err.alreadyRegistered');
  if (m.includes('rate limit') || m.includes('too many')) return t('a.err.rateLimit');
  if (m.includes('network') || m.includes('fetch failed') || m.includes('failed to fetch')) return t('a.err.network');
  if (m.includes('email not confirmed')) return t('a.err.notConfirmed');
  return message as string;
}
