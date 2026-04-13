import { useEffect } from 'react';
import { authService } from '../services/authService';
import { supabase } from '../services/supabase';
import { useSessionStore } from '../store/useSessionStore';

export const useAuthBootstrap = () => {
  useEffect(() => {
    let active = true;
    const store = useSessionStore.getState();
    store.setBootstrapping(true);

    const hydrateSession = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!active) {
        return;
      }
      if (error) {
        console.error('Failed to restore session', error.message);
        useSessionStore.getState().setBootstrapping(false);
        return;
      }

      useSessionStore.getState().setSession(data.session ?? null);
      if (data.session?.user) {
        try {
          const profile = await authService.fetchOrCreateProfile(
            data.session.user.id,
            data.session.user.email,
          );
          if (!active) {
            return;
          }
          useSessionStore.getState().setProfile(profile);
        } catch (profileError) {
          console.error(profileError);
        }
      } else {
        useSessionStore.getState().setProfile(null);
      }
      useSessionStore.getState().setBootstrapping(false);
    };

    hydrateSession();

    const { data: subscription } = supabase.auth.onAuthStateChange(async (event, session) => {
      useSessionStore.getState().setSession(session);
      const shouldHydrateProfile =
        event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'USER_UPDATED';
      if (session?.user) {
        try {
          if (shouldHydrateProfile) {
            const profile = await authService.fetchOrCreateProfile(session.user.id, session.user.email);
            if (!active) {
              return;
            }
            useSessionStore.getState().setProfile(profile);
          }
        } catch (profileError) {
          console.error(profileError);
        }
      } else {
        useSessionStore.getState().setProfile(null);
      }
      useSessionStore.getState().setBootstrapping(false);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);
};
