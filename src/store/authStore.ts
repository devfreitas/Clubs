import { create } from 'zustand';
import type { User } from '../types';
import { supabase } from '../lib/supabase';
import { USER_PUBLIC_COLUMNS } from '../lib/userColumns';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  setUser: (user: User | null) => void;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  isInitialized: false,

  setUser: (user) => set({ user }),

  initialize: async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data: profile } = await supabase
          .from('users')
          .select(USER_PUBLIC_COLUMNS)
          .eq('id', session.user.id)
          .single();
        set({
          user: profile ? { ...profile, email: session.user.email } : null,
        });
      }
    } finally {
      set({ isInitialized: true });
    }
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null });
  },
}));
