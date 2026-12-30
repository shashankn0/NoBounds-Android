/// <reference types="jest" />
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { router } from 'expo-router';

import { unregisterPush, watchNotificationTaps } from '@/lib/push';

let mockDeleteError: { message: string } | null = null;

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => 'device-1'),
  setItem: jest.fn(async () => {}),
}));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(async () => {}),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => {
      const chain = {
        delete: () => chain,
        eq: () => chain,
        then: (resolve: (value: unknown) => void) => resolve({ error: mockDeleteError }),
      };
      return chain;
    },
  },
}));

const response = { notification: { request: { content: { data: { nb_type: 'presence_new_photo', photo_id: 'p1' } } } } };

describe('push cleanup', () => {
  const realOS = Platform.OS;
  beforeEach(() => {
    jest.clearAllMocks();
    mockDeleteError = null;
    Platform.OS = 'android';
  });
  afterEach(() => {
    Platform.OS = realOS;
  });

  it('leaves the phone token alone when the row is removed', async () => {
    await unregisterPush('me');
    expect(Notifications.unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });

  it('cancels the phone token when the row could not be removed', async () => {
    mockDeleteError = { message: 'offline' };
    await unregisterPush('me');
    expect(Notifications.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('does not block sign-out when both cleanups fail', async () => {
    mockDeleteError = { message: 'offline' };
    jest.mocked(Notifications.unregisterForNotificationsAsync).mockRejectedValueOnce(new Error('offline'));
    await expect(unregisterPush('me')).resolves.toBeUndefined();
  });

  it('forgets a tapped notification so the next account does not open it', async () => {
    let lastTap: unknown = response;
    jest.mocked(Notifications.getLastNotificationResponseAsync).mockImplementation(async () => lastTap as never);
    jest.mocked(Notifications.clearLastNotificationResponse).mockImplementation(() => {
      lastTap = null;
    });
    const stop = watchNotificationTaps();
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/photo-detail', params: { photoId: 'p1' } });

    stop();
    watchNotificationTaps();
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('forgets a notification tapped while the app is open', () => {
    watchNotificationTaps();
    const listener = jest.mocked(Notifications.addNotificationResponseReceivedListener).mock.calls[0][0];
    listener(response as never);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalledTimes(1);
  });
});
