import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { AppTextInput } from '../components/AppTextInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { authService } from '../services/authService';
import { gameService } from '../services/gameService';
import { useSessionStore } from '../store/useSessionStore';
import { colors, spacing } from '../theme/colors';
import { FriendLink } from '../types/game';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export const ProfileScreen = ({ navigation }: Props) => {
  const session = useSessionStore((state) => state.session);
  const profile = useSessionStore((state) => state.profile);
  const setProfile = useSessionStore((state) => state.setProfile);
  const [username, setUsername] = useState(profile?.username ?? '');
  const [friends, setFriends] = useState<FriendLink[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const loadFriends = async () => {
        if (!session?.user.id) {
          return;
        }
        try {
          const links = await gameService.fetchFriends(session.user.id);
          setFriends(links);
        } catch (error) {
          console.error(error);
        }
      };
      loadFriends();
    }, [session?.user.id]),
  );

  const saveProfile = async () => {
    if (!session?.user.id) {
      return;
    }
    if (!username.trim()) {
      Alert.alert('Invalid username', 'Username cannot be empty.');
      return;
    }
    setLoading(true);
    try {
      const updated = await authService.updateProfile(session.user.id, { username: username.trim() });
      setProfile(updated);
      Alert.alert('Saved', 'Your profile was updated.');
    } catch (error) {
      Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authService.signOut();
    } catch (error) {
      Alert.alert('Sign out failed', error instanceof Error ? error.message : 'Unknown error');
    }
  };

  return (
    <Screen scroll>
      <View style={styles.card}>
        <Text style={styles.title}>Profile</Text>
        <AppTextInput label="Username" value={username} onChangeText={setUsername} />
        <Text style={styles.stat}>Games Played: {profile?.gamesPlayed ?? 0}</Text>
        <Text style={styles.stat}>Wins: {profile?.wins ?? 0}</Text>
        <PrimaryButton label="Save Profile" onPress={saveProfile} loading={loading} />
      </View>

      <View style={styles.card}>
        <Text style={styles.subtitle}>Friends (Bonus)</Text>
        {friends.length === 0 ? (
          <Text style={styles.empty}>No friends linked yet. Add from server-side tooling or future UI.</Text>
        ) : (
          <FlatList
            data={friends}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Text style={styles.friendRow}>{item.friendProfile?.username ?? item.friendId}</Text>
            )}
          />
        )}
      </View>

      <PrimaryButton label="Back" onPress={() => navigation.goBack()} variant="secondary" />
      <PrimaryButton label="Sign Out" onPress={logout} variant="danger" />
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
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  stat: {
    color: colors.textMuted,
    fontSize: 14,
  },
  empty: {
    color: colors.textMuted,
    fontSize: 13,
  },
  friendRow: {
    color: colors.text,
    fontSize: 14,
    paddingVertical: 4,
  },
});
