/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import { MonthCalendar } from '@/components/month-calendar';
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
  router: { push: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    mockUseEffect(cb, [cb]);
  },
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-theme', () => {
  const { Palettes } = jest.requireActual('@/constants/palettes');
  const first = Object.keys(Palettes)[0];
  return { useTheme: () => Palettes[first].light };
});
jest.mock('@/contexts/session-context', () => ({
  useSession: () => mockSessionValue,
}));
jest.mock('@/lib/important-dates', () => ({
  fetchImportantDates: jest.fn(async () => []),
}));
jest.mock('@/lib/reunion', () => ({
  fetchReunionDates: jest.fn(async () => ({ startDate: null, endDate: null })),
  isReunionDay: jest.fn(() => false),
  subscribeReunionChanges: jest.fn(() => () => {}),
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

describe('MonthCalendar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchHabits.mockResolvedValue([sampleHabit]);
    mockFetchCompletionsInRange.mockResolvedValue([]);
  });

  it('alerts and skips reloading when toggling a habit fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockSetHabitCompletion.mockRejectedValueOnce(new Error('offline'));

    await render(<MonthCalendar />);
    await fireEvent.press(screen.getByText('Week'));
    await waitFor(() => expect(screen.getByText('Drink water')).toBeTruthy());

    const callsBeforeToggle = mockFetchHabits.mock.calls.length;
    await fireEvent.press(screen.getByText('Drink water'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not update habit', 'Check your connection and try again.');
    });
    expect(mockFetchHabits).toHaveBeenCalledTimes(callsBeforeToggle);
    alertSpy.mockRestore();
  });
});
