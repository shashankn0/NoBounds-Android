import { usePalette } from '@/contexts/palette-context';

export function useTheme() {
  return usePalette().colors;
}
