import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { routeForNotification } from '@/lib/notification-router';
import { supabase } from '@/lib/supabase';

// android uses android_push_tokens and dispatch-push-android (FCM HTTP v1)
const DEVICE_ID_KEY = 'nb.push.deviceId';
const CHANNEL_ID = 'default'; // must match android.notification.channel_id in dispatch-push-android

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// memoized so concurrent callers cannot mint two device ids
let deviceIdPromise: Promise<string> | null = null;
function getDeviceId(): Promise<string> {
  deviceIdPromise ??= loadOrCreateDeviceId();
  return deviceIdPromise;
}

async function loadOrCreateDeviceId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
  } catch {
    // ignore storage read error and mint a new id
  }
  const id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
  try {
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // best-effort, a fresh id next launch just leaves a stale row FCM cleans up
  }
  return id;
}

async function saveToken(userId: string, fcmToken: string) {
  const deviceId = await getDeviceId();
  const { error } = await supabase
    .from('android_push_tokens')
    .upsert(
      { user_id: userId, device_id: deviceId, fcm_token: fcmToken, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,device_id' }
    );
  if (error) {
    console.warn('[push] could not save token', error.message);
    return;
  }
  // keep one row per physical device by dropping stale device_ids for this token
  await supabase.from('android_push_tokens').delete().eq('user_id', userId).eq('fcm_token', fcmToken).neq('device_id', deviceId);
}

// returns false on emulators, denied permission, or builds without firebase config
export async function registerForPush(userId: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !Device.isDevice) return false;

  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'NoBounds',
      importance: Notifications.AndroidImportance.MAX,
    });

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return false;

    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data !== 'string') return false;
    await saveToken(userId, token.data);
    return true;
  } catch (err) {
    console.warn('[push] registration failed', err);
    return false;
  }
}

export function watchPushTokenRefresh(userId: string): () => void {
  const sub = Notifications.addPushTokenListener((token) => {
    if (typeof token.data === 'string') saveToken(userId, token.data);
  });
  return () => sub.remove();
}

// call before signOut so this device stops receiving pushes for the old account
export async function unregisterPush(userId: string) {
  if (Platform.OS !== 'android') return;
  try {
    const deviceId = await getDeviceId();
    const { error } = await supabase
      .from('android_push_tokens')
      .delete()
      .eq('user_id', userId)
      .eq('device_id', deviceId);
    // the row still points at this phone, so cancel the token it holds
    if (error) await Notifications.unregisterForNotificationsAsync();
  } catch {
    // best-effort, sign-out still proceeds
  }
}

function routeFromResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Record<string, unknown> | undefined;
  const type = typeof data?.nb_type === 'string' ? data.nb_type : null;
  if (type) routeForNotification(type, data);
  // android keeps the last tap, which would open again for the next account
  Notifications.clearLastNotificationResponse();
}

export function watchNotificationTaps(): () => void {
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) routeFromResponse(response);
    })
    .catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(routeFromResponse);
  return () => sub.remove();
}
