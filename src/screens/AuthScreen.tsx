import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { AppTextInput } from '../components/AppTextInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { authService } from '../services/authService';
import { colors, spacing } from '../theme/colors';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

export const AuthScreen = (_props: Props) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Enter an email to continue.');
      return;
    }
    if (mode === 'sign-up' && password.length < 6) {
      Alert.alert('Weak password', 'Use at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'sign-in') {
        await authService.signInWithPassword(email.trim(), password);
      } else {
        await authService.signUpWithPassword(email.trim(), password);
        Alert.alert('Check your inbox', 'Confirm your email and then sign in.');
        setMode('sign-in');
      }
    } catch (error) {
      Alert.alert('Auth failed', error instanceof Error ? error.message : 'Unknown auth error');
    } finally {
      setLoading(false);
    }
  };

  const sendMagicLink = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Enter your email first.');
      return;
    }
    setLoading(true);
    try {
      await authService.signInWithMagicLink(email.trim());
      Alert.alert('Magic link sent', 'Check your inbox and tap the secure link.');
    } catch (error) {
      Alert.alert('Could not send link', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Social Deduction Messenger</Text>
        <Text style={styles.subtitle}>Daily loops. Live chat. Hidden roles.</Text>
      </View>

      <AppTextInput label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <AppTextInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder={mode === 'sign-up' ? 'At least 6 chars' : ''}
      />

      <PrimaryButton
        label={mode === 'sign-in' ? 'Sign In' : 'Create Account'}
        onPress={submit}
        loading={loading}
      />
      <PrimaryButton label="Email Magic Link" onPress={sendMagicLink} loading={loading} variant="secondary" />

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {mode === 'sign-in' ? 'Need an account?' : 'Already have an account?'}
        </Text>
        <Text style={styles.link} onPress={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}>
          {mode === 'sign-in' ? 'Create one' : 'Sign in'}
        </Text>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 14,
  },
  footer: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  link: {
    color: colors.primary,
    fontWeight: '700',
  },
});
