import { useEffect } from 'react';
import { gameService } from '../services/gameService';
import { supabase } from '../services/supabase';
import { useGameStore } from '../store/useGameStore';
import { GameMessage } from '../types/game';

const mapRealtimeMessage = (row: any): GameMessage => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  senderId: row.sender_id ?? null,
  displaySenderId: row.display_sender_id ?? null,
  targetUserId: row.target_user_id ?? null,
  visibility: row.visibility,
  content: row.content,
  isAnonymous: row.is_anonymous ?? false,
  metadata: row.metadata ?? null,
  createdAt: row.created_at,
});

export const useRealtimeGame = (gameId?: string | null) => {
  useEffect(() => {
    if (!gameId) {
      return;
    }

    let active = true;
    const store = useGameStore.getState();

    const hydrate = async () => {
      const [game, players, cycle, messages] = await Promise.all([
        gameService.fetchGame(gameId),
        gameService.fetchPlayers(gameId),
        gameService.fetchCurrentCycle(gameId),
        gameService.fetchMessages(gameId),
      ]);
      if (!active) {
        return;
      }
      const effects = cycle ? await gameService.fetchEffects(gameId, cycle.dayNumber) : [];
      if (!active) {
        return;
      }
      const votes = cycle ? await gameService.fetchVotes(gameId, cycle.dayNumber) : [];
      store.hydrate({
        game,
        players,
        cycle,
        effects,
        votes,
        messages,
      });
    };

    hydrate().catch((error) => console.error('Hydration failed', error));

    const channel = supabase
      .channel(`game-${gameId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `game_id=eq.${gameId}`,
        },
        (payload) => useGameStore.getState().upsertMessage(mapRealtimeMessage(payload.new)),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_players',
          filter: `game_id=eq.${gameId}`,
        },
        async () => {
          const players = await gameService.fetchPlayers(gameId);
          useGameStore.getState().setPlayers(players);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'daily_cycles',
          filter: `game_id=eq.${gameId}`,
        },
        async () => {
          const cycle = await gameService.fetchCurrentCycle(gameId);
          useGameStore.getState().setCycle(cycle);
          if (cycle) {
            const [effects, votes] = await Promise.all([
              gameService.fetchEffects(gameId, cycle.dayNumber),
              gameService.fetchVotes(gameId, cycle.dayNumber),
            ]);
            useGameStore.getState().setEffects(effects);
            useGameStore.getState().setVotes(votes);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        async () => {
          const game = await gameService.fetchGame(gameId);
          useGameStore.getState().setGame(game);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'votes',
          filter: `game_id=eq.${gameId}`,
        },
        async () => {
          const cycle = useGameStore.getState().cycle;
          if (!cycle) {
            return;
          }
          const votes = await gameService.fetchVotes(gameId, cycle.dayNumber);
          useGameStore.getState().setVotes(votes);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'message_effects',
          filter: `game_id=eq.${gameId}`,
        },
        async () => {
          const cycle = useGameStore.getState().cycle;
          if (!cycle) {
            return;
          }
          const effects = await gameService.fetchEffects(gameId, cycle.dayNumber);
          useGameStore.getState().setEffects(effects);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [gameId]);
};
