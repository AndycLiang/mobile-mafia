import { create } from 'zustand';
import { DailyCycle, Game, GameMessage, GamePlayer, MessageEffect, Vote } from '../types/game';

interface GameState {
  game: Game | null;
  players: GamePlayer[];
  cycle: DailyCycle | null;
  effects: MessageEffect[];
  votes: Vote[];
  messages: GameMessage[];
  setGame: (game: Game | null) => void;
  setPlayers: (players: GamePlayer[]) => void;
  setCycle: (cycle: DailyCycle | null) => void;
  setEffects: (effects: MessageEffect[]) => void;
  setVotes: (votes: Vote[]) => void;
  setMessages: (messages: GameMessage[]) => void;
  upsertMessage: (message: GameMessage) => void;
  addOptimisticMessage: (message: GameMessage) => void;
  markMessageFailed: (id: string) => void;
  hydrate: (payload: {
    game: Game;
    players: GamePlayer[];
    cycle: DailyCycle | null;
    effects: MessageEffect[];
    votes?: Vote[];
    messages: GameMessage[];
  }) => void;
  reset: () => void;
}

const sortByCreatedAt = (messages: GameMessage[]) =>
  [...messages].sort((a, b) => new Date(a.createdAt).valueOf() - new Date(b.createdAt).valueOf());

export const useGameStore = create<GameState>((set) => ({
  game: null,
  players: [],
  cycle: null,
  effects: [],
  votes: [],
  messages: [],
  setGame: (game) => set({ game }),
  setPlayers: (players) => set({ players }),
  setCycle: (cycle) => set({ cycle }),
  setEffects: (effects) => set({ effects }),
  setVotes: (votes) => set({ votes }),
  setMessages: (messages) => set({ messages: sortByCreatedAt(messages) }),
  hydrate: (payload) =>
    set({
      game: payload.game,
      players: payload.players,
      cycle: payload.cycle,
      effects: payload.effects,
      votes: payload.votes ?? [],
      messages: sortByCreatedAt(payload.messages),
    }),
  addOptimisticMessage: (message) =>
    set((state) => ({
      messages: sortByCreatedAt([...state.messages, message]),
    })),
  upsertMessage: (incoming) =>
    set((state) => {
      const incomingNonce = (incoming.metadata?.client_nonce as string | undefined) ?? null;
      const optimisticMatch =
        incomingNonce !== null
          ? state.messages.find((msg) => msg.localStatus === 'pending' && msg.metadata?.client_nonce === incomingNonce)
          : null;

      if (optimisticMatch) {
        return {
          messages: sortByCreatedAt(
            state.messages.map((msg) =>
              msg.id === optimisticMatch.id ? { ...incoming, localStatus: 'sent' } : msg,
            ),
          ),
        };
      }

      const exists = state.messages.some((msg) => msg.id === incoming.id);
      if (exists) {
        return {
          messages: sortByCreatedAt(state.messages.map((msg) => (msg.id === incoming.id ? incoming : msg))),
        };
      }
      return {
        messages: sortByCreatedAt([...state.messages, incoming]),
      };
    }),
  markMessageFailed: (id) =>
    set((state) => ({
      messages: state.messages.map((msg) => (msg.id === id ? { ...msg, localStatus: 'failed' } : msg)),
    })),
  reset: () =>
    set({
      game: null,
      players: [],
      cycle: null,
      effects: [],
      votes: [],
      messages: [],
    }),
}));
