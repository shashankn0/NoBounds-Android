/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import CycleSharingSettingsScreen from '@/app/cycle-sharing-settings';

const mockFetchSharingPermissions = jest.fn();
const mockFetchCycleProfile = jest.fn();
const mockUpsertSharingPermissions = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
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
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/cycle-display-preferences', () => ({
  loadHideMyCycle: jest.fn(async () => false),
  loadPartnerCycleFirst: jest.fn(async () => false),
  saveHideMyCycle: jest.fn(),
  savePartnerCycleFirst: jest.fn(),
}));
jest.mock('@/lib/cycle-tracking', () => ({
  fetchSharingPermissions: (...args: unknown[]) => mockFetchSharingPermissions(...args),
  fetchCycleProfile: (...args: unknown[]) => mockFetchCycleProfile(...args),
  instantUnlinkCycleSharing: jest.fn(),
  upsertSharingPermissions: (...args: unknown[]) => mockUpsertSharingPermissions(...args),
}));

describe('CycleSharingSettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpsertSharingPermissions.mockResolvedValue(undefined);
  });

  it('defaults all five share flags to false and allows saving when profile exists without permissions row', async () => {
    mockFetchSharingPermissions.mockResolvedValueOnce(null);
    mockFetchCycleProfile.mockResolvedValueOnce({
      user_id: 'me',
      couple_id: 'c1',
      opted_in_at: '2026-12-01T00:00:00Z',
      sharing_enabled: true,
      unlinked_at: null,
      avg_cycle_length_days: 28,
      avg_period_length_days: 5,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    });

    await render(<CycleSharingSettingsScreen />);
    await waitFor(() => expect(screen.getByText('Sharing permissions')).toBeTruthy());

    const switches = screen.getAllByRole('switch');
    // 2 display switches + 5 sharing permission switches
    expect(switches).toHaveLength(7);
    for (const sw of switches.slice(2)) {
      expect(sw.props.value).toBe(false);
    }

    await fireEvent.press(screen.getByText('Save permissions'));
    await waitFor(() =>
      expect(mockUpsertSharingPermissions).toHaveBeenCalledWith({
        share_phase: false,
        share_period_dates: false,
        share_flow_details: false,
        share_moods: false,
        share_symptoms: false,
      })
    );
  });

  it('hides sharing switches and keeps save disabled when no own cycle profile exists', async () => {
    mockFetchSharingPermissions.mockResolvedValueOnce(null);
    mockFetchCycleProfile.mockResolvedValueOnce(null);

    await render(<CycleSharingSettingsScreen />);
    await waitFor(() => expect(screen.getByText('Display')).toBeTruthy());

    expect(screen.queryByText('Sharing permissions')).toBeNull();
    await fireEvent.press(screen.getByText('Save permissions'));
    expect(mockUpsertSharingPermissions).not.toHaveBeenCalled();
  });

  it('hides sharing switches and shows error when loading fails', async () => {
    mockFetchSharingPermissions.mockRejectedValueOnce(new Error('offline'));
    mockFetchCycleProfile.mockResolvedValueOnce({ user_id: 'me' });

    await render(<CycleSharingSettingsScreen />);
    await waitFor(() => expect(screen.getByText('offline')).toBeTruthy());

    expect(screen.queryByText('Sharing permissions')).toBeNull();
    await fireEvent.press(screen.getByText('Save permissions'));
    expect(mockUpsertSharingPermissions).not.toHaveBeenCalled();
  });
});
