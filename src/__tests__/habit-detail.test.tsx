/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import HabitDetailScreen from '@/app/habit-detail';
import type { Habit } from '@/lib/habits';

const mockFetchHabits = jest.fn();
const mockFetchCompletionsInRange = jest.fn();
const mockSetHabitCompletion = jest.fn();

const mockSessionValue = {
  session: { user: { id: 'me' } },
  couple: null,
};

const mockUseEffect = useEffect;

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    mockUseEffect(cb, [cb]);
  },
  useLocalSearchParams: () => ({ habitId: 'h1' }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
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
  useSession: () => mockSessionValue,
}));
jest.mock('@/lib/habits', () => {
  const actual = jest.requireActual('@/lib/habits');
  return {
    ...actual,
    fetchHabits: (...args: unknown[]) => mockFetchHabits(...args),
    fetchCompletionsInRange: (...args: unknown[]) => mockFetchCompletionsInRange(...args),
    setHabitCompletion: (...args: unknown[]) => mockSetHabitCompletion(...args),
  };
});

const sampleHabit: Habit = {
  id: 'h1',
  couple_id: null,
  owner_user_id: 'me',
  title: 'Drink water',
  owner_scope: 'mine',
  completion_policy: 'either',
  sort_order: 0,
  created_at: '2026-12-01T00:00:00Z',
  habit_kind: 'standard',
  reminder_hour: null,
};

describe('HabitDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchHabits.mockResolvedValue([sampleHabit]);
    mockFetchCompletionsInRange.mockResolvedValue([]);
  });

  it('shows an error and skips reloading when toggling today fails', async () => {
    mockSetHabitCompletion.mockRejectedValueOnce(new Error('offline'));

    await render(<HabitDetailScreen />);
    await waitFor(() => expect(screen.getAllByText('Drink water').length).toBeGreaterThan(1));

    const callsBeforeToggle = mockFetchHabits.mock.calls.length;
    await fireEvent.press(screen.getAllByText('Drink water')[1]);

    await waitFor(() => expect(screen.getByText('Could not update habit')).toBeTruthy());
    expect(mockFetchHabits).toHaveBeenCalledTimes(callsBeforeToggle);
  });
});
