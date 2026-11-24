// Push notifications: permission, registering this phone with the server,
// and opening the right booking (or feedback reply) when a notification is tapped.
//
// The server sends through Expo's push service, so each phone registers its
// Expo push token (PUT /v1/me/devices) and removes it on sign-out.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';

import { api } from './api';
import { getItem, removeItem, setItem } from './storage';

const TOKEN_KEY = 'pushToken';
const DISMISSED_KEY = 'pushPromptDismissed';

export type PushStatus = 'unsupported' | 'undetermined' | 'granted' | 'denied';

/** Real phones only: web and simulators can't get a push token. */
export function pushSupported() {
  return Platform.OS !== 'web' && Device.isDevice;
}

if (Platform.OS !== 'web') {
  // show notifications that arrive while the app is open, too
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function pushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

/**
 * Asks for permission (the system dialog appears only the first time) and
 * registers this phone. Returns the resulting status.
 */
export async function enablePush(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported';
  if (Platform.OS === 'android') {
    // Android 8+: notifications need a channel; Android 13+ asks only after one exists
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Bookings',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? 'undetermined' : 'denied';
  await registerDevice();
  return 'granted';
}

/** Sends this phone's current push token to the server (tokens can change). */
export async function registerDevice() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    // set by `eas init`; until then there is no token to get
    console.warn('push: no EAS projectId yet, skipping registration');
    return;
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api('PUT', '/v1/me/devices', { expo_token: token, platform: Platform.OS });
  await setItem(TOKEN_KEY, token);
}

/** Called on sign-out, while still signed in, so the old account stops getting this phone's pushes. */
export async function unregisterDevice() {
  const token = await getItem(TOKEN_KEY);
  if (!token) return;
  await api('DELETE', '/v1/me/devices', { expo_token: token }).catch(() => {});
  await removeItem(TOKEN_KEY);
}

export async function promptDismissed() {
  return (await getItem(DISMISSED_KEY)) === '1';
}
export async function dismissPrompt() {
  await setItem(DISMISSED_KEY, '1');
}

/** When permission was refused for good, only the system settings can turn it back on. */
export function openSystemSettings() {
  Linking.openSettings().catch(() => {});
}

/**
 * While signed in: refresh the registration on start (if already allowed),
 * and open the booking when a notification is tapped.
 */
export function usePushWiring(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn || !pushSupported()) return;
    pushStatus().then((s) => {
      if (s === 'granted') registerDevice().catch(() => {});
    });
    const open = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data;
      const id = data?.booking_id;
      const fid = data?.feedback_id;
      if (typeof id === 'number' || typeof id === 'string') {
        router.push({ pathname: '/booking/[id]', params: { id: String(id) } });
      } else if (typeof fid === 'number' || typeof fid === 'string') {
        router.push({ pathname: '/feedback/[id]', params: { id: String(fid) } });
      }
    };
    // the tap that launched the app, then taps while it runs
    Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [signedIn]);
}
