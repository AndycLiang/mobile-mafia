export type TeamType = 'investigators' | 'eliminators' | 'chaos';
export type GameStatus = 'lobby' | 'active' | 'finished' | 'cancelled';
export type PhaseType = 'action' | 'discussion' | 'voting' | 'results';
export type MessageVisibility = 'public' | 'whisper' | 'system' | 'spectator';
export type TargetRule = 'player' | 'message' | 'none';

export interface Profile {
  id: string;
  username: string;
  avatarUrl: string | null;
  gamesPlayed: number;
  wins: number;
}

export interface RoleDefinition {
  id: string;
  key: string;
  name: string;
  team: TeamType;
  abilityDescription: string;
  targetRule: TargetRule;
}

export interface Game {
  id: string;
  name: string;
  inviteCode: string;
  hostId: string;
  status: GameStatus;
  minPlayers: number;
  maxPlayers: number;
  dayNumber: number;
  winnerTeam: TeamType | null;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
}

export interface GamePlayer {
  id: string;
  gameId: string;
  userId: string;
  team: TeamType | null;
  roleId: string | null;
  isAlive: boolean;
  isReady: boolean;
  isHost: boolean;
  isSpectator: boolean;
  eliminatedDay: number | null;
  joinedAt: string;
  profile?: Profile;
  role?: RoleDefinition | null;
}

export interface DailyCycle {
  id: string;
  gameId: string;
  dayNumber: number;
  phase: PhaseType;
  startsAt: string;
  endsAt: string;
  resolvedAt: string | null;
  metadata: Record<string, unknown> | null;
}

export interface GameMessage {
  id: string;
  gameId: string;
  cycleDay: number;
  senderId: string | null;
  displaySenderId: string | null;
  senderName?: string;
  displaySenderName?: string;
  targetUserId: string | null;
  visibility: MessageVisibility;
  content: string;
  isAnonymous: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  localStatus?: 'pending' | 'sent' | 'failed';
}

export interface GameAction {
  id: string;
  gameId: string;
  cycleDay: number;
  actorId: string;
  roleKey: string;
  targetPlayerId: string | null;
  payload: Record<string, unknown>;
  status: 'submitted' | 'resolved' | 'invalid';
  createdAt: string;
}

export interface Vote {
  id: string;
  gameId: string;
  cycleDay: number;
  voterId: string;
  targetPlayerId: string;
  createdAt: string;
}

export interface MessageEffect {
  id: string;
  gameId: string;
  cycleDay: number;
  effectType: 'silence' | 'mimic';
  actorId: string;
  targetPlayerId: string | null;
  spoofSenderId: string | null;
  expiresDay: number;
  isConsumed: boolean;
}

export interface FriendLink {
  id: string;
  userId: string;
  friendId: string;
  status: 'pending' | 'accepted' | 'blocked';
  friendProfile?: Profile;
}
