import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const useNotifications = () => {
  useEffect(() => {
    const register = async () => {
      const settings = await Notifications.getPermissionsAsync();
      if (settings.status !== 'granted') {
        const next = await Notifications.requestPermissionsAsync();
        if (next.status !== 'granted') {
          return;
        }
      }

      await Notifications.setNotificationChannelAsync('daily-checkin', {
        name: 'Daily Check-in',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    };

    register().catch((error) => console.error('Notification setup error', error));
  }, []);
};
