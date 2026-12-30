/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import CycleLogScreen from '@/app/cycle-log';

const mockFetchDailyEntry = jest.fn();
const mockLogDailyEntry = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({ date: '2026-12-20' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/use-theme', () => {
  const { Palettes } = jest.requireActual('@/constants/palettes');
  const first = Object.keys(Palettes)[0];
  return { useTheme: () => Palettes[first].light };
});
jest.mock('@/contexts/palette-context', () => ({
  usePalette: () => ({ isDark: false }),
}));
jest.mock('@/contexts/session-context', () => ({
  useSession: () => ({ couple: { id: 'c1' } }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/cycle-tracking', () => ({
  ...jest.requireActual('@/lib/cycle-tracking'),
  fetchDailyEntry: (...args: unknown[]) => mockFetchDailyEntry(...args),
  logDailyEntry: (...args: unknown[]) => mockLogDailyEntry(...args),
}));

describe('CycleLogScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogDailyEntry.mockResolvedValue(undefined);
  });

  it('blocks saving when the saved entry could not load', async () => {
    mockFetchDailyEntry.mockRejectedValueOnce({ message: 'offline' });

    await render(<CycleLogScreen />);
    await waitFor(() => expect(screen.getByText('Could not load this day. Go back and try again.')).toBeTruthy());
    await fireEvent.press(screen.getByText('Save'));

    expect(mockLogDailyEntry).not.toHaveBeenCalled();
  });

  it('saves when the day has no entry yet', async () => {
    mockFetchDailyEntry.mockResolvedValueOnce(null);

    await render(<CycleLogScreen />);
    await waitFor(() => expect(mockFetchDailyEntry).toHaveBeenCalled());
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(mockLogDailyEntry).toHaveBeenCalledWith('c1', '2026-12-20', { mood: null, flowLevel: null, symptoms: [] }));
  });
});
