import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useGameStore } from '../store/useGameStore';
import { colors, spacing } from '../theme/colors';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Results'>;

export const ResultsScreen = ({ navigation, route }: Props) => {
  const { gameId, dayNumber } = route.params;
  const game = useGameStore((state) => state.game);
  const players = useGameStore((state) => state.players);
  const cycle = useGameStore((state) => state.cycle);

  const metadata = cycle?.metadata ?? {};
  const eliminatedIds = (metadata.eliminated_ids as string[] | undefined) ?? [];
  const eliminatedNames = useMemo(
    () =>
      eliminatedIds
        .map((id) => players.find((player) => player.userId === id)?.profile?.username)
        .filter(Boolean) as string[],
    [eliminatedIds, players],
  );
  const nextPhase = metadata.next_phase as string | undefined;

  return (
    <Screen scroll>
      <View style={styles.card}>
        <Text style={styles.title}>Day {dayNumber} Resolution</Text>
        <Text style={styles.body}>
          {eliminatedNames.length > 0
            ? `Eliminated: ${eliminatedNames.join(', ')}`
            : 'No elimination occurred this cycle.'}
        </Text>
        <Text style={styles.body}>Next phase: {nextPhase ?? cycle?.phase ?? 'action'}</Text>
        {game?.winnerTeam ? (
          <Text style={styles.winBanner}>Game Over • {game.winnerTeam.toUpperCase()} WIN</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.subtitle}>Cycle Highlights</Text>
        <Text style={styles.body}>
          {typeof metadata.summary === 'string'
            ? metadata.summary
            : 'Investigate system messages in chat for detailed action outcomes and role effects.'}
        </Text>
      </View>

      <PrimaryButton label="Back to Game" onPress={() => navigation.replace('Game', { gameId })} />
      <PrimaryButton label="Home" onPress={() => navigation.navigate('Home')} variant="secondary" />
    </Screen>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 22,
  },
  subtitle: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 16,
  },
  body: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 19,
  },
  winBanner: {
    color: colors.success,
    fontSize: 16,
    fontWeight: '800',
  },
});
