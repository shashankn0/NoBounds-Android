/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import DayHabitsScreen from '@/app/day-habits';
import type { Habit } from '@/lib/habits';

let mockDateParam = '2026-12-20';
const mockFetchHabits = jest.fn();
const mockFetchCompletionsInRange = jest.fn();
const mockSetHabitCompletion = jest.fn();
const mockFetchTimelineFeed = jest.fn();

const mockSessionValue = {
  session: { user: { id: 'me' } },
  couple: null,
};

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => ({ date: mockDateParam }),
}));
jest.mock('@/lib/supabase', () => ({
  supabase: {},
  errorMessage: (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : fallback,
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
  useSession: () => mockSessionValue,
}));
jest.mock('@/lib/important-dates', () => ({
  fetchImportantDates: jest.fn(async () => []),
}));
jest.mock('@/lib/timeline', () => ({
  fetchTimelineFeed: (...args: unknown[]) => mockFetchTimelineFeed(...args),
  timelineHeaderLine: jest.fn(() => ''),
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

describe('DayHabitsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDateParam = '2026-12-20';
    mockFetchHabits.mockResolvedValue([sampleHabit]);
    mockFetchCompletionsInRange.mockResolvedValue([]);
    mockFetchTimelineFeed.mockResolvedValue([]);
  });

  it('alerts and skips reloading when toggling a habit fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockSetHabitCompletion.mockRejectedValueOnce(new Error('offline'));

    await render(<DayHabitsScreen />);
    await waitFor(() => expect(screen.getByText('Drink water')).toBeTruthy());

    const callsBeforeToggle = mockFetchHabits.mock.calls.length;
    await fireEvent.press(screen.getByText('Drink water'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not update habit', 'Check your connection and try again.');
    });
    expect(mockFetchHabits).toHaveBeenCalledTimes(callsBeforeToggle);
    alertSpy.mockRestore();
  });

  it('shows an error and does not claim no habits or no activity when loading fails', async () => {
    mockFetchHabits.mockRejectedValueOnce({ message: 'habits offline' });
    mockFetchTimelineFeed.mockRejectedValueOnce({ message: 'activity offline' });

    await render(<DayHabitsScreen />);

    await waitFor(() => expect(screen.getByText('habits offline')).toBeTruthy());
    expect(screen.getByText('activity offline')).toBeTruthy();
    expect(screen.queryByText('No habits for this day.')).toBeNull();
    expect(screen.queryByText('No activity on this day.')).toBeNull();
  });

  it('ignores late responses from a previous date when date changes', async () => {
    let resolveOldHabits!: (rows: Habit[]) => void;
    let resolveOldActivity!: (rows: unknown[]) => void;
    mockFetchHabits
      .mockImplementationOnce(() => new Promise<Habit[]>((resolve) => { resolveOldHabits = resolve; }))
      .mockResolvedValueOnce([{ ...sampleHabit, id: 'h2', title: 'New day habit' }]);
    mockFetchTimelineFeed
      .mockImplementationOnce(() => new Promise<unknown[]>((resolve) => { resolveOldActivity = resolve; }))
      .mockResolvedValueOnce([]);

    const view = await render(<DayHabitsScreen />);

    mockDateParam = '2026-12-21';
    await view.rerender(<DayHabitsScreen />);

    await waitFor(() => expect(screen.getByText('New day habit')).toBeTruthy());

    resolveOldHabits([{ ...sampleHabit, id: 'h-old', title: 'Stale day habit' }]);
    resolveOldActivity([
      {
        item_type: 'memory',
        item_id: 'stale-1',
        occurred_at: '2026-12-20T12:00:00Z',
        title: 'Stale activity',
        subtitle: 'Stale subtitle',
        entity_type: 'memory',
        entity_id: 'stale-1',
        is_favorite: false,
        metadata: {},
      },
    ]);
    await waitFor(() => expect(screen.getByText('No activity on this day.')).toBeTruthy());

    expect(screen.queryByText('Stale day habit')).toBeNull();
    expect(screen.queryByText('Stale subtitle')).toBeNull();
    expect(screen.getByText('New day habit')).toBeTruthy();
  });
});
