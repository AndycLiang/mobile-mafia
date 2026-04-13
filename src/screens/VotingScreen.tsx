import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { gameService } from '../services/gameService';
import { useGameStore } from '../store/useGameStore';
import { useSessionStore } from '../store/useSessionStore';
import { colors, spacing } from '../theme/colors';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Voting'>;

export const VotingScreen = ({ navigation, route }: Props) => {
  const { gameId, dayNumber } = route.params;
  const session = useSessionStore((state) => state.session);
  const players = useGameStore((state) => state.players);
  const votes = useGameStore((state) => state.votes);
  const cycle = useGameStore((state) => state.cycle);
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const me = useMemo(
    () => players.find((player) => player.userId === session?.user.id),
    [players, session?.user.id],
  );
  const candidates = useMemo(
    () => players.filter((player) => player.isAlive && player.userId !== session?.user.id),
    [players, session?.user.id],
  );

  const myVote = votes.find((vote) => vote.voterId === session?.user.id);
  const canVote = cycle?.phase === 'voting' && me?.isAlive;

  const submitVote = async () => {
    if (!session?.user.id || !selectedTarget) {
      return;
    }
    setSubmitting(true);
    try {
      await gameService.submitVote({
        gameId,
        cycleDay: dayNumber,
        voterId: session.user.id,
        targetPlayerId: selectedTarget,
      });
      Alert.alert('Vote locked', 'Your vote is submitted for this cycle.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Vote failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Day {dayNumber} Voting</Text>
        <Text style={styles.subtitle}>Choose one player to eliminate from the lobby.</Text>
      </View>

      {!canVote ? (
        <Text style={styles.warning}>Voting is currently locked for your player state.</Text>
      ) : null}

      {myVote ? (
        <Text style={styles.currentVote}>
          Current Vote:{' '}
          {players.find((player) => player.userId === myVote.targetPlayerId)?.profile?.username ?? 'Unknown'}
        </Text>
      ) : null}

      <FlatList
        data={candidates}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.card, selectedTarget === item.userId && styles.cardActive]}
            onPress={() => setSelectedTarget(item.userId)}
          >
            <Text style={styles.cardTitle}>{item.profile?.username}</Text>
            <Text style={styles.cardSub}>{item.team ? `Team: ${item.team}` : 'Team hidden'}</Text>
          </Pressable>
        )}
      />

      <PrimaryButton
        label="Submit Vote"
        onPress={submitVote}
        loading={submitting}
        disabled={!selectedTarget || !canVote}
      />
      <PrimaryButton label="Back" onPress={() => navigation.goBack()} variant="secondary" />
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 13,
  },
  warning: {
    color: colors.warning,
    fontSize: 13,
  },
  currentVote: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  list: {
    gap: spacing.sm,
    flexGrow: 1,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    gap: 4,
  },
  cardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceElevated,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  cardSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
