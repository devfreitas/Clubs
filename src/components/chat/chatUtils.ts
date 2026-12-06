import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { enUS, ptBR } from 'date-fns/locale';
import { useLang } from '../../i18n';
import type { ClubMessage, MessageReaction } from '../../types';

export const QUICK_EMOJIS = ['❤️', '😂', '👍', '😮', '😢', '🙏'];

export function useDateLocale() {
  return useLang() === 'en' ? enUS : ptBR;
}

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** UUID v4 gerado no cliente: o id da mensagem otimista é o mesmo do servidor. */
export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function authorOf(m?: Pick<ClubMessage, 'user'> | null, fallback = 'Membro'): string {
  return m?.user?.nickname?.trim() || m?.user?.full_name || fallback;
}

export interface ReactionGroup {
  emoji: string;
  count: number;
  mine: boolean;
}

export function groupReactions(list: MessageReaction[] | undefined, me?: string): ReactionGroup[] {
  if (!list?.length) return [];
  const map = new Map<string, ReactionGroup>();
  for (const r of list) {
    const g = map.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    g.count += 1;
    if (r.user_id === me) g.mine = true;
    map.set(r.emoji, g);
  }
  return [...map.values()];
}

/** Texto curto de uma mensagem para citações e faixa de fixada. */
export function excerptOf(m: Pick<ClubMessage, 'content' | 'image_url' | 'kind'>, photoLabel: string, eventLabel: string, pollLabel: string) {
  const text = (m.content ?? '').replace(/^> [^\n]+\n\n/, '').replace(/\s+/g, ' ').trim();
  if (text) return text.slice(0, 90);
  if (m.image_url) return `📷 ${photoLabel}`;
  if (m.kind === 'event') return `📅 ${eventLabel}`;
  if (m.kind === 'poll') return `🗳️ ${pollLabel}`;
  return '';
}

export function isRemoteUri(uri?: string | null) {
  return !!uri && /^https?:/i.test(uri);
}
