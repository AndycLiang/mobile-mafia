import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChatComposer } from '../components/ChatComposer';
import { ChatMessageBubble } from '../components/ChatMessageBubble';
import { PhaseTimerBar } from '../components/PhaseTimerBar';
import { PlayerRow } from '../components/PlayerRow';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useCountdown } from '../hooks/useCountdown';
import { useRealtimeGame } from '../hooks/useRealtimeGame';
import { roleAbilityPlaceholderByKey } from '../services/roleDefinitions';
import { chatService } from '../services/chatService';
import { gameService } from '../services/gameService';
import { useGameStore } from '../store/useGameStore';
import { useSessionStore } from '../store/useSessionStore';
import { colors, spacing } from '../theme/colors';
import { GameMessage, MessageVisibility } from '../types/game';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Game'>;

export const GameScreen = ({ navigation, route }: Props) => {
  const { gameId } = route.params;
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const { game, players, cycle, effects, votes, messages, addOptimisticMessage, upsertMessage, markMessageFailed } =
    useGameStore((state) => ({
      game: state.game,
      players: state.players,
      cycle: state.cycle,
      effects: state.effects,
      votes: state.votes,
      messages: state.messages,
      addOptimisticMessage: state.addOptimisticMessage,
      upsertMessage: state.upsertMessage,
      markMessageFailed: state.markMessageFailed,
    }));

  const [abilityTarget, setAbilityTarget] = useState<string | null>(null);
  const [abilityNote, setAbilityNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  useRealtimeGame(gameId);
  const countdown = useCountdown(cycle?.endsAt);

  const me = useMemo(
    () => players.find((player) => player.userId === session?.user.id),
    [players, session?.user.id],
  );
  const myRole = me?.role ?? null;
  const myUserId = session?.user.id ?? '';
  const playerMap = useMemo(() => new Map(players.map((player) => [player.userId, player])), [players]);
  const aliveTargets = useMemo(
    () => players.filter((player) => player.isAlive && player.userId !== myUserId),
    [players, myUserId],
  );

  const currentDay = cycle?.dayNumber ?? game?.dayNumber ?? 1;
  const activeMimic = effects.find(
    (effect) =>
      effect.effectType === 'mimic' &&
      effect.actorId === myUserId &&
      effect.expiresDay >= currentDay &&
      !effect.isConsumed,
  );
  const activeSilencedTargets = new Set(
    effects
      .filter(
        (effect) => effect.effectType === 'silence' && effect.expiresDay >= currentDay && effect.targetPlayerId,
      )
      .map((effect) => effect.targetPlayerId as string),
  );

  const transition = useRef(new Animated.Value(0)).current;
  const prevDayRef = useRef<number | null>(null);
  const lastResultsNavigationDayRef = useRef<number | null>(null);
  useEffect(() => {
    if (!cycle?.dayNumber) {
      return;
    }
    if (prevDayRef.current === null) {
      prevDayRef.current = cycle.dayNumber;
      return;
    }
    if (prevDayRef.current !== cycle.dayNumber) {
      prevDayRef.current = cycle.dayNumber;
      transition.setValue(1);
      Animated.timing(transition, {
        toValue: 0,
        duration: 550,
        useNativeDriver: true,
      }).start();
    }
  }, [cycle?.dayNumber, transition]);

  useEffect(() => {
    if (cycle?.phase !== 'results') {
      return;
    }

    const dayNumber = cycle.dayNumber;
    if (!dayNumber) {
      return;
    }
    if (lastResultsNavigationDayRef.current === dayNumber) {
      return;
    }

    lastResultsNavigationDayRef.current = dayNumber;
    navigation.replace('Results', { gameId, dayNumber });
  }, [cycle?.phase, cycle?.dayNumber, gameId, navigation]);

  const canSendChat = Boolean(
    me && ((cycle?.phase === 'discussion' && me.isAlive) || !me.isAlive || me.isSpectator),
  );

  const visibleMessages = useMemo(() => {
    const isEliminatedViewer = !me?.isAlive || me?.isSpectator;
    const isEliminatorViewer = me?.team === 'eliminators';

    return messages
      .filter((message) => {
        if (message.visibility === 'system' || message.visibility === 'public') {
          return true;
        }
        if (message.visibility === 'whisper') {
          return message.senderId === myUserId || message.targetUserId === myUserId;
        }
        if (message.visibility === 'spectator') {
          return isEliminatedViewer;
        }
        return false;
      })
      .map((message) => {
        if (
          message.visibility === 'public' &&
          message.senderId &&
          activeSilencedTargets.has(message.senderId) &&
          message.senderId !== myUserId &&
          !isEliminatorViewer
        ) {
          return {
            ...message,
            content: '[Transmission jammed by interference]',
          };
        }
        return message;
      });
  }, [messages, me?.isAlive, me?.isSpectator, me?.team, myUserId, activeSilencedTargets]);

  const senderLabel = (message: GameMessage): string => {
    if (message.visibility === 'system' || !message.senderId) {
      return 'SYSTEM';
    }
    if (message.isAnonymous) {
      return 'ANONYMOUS';
    }
    const senderId = message.displaySenderId ?? message.senderId;
    return playerMap.get(senderId)?.profile?.username ?? 'Unknown';
  };

  const submitAbility = async () => {
    if (!me || !myRole || !cycle) {
      return;
    }
    if (cycle.phase !== 'action') {
      Alert.alert('Phase locked', 'Ability submission is only available during action phase.');
      return;
    }
    if (!me.isAlive) {
      Alert.alert('Eliminated', 'Eliminated players can spectate but cannot use abilities.');
      return;
    }
    if (myRole.targetRule === 'player' && !abilityTarget) {
      Alert.alert('Target required', 'Select a target player for this role.');
      return;
    }

    setSubmittingAction(true);
    try {
      await gameService.submitAction({
        gameId,
        cycleDay: cycle.dayNumber,
        actorId: me.userId,
        roleKey: myRole.key,
        targetPlayerId: abilityTarget,
        payload: {
          note: abilityNote.trim(),
        },
      });
      setAbilityNote('');
      Alert.alert('Action submitted', 'Your role ability is locked for this day.');
    } catch (error) {
      Alert.alert('Ability failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const sendMessage = async (payload: {
    content: string;
    visibility: MessageVisibility;
    targetUserId: string | null;
  }) => {
    if (!cycle || !me) {
      return;
    }

    const nonce = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const usingMimic = payload.visibility === 'public' && Boolean(activeMimic?.spoofSenderId);

    const optimistic: GameMessage = {
      id: `local-${nonce}`,
      gameId,
      cycleDay: cycle.dayNumber,
      senderId: myUserId,
      displaySenderId: usingMimic ? activeMimic?.spoofSenderId ?? null : null,
      senderName: profile?.username,
      targetUserId: payload.targetUserId,
      visibility: payload.visibility,
      content: payload.content,
      isAnonymous: false,
      metadata: { client_nonce: nonce },
      createdAt: new Date().toISOString(),
      localStatus: 'pending',
    };
    addOptimisticMessage(optimistic);

    try {
      const message = await chatService.sendMessage({
        gameId,
        cycleDay: cycle.dayNumber,
        senderId: myUserId,
        displaySenderId: usingMimic ? activeMimic?.spoofSenderId ?? null : null,
        targetUserId: payload.visibility === 'whisper' ? payload.targetUserId : null,
        visibility:
          me.isAlive && payload.visibility !== 'spectator'
            ? payload.visibility
            : ('spectator' as MessageVisibility),
        content: payload.content,
        metadata: { client_nonce: nonce },
      });
      upsertMessage(message);
      if (usingMimic && activeMimic) {
        await chatService.consumeEffect(activeMimic.id);
      }
    } catch (error) {
      markMessageFailed(optimistic.id);
      throw error;
    }
  };

  const advancePhase = async () => {
    if (!me?.isHost) {
      return;
    }
    setAdvancing(true);
    try {
      const nextCycle = await gameService.advancePhase(gameId);
      if (nextCycle.phase === 'results') {
        navigation.navigate('Results', { gameId, dayNumber: nextCycle.dayNumber });
      }
    } catch (error) {
      Alert.alert('Advance failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setAdvancing(false);
    }
  };

  const canVote = cycle?.phase === 'voting' && !!me?.isAlive;
  const roleHint =
    myRole?.abilityDescription ??
    'You are spectating. Chat in spectator mode and help parse public evidence.';

  return (
    <Screen>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.dayTransition,
          {
            opacity: transition,
          },
        ]}
      >
        <Text style={styles.dayTransitionText}>Day {currentDay} Begins</Text>
      </Animated.View>

      <View style={styles.header}>
        <Text style={styles.title}>{game?.name ?? 'Game Session'}</Text>
        <Text style={styles.subtitle}>
          Day {currentDay} • {cycle?.phase ?? 'action'} • {votes.length} votes cast
        </Text>
      </View>

      <PhaseTimerBar phase={cycle?.phase ?? 'action'} timeLabel={countdown.formatted} progress={countdown.progress} />

      <View style={styles.roleCard}>
        <Text style={styles.roleName}>{myRole?.name ?? 'Spectator Channel'}</Text>
        <Text style={styles.roleHint}>{roleHint}</Text>
        {myRole ? <Text style={styles.roleHintMuted}>{roleAbilityPlaceholderByKey[myRole.key]}</Text> : null}
      </View>

      {cycle?.phase === 'action' && me?.isAlive && myRole ? (
        <View style={styles.actionPanel}>
          <Text style={styles.panelTitle}>Action Panel</Text>
          {myRole.targetRule === 'player' ? (
            <FlatList
              horizontal
              data={aliveTargets}
              keyExtractor={(item) => item.userId}
              contentContainerStyle={styles.targetList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setAbilityTarget(item.userId)}
                  style={[styles.targetButton, abilityTarget === item.userId && styles.targetButtonActive]}
                >
                  <Text style={styles.targetButtonText}>{item.profile?.username}</Text>
                </Pressable>
              )}
            />
          ) : null}
          <TextInput
            style={styles.noteInput}
            value={abilityNote}
            onChangeText={setAbilityNote}
            placeholder="Ability note / message id / clue context"
            placeholderTextColor={colors.textMuted}
          />
          <PrimaryButton label="Submit Daily Ability" onPress={submitAbility} loading={submittingAction} />
        </View>
      ) : null}

      <View style={styles.playersHeader}>
        <Text style={styles.panelTitle}>Players</Text>
      </View>
      <FlatList
        horizontal
        data={players}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.playerPreviewList}
        renderItem={({ item }) => (
          <View style={styles.playerPreviewCard}>
            <PlayerRow player={item} showRole={item.userId === myUserId || !item.isAlive} />
          </View>
        )}
      />

      <View style={styles.chatArea}>
        <Text style={styles.panelTitle}>Discussion Feed</Text>
        <FlatList
          data={visibleMessages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ChatMessageBubble message={item} currentUserId={myUserId} senderLabel={senderLabel(item)} />
          )}
          contentContainerStyle={styles.chatList}
        />
      </View>

      <ChatComposer canSend={canSendChat} players={players} onSend={sendMessage} />

      <View style={styles.bottomRow}>
        <PrimaryButton
          label={canVote ? 'Open Voting' : 'Voting Locked'}
          onPress={() => cycle && navigation.navigate('Voting', { gameId, dayNumber: cycle.dayNumber })}
          disabled={!canVote}
          variant="secondary"
        />
        {me?.isHost ? (
          <PrimaryButton label="Advance Phase (Host)" onPress={advancePhase} loading={advancing} />
        ) : null}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  dayTransition: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,16,24,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  dayTransitionText: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  header: {
    gap: 2,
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
  roleCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
  },
  roleName: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  roleHint: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
  },
  roleHintMuted: {
    color: colors.textMuted,
    fontSize: 12,
  },
  actionPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  panelTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  targetList: {
    gap: spacing.sm,
  },
  targetButton: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  targetButtonActive: {
    borderColor: colors.primary,
  },
  targetButtonText: {
    color: colors.text,
    fontSize: 12,
  },
  noteInput: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    color: colors.text,
    backgroundColor: colors.surfaceElevated,
  },
  playersHeader: {
    marginTop: spacing.xs,
  },
  playerPreviewList: {
    gap: spacing.sm,
  },
  playerPreviewCard: {
    width: 250,
  },
  chatArea: {
    flex: 1,
    gap: spacing.sm,
  },
  chatList: {
    paddingBottom: spacing.md,
  },
  bottomRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
