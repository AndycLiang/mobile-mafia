import { StyleSheet, Text, View } from 'react-native';
import { GamePlayer } from '../types/game';
import { colors, spacing } from '../theme/colors';

interface PlayerRowProps {
  player: GamePlayer;
  showRole?: boolean;
}

export const PlayerRow = ({ player, showRole = false }: PlayerRowProps) => (
  <View style={styles.row}>
    <View style={styles.meta}>
      <Text style={styles.name}>{player.profile?.username ?? 'Unknown'}</Text>
      <Text style={styles.subtext}>
        {player.isHost ? 'Host' : 'Member'} • {player.isAlive ? 'Alive' : 'Eliminated'}
        {player.isSpectator ? ' • Spectator' : ''}
      </Text>
      {showRole && player.role ? <Text style={styles.role}>{player.role.name}</Text> : null}
    </View>
    <View style={[styles.badge, player.isReady ? styles.ready : styles.waiting]}>
      <Text style={styles.badgeLabel}>{player.isReady ? 'READY' : 'WAITING'}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  meta: {
    flex: 1,
    gap: 4,
  },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  subtext: {
    color: colors.textMuted,
    fontSize: 12,
  },
  role: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  badge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  ready: {
    backgroundColor: 'rgba(79, 211, 138, 0.2)',
  },
  waiting: {
    backgroundColor: 'rgba(245, 177, 74, 0.2)',
  },
  badgeLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
