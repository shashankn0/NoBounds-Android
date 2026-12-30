import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const neverChanges = () => () => {};

export function useColorScheme() {
  // false during SSR and first client pass to avoid hydration mismatch
  const hasHydrated = useSyncExternalStore(neverChanges, () => true, () => false);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
