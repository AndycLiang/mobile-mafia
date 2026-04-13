import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { AppTextInput } from '../components/AppTextInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { gameService } from '../services/gameService';
import { useGameStore } from '../store/useGameStore';
import { useSessionStore } from '../store/useSessionStore';
import { colors, spacing } from '../theme/colors';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export const HomeScreen = ({ navigation }: Props) => {
  const profile = useSessionStore((state) => state.profile);
  const session = useSessionStore((state) => state.session);
  const resetGame = useGameStore((state) => state.reset);

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [gameName, setGameName] = useState('Night Signal');
  const [maxPlayers, setMaxPlayers] = useState('8');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        if (!session?.user.id) {
          return;
        }
        try {
          const active = await gameService.fetchActiveGameForUser(session.user.id);
          setActiveGameId(active?.id ?? null);
        } catch (error) {
          console.error(error);
        }
      };
      load();
    }, [session?.user.id]),
  );

  const createGame = async () => {
    if (!session?.user.id) {
      return;
    }
    const parsedMax = Number(maxPlayers);
    if (Number.isNaN(parsedMax) || parsedMax < 6 || parsedMax > 10) {
      Alert.alert('Invalid size', 'Max players must be between 6 and 10.');
      return;
    }

    setLoading(true);
    try {
      resetGame();
      const game = await gameService.createGame({
        hostId: session.user.id,
        name: gameName.trim() || 'Signal Room',
        maxPlayers: parsedMax,
      });
      navigation.navigate('Lobby', { gameId: game.id });
    } catch (error) {
      Alert.alert('Create failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const joinGame = async () => {
    if (!session?.user.id) {
      return;
    }
    if (!inviteCode.trim()) {
      Alert.alert('Invite code missing', 'Enter a lobby code first.');
      return;
    }
    setLoading(true);
    try {
      resetGame();
      const game = await gameService.joinGameByInviteCode(session.user.id, inviteCode);
      navigation.navigate('Lobby', { gameId: game.id });
    } catch (error) {
      Alert.alert('Join failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <Text style={styles.greeting}>Welcome back, {profile?.username ?? 'Agent'}.</Text>
        <Text style={styles.caption}>Check in, chat hard, and out-deduce the eliminators.</Text>
      </View>

      {activeGameId ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Active Session</Text>
          <Text style={styles.cardBody}>You already have a lobby/game in progress.</Text>
          <PrimaryButton label="Resume Session" onPress={() => navigation.navigate('Game', { gameId: activeGameId })} />
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create Lobby</Text>
        <AppTextInput label="Lobby name" value={gameName} onChangeText={setGameName} />
        <AppTextInput
          label="Max players (6-10)"
          value={maxPlayers}
          onChangeText={setMaxPlayers}
          keyboardType="numeric"
        />
        <PrimaryButton label="Create Game" onPress={createGame} loading={loading} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Join Lobby</Text>
        <AppTextInput
          label="Invite code"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          maxLength={6}
        />
        <PrimaryButton label="Join Game" onPress={joinGame} loading={loading} variant="secondary" />
      </View>

      <PrimaryButton label="Profile & Stats" onPress={() => navigation.navigate('Profile')} variant="secondary" />
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: {
    gap: spacing.xs,
  },
  greeting: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  caption: {
    color: colors.textMuted,
    fontSize: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  cardBody: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: spacing.xs,
  },
});
