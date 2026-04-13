import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, spacing } from '../theme/colors';
import { GamePlayer, MessageVisibility } from '../types/game';
import { PrimaryButton } from './PrimaryButton';

interface ChatComposerProps {
  canSend: boolean;
  players: GamePlayer[];
  onSend: (payload: { content: string; visibility: MessageVisibility; targetUserId: string | null }) => Promise<void>;
}

const visibilityOptions: MessageVisibility[] = ['public', 'whisper', 'spectator'];

export const ChatComposer = ({ canSend, players, onSend }: ChatComposerProps) => {
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<MessageVisibility>('public');
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const whisperTargets = useMemo(
    () => players.filter((player) => player.isAlive || player.isSpectator),
    [players],
  );

  const submit = async () => {
    const trimmed = content.trim();
    if (!trimmed || !canSend || sending) {
      return;
    }
    if (visibility === 'whisper' && !targetUserId) {
      return;
    }
    setSending(true);
    try {
      await onSend({ content: trimmed, visibility, targetUserId });
      setContent('');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.visibilityRow}>
        {visibilityOptions.map((option) => (
          <Pressable
            key={option}
            style={[styles.visibilityChip, visibility === option && styles.visibilityChipActive]}
            onPress={() => {
              setVisibility(option);
              if (option !== 'whisper') {
                setTargetUserId(null);
              }
            }}
          >
            <Text style={[styles.visibilityText, visibility === option && styles.visibilityTextActive]}>
              {option.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {visibility === 'whisper' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.targetRow}>
          {whisperTargets.map((player) => (
            <Pressable
              key={player.userId}
              style={[styles.targetChip, targetUserId === player.userId && styles.targetChipActive]}
              onPress={() => setTargetUserId(player.userId)}
            >
              <Text style={styles.targetText}>{player.profile?.username}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={canSend ? 'Send your deduction...' : 'You cannot chat in this phase'}
          placeholderTextColor={colors.textMuted}
          value={content}
          onChangeText={setContent}
          editable={canSend}
        />
        <PrimaryButton label="Send" onPress={submit} disabled={!canSend || !content.trim()} loading={sending} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  visibilityRow: {
    gap: spacing.sm,
  },
  visibilityChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  visibilityChipActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  visibilityText: {
    color: colors.textMuted,
    fontSize: 11,
    letterSpacing: 0.5,
    fontWeight: '700',
  },
  visibilityTextActive: {
    color: colors.text,
  },
  targetRow: {
    gap: spacing.sm,
  },
  targetChip: {
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  targetChipActive: {
    borderColor: colors.primary,
  },
  targetText: {
    color: colors.text,
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: spacing.md,
  },
});
