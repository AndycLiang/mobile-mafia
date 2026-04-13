import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoadingOverlay } from '../components/LoadingOverlay';
import { AuthScreen } from '../screens/AuthScreen';
import { GameScreen } from '../screens/GameScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LobbyScreen } from '../screens/LobbyScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { ResultsScreen } from '../screens/ResultsScreen';
import { VotingScreen } from '../screens/VotingScreen';
import { useSessionStore } from '../store/useSessionStore';
import { colors } from '../theme/colors';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const stackScreenOptions = {
  headerStyle: {
    backgroundColor: colors.surface,
  },
  headerTintColor: colors.text,
  headerTitleStyle: {
    fontWeight: '700' as const,
  },
  contentStyle: {
    backgroundColor: colors.background,
  },
};

export default function RootNavigator() {
  const { session, isBootstrapping } = useSessionStore((state) => ({
    session: state.session,
    isBootstrapping: state.isBootstrapping,
  }));

  if (isBootstrapping) {
    return <LoadingOverlay label="Syncing session..." />;
  }

  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      {session ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Daily Deduction' }} />
          <Stack.Screen name="Lobby" component={LobbyScreen} options={{ title: 'Lobby' }} />
          <Stack.Screen name="Game" component={GameScreen} options={{ title: 'Game Room' }} />
          <Stack.Screen name="Voting" component={VotingScreen} options={{ title: 'Voting' }} />
          <Stack.Screen name="Results" component={ResultsScreen} options={{ title: 'Results' }} />
          <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthScreen} options={{ title: 'Sign In' }} />
      )}
    </Stack.Navigator>
  );
}
