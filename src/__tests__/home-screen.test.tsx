/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Alert } from 'react-native';

import HomeScreen from '@/app/(tabs)/index';
import type { Habit } from '@/lib/habits';

const mockFetchHabits = jest.fn();
const mockFetchCompletionsInRange = jest.fn();
const mockToggleHabitToday = jest.fn();
const mockFetchCycleProfile = jest.fn();
const mockInsertCycleProfile = jest.fn();
const mockInsertCyclePermissions = jest.fn();

const mockSessionValue = {
  session: { user: { id: 'me' } },
  couple: { id: 'c1', partnerId: 'partner', partnerName: 'Alex', partnerAvatarUrl: null },
  featuredAvatarUrl: null,
};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(),
}));
const mockUseEffect = useEffect;

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    mockUseEffect(cb, [cb]);
  },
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
jest.mock('@/lib/extension-preferences', () => ({
  DEFAULT_EXTENSION_ENABLED: {
    habits: true,
    pet: false,
    'cycle-tracking': true,
    'date-ideas': false,
    gifts: false,
    'weekly-share': false,
    'todo-list': false,
  },
  EXTENSION_IDS: ['habits', 'cycle-tracking'],
  loadExtensionEnabled: jest.fn(async () => ({
    habits: true,
    pet: false,
    'cycle-tracking': true,
    'date-ideas': false,
    gifts: false,
    'weekly-share': false,
    'todo-list': false,
  })),
  loadExtensionOrder: jest.fn(async () => ['habits', 'cycle-tracking']),
}));
jest.mock('@/lib/cycle-tracking', () => {
  const actual = jest.requireActual('@/lib/cycle-tracking');
  return {
    ...actual,
    fetchCycleProfile: (...args: unknown[]) => mockFetchCycleProfile(...args),
    fetchPeriodLogs: jest.fn(async () => []),
  };
});
jest.mock('@/lib/pets', () => ({
  fetchPets: jest.fn(async () => []),
}));
jest.mock('@/lib/storage', () => ({
  getSignedUrl: jest.fn(async () => null),
}));
jest.mock('@/lib/notifications', () => ({
  fetchUnreadNotificationCount: jest.fn(async () => 0),
}));
jest.mock('@/lib/reunion', () => ({
  fetchReunionDates: jest.fn(async () => ({ startDate: null, endDate: null })),
  formatReunionDateRange: jest.fn(() => ''),
  reunionStatus: jest.fn(() => null),
  updateReunionDates: jest.fn(),
}));
jest.mock('@/lib/habits', () => {
  const actual = jest.requireActual('@/lib/habits');
  return {
    ...actual,
    fetchHabits: (...args: unknown[]) => mockFetchHabits(...args),
    fetchCompletionsInRange: (...args: unknown[]) => mockFetchCompletionsInRange(...args),
    toggleHabitToday: (...args: unknown[]) => mockToggleHabitToday(...args),
  };
});
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'cycle_tracking_profiles') {
        return { insert: (...args: unknown[]) => mockInsertCycleProfile(...args) };
      }
      if (table === 'cycle_sharing_permissions') {
        return { insert: (...args: unknown[]) => mockInsertCyclePermissions(...args) };
      }
      const chain = {
        select: () => chain,
        eq: () => chain,
        neq: () => chain,
        order: () => chain,
        limit: async () => ({ data: [], error: null }),
      };
      return chain;
    },
  },
}));

const sampleHabit: Habit = {
  id: 'h1',
  couple_id: 'c1',
  owner_user_id: 'me',
  title: 'Drink water',
  owner_scope: 'mine',
  completion_policy: 'either',
  sort_order: 0,
  created_at: '2026-12-01T00:00:00Z',
  habit_kind: 'standard',
  reminder_hour: null,
};

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchHabits.mockResolvedValue([sampleHabit]);
    mockFetchCompletionsInRange.mockResolvedValue([]);
    mockFetchCycleProfile.mockResolvedValue(null);
    mockInsertCycleProfile.mockResolvedValue({ error: null });
    mockInsertCyclePermissions.mockResolvedValue({ error: null });
  });

  it('alerts and skips reloading when toggling a habit fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockToggleHabitToday.mockRejectedValueOnce(new Error('offline'));

    await render(<HomeScreen />);
    await waitFor(() => expect(screen.getByText('Drink water')).toBeTruthy());

    const callsBeforeToggle = mockFetchHabits.mock.calls.length;
    await fireEvent.press(screen.getByText('Drink water'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not update habit', 'Check your connection and try again.');
    });
    expect(mockFetchHabits).toHaveBeenCalledTimes(callsBeforeToggle);
    alertSpy.mockRestore();
  });

  it('alerts and stops when enabling cycle sharing fails with a non-duplicate error', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockInsertCycleProfile.mockResolvedValueOnce({ error: { code: '500', message: 'offline' } });

    await render(<HomeScreen />);
    await waitFor(() => expect(screen.getByText('Enable cycle sharing')).toBeTruthy());

    await fireEvent.press(screen.getByText('Enable cycle sharing'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not turn on cycle sharing', 'Check your connection and try again.');
    });
    expect(mockInsertCyclePermissions).not.toHaveBeenCalled();
    expect(mockFetchCycleProfile).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  it('alerts and stops when the sharing permissions insert fails', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockInsertCyclePermissions.mockResolvedValueOnce({ error: { code: '500', message: 'offline' } });

    await render(<HomeScreen />);
    await waitFor(() => expect(screen.getByText('Enable cycle sharing')).toBeTruthy());

    await fireEvent.press(screen.getByText('Enable cycle sharing'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Could not turn on cycle sharing', 'Check your connection and try again.');
    });
    expect(mockFetchCycleProfile).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  it('ignores 23505 duplicate errors when retrying cycle sharing setup', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockInsertCycleProfile.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate' } });
    mockInsertCyclePermissions.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate' } });

    await render(<HomeScreen />);
    await waitFor(() => expect(screen.getByText('Enable cycle sharing')).toBeTruthy());

    await fireEvent.press(screen.getByText('Enable cycle sharing'));

    await waitFor(() => expect(mockFetchCycleProfile).toHaveBeenCalledTimes(2));
    expect(alertSpy).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });
});
