import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, spacing } from '../theme/colors';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
}

export const PrimaryButton = ({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  style,
}: PrimaryButtonProps) => {
  const tone = variantStyles[variant];

  return (
    <Pressable
      style={[styles.button, tone.button, (disabled || loading) && styles.buttonDisabled, style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? <ActivityIndicator color={colors.text} /> : <Text style={[styles.label, tone.label]}>{label}</Text>}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  label: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
});

const variantStyles = {
  primary: StyleSheet.create({
    button: { backgroundColor: colors.primary },
    label: { color: colors.text },
  }),
  secondary: StyleSheet.create({
    button: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border },
    label: { color: colors.text },
  }),
  danger: StyleSheet.create({
    button: { backgroundColor: colors.danger },
    label: { color: colors.text },
  }),
};
