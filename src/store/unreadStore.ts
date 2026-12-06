import { useEffect } from 'react';
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useAuthStore } from './authStore';

interface UnreadState {
  counts: Record<string, number>;
  activeClubId: string | null;
  fetch: () => Promise<void>;
  setActive: (clubId: string | null) => void;
  /** Zera o contador e devolve a leitura anterior (ISO) para o marcador "novas mensagens". */
  markRead: (clubId: string) => Promise<string | null>;
  bump: (clubId: string) => void;
  reset: () => void;
}

export const useUnreadStore = create<UnreadState>((set, get) => ({
  counts: {},
  activeClubId: null,

  fetch: async () => {
    try {
      const { data, error } = await supabase.rpc('club_unread_counts');
      if (error) throw error;
      const next: Record<string, number> = {};
      for (const r of (data ?? []) as { club_id: string; unread: number | string }[]) {
        next[r.club_id] = Number(r.unread) || 0;
      }
      // o clube aberto no momento nunca fica com contador
      const active = get().activeClubId;
      if (active) next[active] = 0;
      set({ counts: next });
    } catch {
      // silencioso: o contador é só conveniência
    }
  },

  setActive: (activeClubId) => set({ activeClubId }),

  markRead: async (clubId) => {
    set({ counts: { ...get().counts, [clubId]: 0 } });
    try {
      const { data, error } = await supabase.rpc('mark_club_read', { p_club_id: clubId });
      if (error) throw error;
      return (data as string | null) ?? null;
    } catch {
      return null;
    }
  },

  bump: (clubId) => {
    const c = get().counts;
    set({ counts: { ...c, [clubId]: (c[clubId] ?? 0) + 1 } });
  },

  reset: () => set({ counts: {}, activeClubId: null }),
}));

export function useClubUnread(clubId: string): number {
  return useUnreadStore((s) => s.counts[clubId] ?? 0);
}

export function useTotalUnread(): number {
  return useUnreadStore((s) =>
    Object.values(s.counts).reduce((a, b) => a + b, 0)
  );
}

/**
 * Mantém os contadores em dia: busca ao entrar, escuta novas mensagens em tempo real
 * e limpa ao sair. Montar uma vez, dentro do navegador principal.
 */
export function useUnreadSync() {
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!userId) {
      useUnreadStore.getState().reset();
      return;
    }
    const store = useUnreadStore.getState();
    void store.fetch();

    // RLS já filtra: só chegam mensagens de clubes dos quais sou membro
    const channel = supabase
      .channel(`unread:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload: any) => {
          const m = payload.new;
          if (!m || m.user_id === userId) return;
          const s = useUnreadStore.getState();
          if (s.activeClubId === m.club_id) return;
          s.bump(m.club_id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);
}
