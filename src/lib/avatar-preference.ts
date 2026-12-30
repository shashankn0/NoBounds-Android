import AsyncStorage from '@react-native-async-storage/async-storage';

// per-device only via AsyncStorage, never synced to the partner
export type AvatarSource = 'mine' | 'partner';

const STORAGE_KEY = 'profile_avatar_source';

export async function loadAvatarSource(): Promise<AvatarSource> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  return stored === 'partner' ? 'partner' : 'mine';
}

export async function saveAvatarSource(source: AvatarSource): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, source);
}
