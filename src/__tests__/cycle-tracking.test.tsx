/// <reference types="jest" />
import { render, screen, waitFor } from '@testing-library/react-native';

import CycleTrackingScreen from '@/app/cycle-tracking';

let mockPartnerLogs: { id: string; period_start_date: string }[] = [];

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useFocusEffect: (effect: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories run before imports
    const { useEffect } = require('react');
    useEffect(effect, [effect]);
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
jest.mock('@/contexts/palette-context', () => ({ usePalette: () => ({ isDark: false }) }));
const mockSession = { session: { user: { id: 'me' } }, couple: { id: 'c1', partnerId: 'partner' } };
jest.mock('@/contexts/session-context', () => ({ useSession: () => mockSession }));
jest.mock('@/lib/cycle-display-preferences', () => ({
  loadHideMyCycle: async () => true,
  loadPartnerCycleFirst: async () => false,
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/cycle-tracking', () => ({
  ...jest.requireActual('@/lib/cycle-tracking'),
  isProfileActivelySharing: () => true,
  fetchCycleProfile: async () => ({ user_id: 'me', avg_cycle_length_days: 28, avg_period_length_days: 5 }),
  fetchPeriodLogs: async () => [],
  fetchDailyEntries: async () => [],
  fetchPartnerProfile: async () => ({ user_id: 'partner', avg_cycle_length_days: 28, avg_period_length_days: 5 }),
  fetchPartnerSharingPermissions: async () => ({ share_phase: true, share_moods: false, share_symptoms: false, share_period_dates: false }),
  fetchPartnerPeriodLogs: async () => mockPartnerLogs,
  fetchPartnerDailyEntries: async () => [],
}));

describe('partner cycle phase', () => {
  it('shows no phase or tips when no period is visible', async () => {
    mockPartnerLogs = [];
    await render(<CycleTrackingScreen />);
    await waitFor(() => expect(screen.getByText('Your partner is sharing, but phase data is not visible yet.')).toBeTruthy());
    expect(screen.queryByText('Support tips')).toBeNull();
  });

  it('shows the phase and tips once a period is visible', async () => {
    mockPartnerLogs = [{ id: 'p1', period_start_date: '2026-12-20' }];
    await render(<CycleTrackingScreen />);
    await waitFor(() => expect(screen.getByText('Support tips')).toBeTruthy());
  });
});
