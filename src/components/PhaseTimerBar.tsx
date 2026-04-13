import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme/colors';

interface PhaseTimerBarProps {
  phase: string;
  timeLabel: string;
  progress: number;
}

export const PhaseTimerBar = ({ phase, timeLabel, progress }: PhaseTimerBarProps) => (
  <View style={styles.card}>
    <View style={styles.row}>
      <Text style={styles.phase}>{phase.toUpperCase()}</Text>
      <Text style={styles.timer}>{timeLabel}</Text>
    </View>
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, progress * 100))}%` }]} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  phase: {
    color: colors.primary,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontSize: 12,
  },
  timer: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  track: {
    height: 6,
    width: '100%',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
});
