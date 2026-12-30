/// <reference types="jest" />
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import TimelineScreen from '@/app/(tabs)/timeline';
import type { TimelineFeedItem } from '@/lib/timeline';

const mockFetchTimelineFeed = jest.fn();
const mockGetSignedUrls = jest.fn();

let mockCoupleId = 'c1';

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
  useSession: () => ({ session: { user: { id: 'me' } }, couple: { id: mockCoupleId, partnerId: 'p1', partnerName: 'Alex', partnerAvatarUrl: null } }),
}));
jest.mock('@/components/screen-header', () => ({
  ScreenHeader: () => null,
}));
jest.mock('@/components/month-calendar', () => ({
  MonthCalendar: () => null,
}));
jest.mock('@/lib/storage', () => ({
  getSignedUrls: (...args: unknown[]) => mockGetSignedUrls(...args),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/timeline', () => {
  const actual = jest.requireActual('@/lib/timeline');
  return {
    ...actual,
    fetchTimelineFeed: (...args: unknown[]) => mockFetchTimelineFeed(...args),
  };
});

function photoItem(id: string, path: string): TimelineFeedItem {
  return {
    item_type: 'photo',
    item_id: id,
    occurred_at: '2026-12-20T12:00:00Z',
    title: 'Photo',
    subtitle: path,
    entity_type: 'photo',
    entity_id: id,
    is_favorite: false,
    metadata: { storage_path: path },
  };
}

describe('TimelineScreen thumbnail ordering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCoupleId = 'c1';
  });

  it('drops the old feed when the couple changes', async () => {
    mockGetSignedUrls.mockResolvedValue({});
    mockFetchTimelineFeed.mockResolvedValueOnce([photoItem('p1', 'first-couple.jpg')]).mockReturnValue(new Promise(() => {}));

    const view = await render(<TimelineScreen />);
    await waitFor(() => expect(screen.getByText('first-couple.jpg')).toBeTruthy());

    mockCoupleId = 'c2';
    await view.rerender(<TimelineScreen />);
    expect(screen.queryByText('first-couple.jpg')).toBeNull();
  });

  it('ignores thumbnails from an older search that resolves after a newer search', async () => {
    jest.useFakeTimers();
    try {
      let resolveOldSigned!: (urls: Record<string, string>) => void;
      mockFetchTimelineFeed
        .mockResolvedValueOnce([photoItem('p1', 'old.jpg')])
        .mockResolvedValueOnce([photoItem('p2', 'new.jpg')]);
      mockGetSignedUrls.mockImplementation(async (bucket: string, paths: string[]) => {
        if (bucket !== 'presence' || paths.length === 0) return {};
        if (paths.includes('old.jpg')) {
          return new Promise<Record<string, string>>((resolve) => {
            resolveOldSigned = resolve;
          });
        }
        return { 'new.jpg': 'https://example.com/new.jpg' };
      });

      const view = await render(<TimelineScreen />);
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByText('old.jpg')).toBeTruthy();

      await fireEvent.changeText(screen.getByPlaceholderText('Search All'), 'new');
      await act(async () => {
        await jest.advanceTimersByTimeAsync(300);
      });
      await waitFor(() => expect(screen.getByText('new.jpg')).toBeTruthy());
      expect(JSON.stringify(view.toJSON())).toContain('https://example.com/new.jpg');

      // old thumbnail request resolves late and must not overwrite new thumbnails
      await act(async () => {
        resolveOldSigned({ 'old.jpg': 'https://example.com/old.jpg' });
      });
      const tree = JSON.stringify(view.toJSON());
      expect(tree).toContain('https://example.com/new.jpg');
      expect(tree).not.toContain('https://example.com/old.jpg');
    } finally {
      jest.useRealTimers();
    }
  });
});
