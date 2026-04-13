import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/colors';
import { GameMessage } from '../types/game';

interface ChatMessageBubbleProps {
  message: GameMessage;
  currentUserId: string;
  senderLabel: string;
}

const formatTime = (dateIso: string) =>
  new Date(dateIso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

export const ChatMessageBubble = ({ message, currentUserId, senderLabel }: ChatMessageBubbleProps) => {
  const isMine = message.senderId === currentUserId;
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  const containerStyles = [
    styles.container,
    isMine ? styles.mine : styles.theirs,
    message.visibility === 'system' && styles.system,
    message.localStatus === 'failed' && styles.failed,
  ];

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <View style={containerStyles}>
        <Text style={styles.sender}>{senderLabel}</Text>
        <Text style={styles.messageText}>{message.content}</Text>
        <View style={styles.footer}>
          <Text style={styles.meta}>{formatTime(message.createdAt)}</Text>
          {message.localStatus === 'pending' ? <Text style={styles.meta}>Sending…</Text> : null}
          {message.localStatus === 'failed' ? <Text style={[styles.meta, styles.failedText]}>Failed</Text> : null}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    maxWidth: '88%',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    gap: 4,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  system: {
    alignSelf: 'center',
    backgroundColor: 'rgba(47, 166, 248, 0.15)',
    borderColor: colors.primaryMuted,
  },
  failed: {
    borderColor: colors.danger,
  },
  sender: {
    color: colors.textMuted,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  messageText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 20,
  },
  footer: {
    marginTop: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
  },
  failedText: {
    color: colors.danger,
  },
});
