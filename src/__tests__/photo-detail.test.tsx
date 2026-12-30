/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import PhotoDetailScreen from '@/app/photo-detail';

let mockExistingReactions: { id: string; photo_id: string; user_id: string; emoji: string; created_at: string }[] = [];
let mockReactionsLoadError: { message: string } | null = null;
let mockFavoriteLoadError: { message: string } | null = null;
let mockDeleteError: { message: string } | null = null;
let mockUpsertError: { message: string } | null = null;
let mockFavoriteRow: { id: string } | null = null;
const mockSetTimelineFavorite = jest.fn(async (..._args: unknown[]) => {});

const mockSessionValue = {
  session: { user: { id: 'me' } },
};

const mockUseEffect = useEffect;

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    mockUseEffect(cb, [cb]);
  },
  useLocalSearchParams: () => ({ photoId: 'p1' }),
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
jest.mock('@expo/vector-icons', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Ionicons: ({ name }: { name: string }) => <Text>{name}</Text>,
  };
});
jest.mock('@/lib/storage', () => ({
  getSignedUrl: jest.fn(async () => 'https://example.com/photo.jpg'),
}));
jest.mock('@/lib/timeline', () => ({
  setTimelineFavorite: (...args: unknown[]) => mockSetTimelineFavorite(...args),
}));
jest.mock('@/lib/supabase', () => ({
  errorMessage: (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : fallback,
  supabase: {
      from: (table: string) => {
        if (table === 'presence_photos') {
          const chain = {
            select: () => chain,
            eq: () => chain,
            maybeSingle: async () => ({
              data: {
                id: 'p1',
                user_id: 'partner',
                couple_id: 'c1',
                storage_path: 'p1.jpg',
                caption: null,
                mood_tag: null,
                created_at: '2026-12-20T12:00:00Z',
              },
              error: null,
            }),
          };
          return chain;
        }
        if (table === 'presence_reactions') {
          const chain = {
            select: () => chain,
            eq: () => Promise.resolve({ data: mockExistingReactions, error: mockReactionsLoadError }),
            delete: () => ({
              eq: () => ({
                eq: async () => ({ error: mockDeleteError }),
              }),
            }),
            upsert: async () => ({ error: mockUpsertError }),
          };
          return chain;
        }
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: mockFavoriteRow, error: mockFavoriteLoadError }),
      };
      return chain;
    },
  },
}));

describe('PhotoDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExistingReactions = [];
    mockReactionsLoadError = null;
    mockFavoriteLoadError = null;
    mockFavoriteRow = null;
    mockDeleteError = null;
    mockUpsertError = null;
    mockSetTimelineFavorite.mockResolvedValue(undefined);
  });

  it('shows an error when reaction upsert fails', async () => {
    mockUpsertError = { message: 'offline' };

    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('❤️')).toBeTruthy());

    await fireEvent.press(screen.getByText('❤️'));

    await waitFor(() => expect(screen.getByText('offline')).toBeTruthy());
  });

  it('shows an error when reaction delete fails', async () => {
    mockExistingReactions = [{ id: 'r1', photo_id: 'p1', user_id: 'me', emoji: '❤️', created_at: '2026-12-20T12:00:00Z' }];
    mockDeleteError = { message: 'offline' };

    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('❤️')).toBeTruthy());

    await fireEvent.press(screen.getByText('❤️'));

    await waitFor(() => expect(screen.getByText('offline')).toBeTruthy());
  });

  it('still shows the photo and an error when the reactions query fails', async () => {
    mockReactionsLoadError = { message: 'reactions failed' };
    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('reactions failed')).toBeTruthy());
    expect(screen.getByText('❤️')).toBeTruthy();
  });

  it('still shows the favorite when only the reactions query fails', async () => {
    mockReactionsLoadError = { message: 'reactions failed' };
    mockFavoriteRow = { id: 'f1' };
    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('star')).toBeTruthy());
  });

  it('shows an error when favorites query fails on load', async () => {
    mockFavoriteLoadError = { message: 'favorite load failed' };
    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('favorite load failed')).toBeTruthy());
  });

  it('reverts favorite star and sets error when saving favorite fails', async () => {
    mockSetTimelineFavorite.mockRejectedValueOnce('unknown');

    await render(<PhotoDetailScreen />);
    await waitFor(() => expect(screen.getByText('❤️')).toBeTruthy());

    await fireEvent.press(screen.getByText('star-outline'));

    await waitFor(() => expect(screen.getByText('Could not update favorite')).toBeTruthy());
    expect(screen.getByText('star-outline')).toBeTruthy();
  });
});
