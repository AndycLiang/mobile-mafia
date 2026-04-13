export type RootStackParamList = {
  Auth: undefined;
  Home: undefined;
  Lobby: { gameId: string };
  Game: { gameId: string };
  Voting: { gameId: string; dayNumber: number };
  Results: { gameId: string; dayNumber: number };
  Profile: undefined;
};
