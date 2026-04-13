import { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { Profile } from '../types/game';

interface SessionState {
  session: Session | null;
  profile: Profile | null;
  isBootstrapping: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setBootstrapping: (value: boolean) => void;
  reset: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  session: null,
  profile: null,
  isBootstrapping: true,
  setSession: (session) => set({ session }),
  setProfile: (profile) => set({ profile }),
  setBootstrapping: (value) => set({ isBootstrapping: value }),
  reset: () =>
    set({
      session: null,
      profile: null,
      isBootstrapping: false,
    }),
}));
