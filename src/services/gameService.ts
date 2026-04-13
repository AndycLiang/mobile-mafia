import {
  DailyCycle,
  FriendLink,
  Game,
  GameAction,
  GameMessage,
  GamePlayer,
  MessageEffect,
  Profile,
  RoleDefinition,
  Vote,
} from '../types/game';
import { supabase } from './supabase';

const generateInviteCode = () =>
  Math.random().toString(36).replace(/[^a-z0-9]+/gi, '').slice(0, 6).toUpperCase();

const mapProfile = (row: any): Profile => ({
  id: row.id,
  username: row.username,
  avatarUrl: row.avatar_url ?? null,
  gamesPlayed: row.games_played ?? 0,
  wins: row.wins ?? 0,
});

const mapRole = (row: any): RoleDefinition => ({
  id: row.id,
  key: row.key,
  name: row.name,
  team: row.team,
  abilityDescription: row.ability_description,
  targetRule: row.target_rule,
});

const mapGame = (row: any): Game => ({
  id: row.id,
  name: row.name,
  inviteCode: row.invite_code,
  hostId: row.host_id,
  status: row.status,
  minPlayers: row.min_players,
  maxPlayers: row.max_players,
  dayNumber: row.day_number,
  winnerTeam: row.winner_team,
  createdAt: row.created_at,
  startedAt: row.started_at,
  endedAt: row.ended_at,
});

const mapPlayer = (row: any): GamePlayer => ({
  id: row.id,
  gameId: row.game_id,
  userId: row.user_id,
  team: row.team ?? null,
  roleId: row.role_id ?? null,
  isAlive: row.is_alive,
  isReady: row.is_ready,
  isHost: row.is_host,
  isSpectator: row.is_spectator,
  eliminatedDay: row.eliminated_day,
  joinedAt: row.joined_at,
  profile: row.profiles ? mapProfile(row.profiles) : undefined,
  role: row.roles ? mapRole(row.roles) : null,
});

const mapCycle = (row: any): DailyCycle => ({
  id: row.id,
  gameId: row.game_id,
  dayNumber: row.day_number,
  phase: row.phase,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  resolvedAt: row.resolved_at ?? null,
  metadata: row.metadata ?? null,
});

const mapMessage = (row: any): GameMessage => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  senderId: row.sender_id ?? null,
  displaySenderId: row.display_sender_id ?? null,
  senderName: row.sender?.username,
  displaySenderName: row.display_sender?.username,
  targetUserId: row.target_user_id ?? null,
  visibility: row.visibility,
  content: row.content,
  isAnonymous: row.is_anonymous,
  metadata: row.metadata ?? null,
  createdAt: row.created_at,
});

const mapAction = (row: any): GameAction => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  actorId: row.actor_id,
  roleKey: row.role_key,
  targetPlayerId: row.target_player_id,
  payload: row.payload ?? {},
  status: row.status,
  createdAt: row.created_at,
});

const mapVote = (row: any): Vote => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  voterId: row.voter_id,
  targetPlayerId: row.target_player_id,
  createdAt: row.created_at,
});

const mapEffect = (row: any): MessageEffect => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  effectType: row.effect_type,
  actorId: row.actor_id,
  targetPlayerId: row.target_player_id ?? null,
  spoofSenderId: row.spoof_sender_id ?? null,
  expiresDay: row.expires_day,
  isConsumed: row.is_consumed ?? false,
});

export const gameService = {
  async fetchRoles(): Promise<RoleDefinition[]> {
    const { data, error } = await supabase.from('roles').select('*').order('team').order('name');
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(mapRole);
  },

  async createGame(params: {
    hostId: string;
    name: string;
    maxPlayers: number;
    minPlayers?: number;
    isPrivate?: boolean;
  }): Promise<Game> {
    const inviteCode = generateInviteCode();
    const { data, error } = await supabase
      .from('games')
      .insert({
        name: params.name,
        host_id: params.hostId,
        max_players: params.maxPlayers,
        min_players: params.minPlayers ?? 6,
        invite_code: inviteCode,
        is_private: params.isPrivate ?? false,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to create game.');
    }

    const { error: playerError } = await supabase.from('game_players').insert({
      game_id: data.id,
      user_id: params.hostId,
      is_host: true,
      is_ready: true,
    });

    if (playerError) {
      throw new Error(playerError.message);
    }
    return mapGame(data);
  },

  async joinGameByInviteCode(userId: string, inviteCode: string): Promise<Game> {
    const normalized = inviteCode.trim().toUpperCase();
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('*')
      .eq('invite_code', normalized)
      .eq('status', 'lobby')
      .maybeSingle();

    if (gameError) {
      throw new Error(gameError.message);
    }
    if (!game) {
      throw new Error('Lobby not found or already started.');
    }

    const { count, error: countError } = await supabase
      .from('game_players')
      .select('*', { count: 'exact', head: true })
      .eq('game_id', game.id);

    if (countError) {
      throw new Error(countError.message);
    }
    if ((count ?? 0) >= game.max_players) {
      throw new Error('Lobby is full.');
    }

    const { error: joinError } = await supabase.from('game_players').upsert(
      {
        game_id: game.id,
        user_id: userId,
        is_ready: false,
      },
      {
        onConflict: 'game_id,user_id',
        ignoreDuplicates: true,
      },
    );

    if (joinError) {
      throw new Error(joinError.message);
    }
    return mapGame(game);
  },

  async fetchActiveGameForUser(userId: string): Promise<Game | null> {
    const { data, error } = await supabase
      .from('game_players')
      .select('games!inner(*)')
      .eq('user_id', userId)
      .in('games.status', ['lobby', 'active'])
      .order('joined_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    if (!data?.games) {
      return null;
    }
    return mapGame(data.games);
  },

  async fetchGame(gameId: string): Promise<Game> {
    const { data, error } = await supabase.from('games').select('*').eq('id', gameId).single();
    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to fetch game.');
    }
    return mapGame(data);
  },

  async fetchPlayers(gameId: string): Promise<GamePlayer[]> {
    const { data, error } = await supabase
      .from('game_players')
      .select('*, profiles(*), roles(*)')
      .eq('game_id', gameId)
      .order('joined_at', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(mapPlayer);
  },

  async fetchCurrentCycle(gameId: string): Promise<DailyCycle | null> {
    const { data, error } = await supabase
      .from('daily_cycles')
      .select('*')
      .eq('game_id', gameId)
      .order('day_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    return data ? mapCycle(data) : null;
  },

  async fetchMessages(gameId: string, limit = 200): Promise<GameMessage[]> {
    const { data, error } = await supabase
      .from('messages')
      .select(
        '*, sender:profiles!messages_sender_id_fkey(id,username), display_sender:profiles!messages_display_sender_id_fkey(id,username)',
      )
      .eq('game_id', gameId)
      .order('created_at', { ascending: true })
      .limit(limit);
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(mapMessage);
  },

  async fetchEffects(gameId: string, dayNumber: number): Promise<MessageEffect[]> {
    const { data, error } = await supabase
      .from('message_effects')
      .select('*')
      .eq('game_id', gameId)
      .gte('expires_day', dayNumber);
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(mapEffect);
  },

  async setReady(gameId: string, userId: string, isReady: boolean): Promise<void> {
    const { error } = await supabase
      .from('game_players')
      .update({ is_ready: isReady })
      .eq('game_id', gameId)
      .eq('user_id', userId);
    if (error) {
      throw new Error(error.message);
    }
  },

  async startGame(gameId: string): Promise<void> {
    const { error } = await supabase.rpc('start_game', { p_game_id: gameId });
    if (error) {
      throw new Error(error.message);
    }
  },

  async submitAction(input: {
    gameId: string;
    cycleDay: number;
    actorId: string;
    roleKey: string;
    targetPlayerId?: string | null;
    payload?: Record<string, unknown>;
  }): Promise<GameAction> {
    const { data, error } = await supabase
      .from('actions')
      .upsert(
        {
          game_id: input.gameId,
          cycle_day: input.cycleDay,
          actor_id: input.actorId,
          role_key: input.roleKey,
          target_player_id: input.targetPlayerId ?? null,
          payload: input.payload ?? {},
          status: 'submitted',
        },
        { onConflict: 'game_id,cycle_day,actor_id' },
      )
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to submit action.');
    }
    return mapAction(data);
  },

  async submitVote(input: {
    gameId: string;
    cycleDay: number;
    voterId: string;
    targetPlayerId: string;
  }): Promise<Vote> {
    const { data, error } = await supabase
      .from('votes')
      .upsert(
        {
          game_id: input.gameId,
          cycle_day: input.cycleDay,
          voter_id: input.voterId,
          target_player_id: input.targetPlayerId,
        },
        { onConflict: 'game_id,cycle_day,voter_id' },
      )
      .select('*')
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to submit vote.');
    }
    return mapVote(data);
  },

  async fetchVotes(gameId: string, cycleDay: number): Promise<Vote[]> {
    const { data, error } = await supabase
      .from('votes')
      .select('*')
      .eq('game_id', gameId)
      .eq('cycle_day', cycleDay);
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(mapVote);
  },

  async advancePhase(gameId: string): Promise<DailyCycle> {
    const { data, error } = await supabase.rpc('advance_phase', { p_game_id: gameId });
    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to advance phase.');
    }
    return mapCycle(data);
  },

  async fetchFriends(userId: string): Promise<FriendLink[]> {
    const { data, error } = await supabase
      .from('friendships')
      .select('*, friend:profiles!friendships_friend_id_fkey(*)')
      .eq('user_id', userId)
      .eq('status', 'accepted');
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map((row: any) => ({
      id: row.id,
      userId: row.user_id,
      friendId: row.friend_id,
      status: row.status,
      friendProfile: row.friend ? mapProfile(row.friend) : undefined,
    }));
  },
};
