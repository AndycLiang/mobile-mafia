import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { LoadingOverlay } from '../components/LoadingOverlay';
import { PlayerRow } from '../components/PlayerRow';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { gameService } from '../services/gameService';
import { supabase } from '../services/supabase';
import { useGameStore } from '../store/useGameStore';
import { useSessionStore } from '../store/useSessionStore';
import { colors, spacing } from '../theme/colors';
import { Game, GamePlayer } from '../types/game';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Lobby'>;

export const LobbyScreen = ({ navigation, route }: Props) => {
  const { gameId } = route.params;
  const session = useSessionStore((state) => state.session);
  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const setGameStore = useGameStore((state) => state.setGame);

  const me = useMemo(
    () => players.find((player) => player.userId === session?.user.id),
    [players, session?.user.id],
  );
  const readyCount = players.filter((player) => player.isReady).length;
  const canStart = !!me?.isHost && readyCount >= Math.max(6, game?.minPlayers ?? 6);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      const [gameData, playersData] = await Promise.all([
        gameService.fetchGame(gameId),
        gameService.fetchPlayers(gameId),
      ]);
      if (!active) {
        return;
      }
      setGame(gameData);
      setPlayers(playersData);
      setGameStore(gameData);

      if (gameData.status === 'active') {
        navigation.replace('Game', { gameId });
      }
    };

    refresh()
      .catch((error) => Alert.alert('Lobby load failed', error instanceof Error ? error.message : 'Unknown error'))
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    const channel = supabase
      .channel(`lobby-${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_players',
          filter: `game_id=eq.${gameId}`,
        },
        refresh,
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        refresh,
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [gameId, navigation, setGameStore]);

  const toggleReady = async () => {
    if (!session?.user.id || !me) {
      return;
    }
    setBusy(true);
    try {
      await gameService.setReady(gameId, session.user.id, !me.isReady);
    } catch (error) {
      Alert.alert('Could not update', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  const startGame = async () => {
    setBusy(true);
    try {
      await gameService.startGame(gameId);
      navigation.replace('Game', { gameId });
    } catch (error) {
      Alert.alert('Could not start', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !game) {
    return <LoadingOverlay label="Loading lobby..." />;
  }

  return (
    <Screen>
      <View style={styles.headerCard}>
        <Text style={styles.title}>{game.name}</Text>
        <Text style={styles.inviteCode}>Invite Code: {game.inviteCode}</Text>
        <Text style={styles.meta}>
          {players.length}/{game.maxPlayers} players • {readyCount} ready
        </Text>
      </View>

      <FlatList
        data={players}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PlayerRow player={item} />}
        contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.md }}
      />

      <PrimaryButton
        label={me?.isReady ? 'Set Not Ready' : 'Set Ready'}
        onPress={toggleReady}
        loading={busy}
        variant="secondary"
      />
      {me?.isHost ? (
        <PrimaryButton
          label={`Start Match (${readyCount} ready)`}
          onPress={startGame}
          disabled={!canStart}
          loading={busy}
        />
      ) : (
        <Text style={styles.waiting}>Waiting for host to launch the day cycle.</Text>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  inviteCode: {
    color: colors.primary,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
  waiting: {
    color: colors.textMuted,
    textAlign: 'center',
    fontSize: 13,
  },
});
