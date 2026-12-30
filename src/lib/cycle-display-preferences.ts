import AsyncStorage from '@react-native-async-storage/async-storage';

// device-local display prefs only, separate from partner-visible cycle_sharing_permissions
const HIDE_MY_CYCLE_KEY = 'cycle_display_hide_my_cycle';
const PARTNER_CYCLE_FIRST_KEY = 'cycle_display_partner_cycle_first';

async function loadBool(key: string): Promise<boolean> {
  const stored = await AsyncStorage.getItem(key);
  return stored === 'true';
}

async function saveBool(key: string, value: boolean): Promise<void> {
  await AsyncStorage.setItem(key, value ? 'true' : 'false');
}

export const loadHideMyCycle = () => loadBool(HIDE_MY_CYCLE_KEY);
export const saveHideMyCycle = (value: boolean) => saveBool(HIDE_MY_CYCLE_KEY, value);
export const loadPartnerCycleFirst = () => loadBool(PARTNER_CYCLE_FIRST_KEY);
export const savePartnerCycleFirst = (value: boolean) => saveBool(PARTNER_CYCLE_FIRST_KEY, value);
