import { Session } from '@supabase/supabase-js';
import { Profile } from '../types/game';
import { supabase } from './supabase';

const mapProfile = (row: any): Profile => ({
  id: row.id,
  username: row.username,
  avatarUrl: row.avatar_url ?? null,
  gamesPlayed: row.games_played ?? 0,
  wins: row.wins ?? 0,
});

const fallbackUsername = (email?: string | null) => {
  if (!email) {
    return `player_${Math.floor(Math.random() * 9000 + 1000)}`;
  }
  return email.split('@')[0].slice(0, 18);
};

export const authService = {
  async signInWithPassword(email: string, password: string): Promise<Session> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      throw new Error(error?.message ?? 'Unable to sign in.');
    }
    return data.session;
  },

  async signUpWithPassword(email: string, password: string): Promise<void> {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: undefined,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  },

  async signInWithMagicLink(email: string): Promise<void> {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) {
      throw new Error(error.message);
    }
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  },

  async fetchOrCreateProfile(userId: string, email?: string | null): Promise<Profile> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    if (data) {
      return mapProfile(data);
    }

    const username = fallbackUsername(email);
    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        username,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      throw new Error(insertError?.message ?? 'Could not create profile.');
    }
    return mapProfile(inserted);
  },

  async updateProfile(userId: string, updates: Partial<Pick<Profile, 'username' | 'avatarUrl'>>): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        username: updates.username,
        avatar_url: updates.avatarUrl,
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to update profile.');
    }
    return mapProfile(data);
  },
};
