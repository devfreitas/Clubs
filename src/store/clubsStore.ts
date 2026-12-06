import { t } from '../i18n';
import { create } from 'zustand';
import type { ClubWithMeta, ClubRole } from '../types';
import { supabase } from '../lib/supabase';

interface ClubsState {
  clubs: ClubWithMeta[];
  isLoading: boolean;
  error: string | null;
  fetchClubs: () => Promise<void>;
  addClub: (club: ClubWithMeta) => void;
  removeClub: (clubId: string) => void;
}

export const useClubsStore = create<ClubsState>((set, get) => ({
  clubs: [],
  isLoading: false,
  error: null,

  fetchClubs: async () => {
    set({ isLoading: true, error: null });
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      const { data, error } = await supabase
        .from('clubs')
        .select(`
          *,
          club_members (role, user_id),
          member_count:club_members(count)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mapped: ClubWithMeta[] = (data || []).map((c: any) => {
        const myMembership = c.club_members?.find(
          (m: any) => m.user_id === currentUserId
        );
        const myRole: ClubRole = myMembership?.role ?? 'member';
        const count =
          c.member_count?.[0]?.count ?? c.club_members?.length ?? 1;

        return {
          id: c.id,
          name: c.name,
          description: c.description,
          type: c.type || 'Livre',
          cover_url: c.cover_url,
          color: c.color || '#C9A84C',
          invite_code: c.invite_code,
          created_by: c.created_by,
          created_at: c.created_at,
          current_material: c.current_material,
          member_count: count,
          my_role: myRole,
        };
      });

      set({ clubs: mapped });
    } catch (err: any) {
      set({ error: err.message ?? t('a.clubs.loadError') });
    } finally {
      set({ isLoading: false });
    }
  },

  addClub: (club) => set({ clubs: [club, ...get().clubs] }),
  removeClub: (clubId) =>
    set({ clubs: get().clubs.filter((c) => c.id !== clubId) }),
}));
