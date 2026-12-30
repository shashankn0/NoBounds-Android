/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import MemoryFormScreen from '@/app/memory-form';
import { uploadPrivate } from '@/lib/storage';

const mockInsert = jest.fn();
const mockPhotoInsert = jest.fn();
let mockSavedPhotos: { id: string }[] = [];
const mockResolveCoupleId = jest.fn();
let mockCouple: { id: string } | null = null;

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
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
  useSession: () => ({
    session: { user: { id: 'me' } },
    couple: mockCouple,
    resolveCoupleId: mockResolveCoupleId,
  }),
}));
jest.mock('@/lib/storage', () => ({
  uploadPrivate: jest.fn(),
}));
jest.mock('@/lib/supabase', () => ({
  errorMessage: (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : fallback,
  supabase: {
    from: (table: string) => ({
      select: () => ({ eq: async () => ({ data: mockSavedPhotos, error: null }) }),
      insert: (payload: unknown) => {
        if (table === 'timeline_memory_photos') return Promise.resolve(mockPhotoInsert(payload) ?? { error: null });
        mockInsert(payload);
        return {
          select: () => ({
            single: async () => ({ data: { id: 'mem1' }, error: null }),
          }),
        };
      },
    }),
  },
}));

describe('MemoryFormScreen resolveCoupleId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSavedPhotos = [];
    mockCouple = null;
  });

  it('inserts memory with couple_id returned by resolveCoupleId', async () => {
    mockCouple = { id: 'c1' };
    mockResolveCoupleId.mockResolvedValueOnce('c1');

    await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() =>
      expect(mockInsert).toHaveBeenCalledWith({
        couple_id: 'c1',
        owner_user_id: 'me',
        title: 'Trip',
        body: null,
      })
    );
  });

  it('does not share a memory the form showed as private', async () => {
    mockResolveCoupleId.mockResolvedValueOnce('c1');

    await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('You are paired now, so this will be shared. Check it, then save again.')).toBeTruthy());
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('asks once when pairing appears while a private draft is open', async () => {
    mockResolveCoupleId.mockResolvedValue('c1');

    const view = await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    mockCouple = { id: 'c1' };
    await view.rerender(<MemoryFormScreen />);
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('You are paired now, so this will be shared. Check it, then save again.')).toBeTruthy());
    expect(mockInsert).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(mockInsert).toHaveBeenCalledTimes(1));
  });

  it('retries only the photos that failed, without saving a second memory', async () => {
    mockResolveCoupleId.mockResolvedValue(null);
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file://a.jpg' }, { uri: 'file://b.jpg' }],
    } as never);
    jest.mocked(uploadPrivate).mockResolvedValueOnce(undefined as never).mockRejectedValueOnce({ message: 'upload failed' });

    await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    await fireEvent.press(screen.getByText('Choose photos'));
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByText('Memory saved, but a photo failed: upload failed')).toBeTruthy());
    expect(screen.getByPlaceholderText('Give this memory a title').props.editable).toBe(false);

    // picking again would give the same photos new names and add them twice
    await fireEvent.press(screen.getByText('Choose photos'));
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText('Save'));
    expect(mockInsert).toHaveBeenCalledTimes(1);
    expect(jest.mocked(uploadPrivate).mock.calls.map((call) => call[2])).toEqual(['file://a.jpg', 'file://b.jpg', 'file://b.jpg']);
  });

  it.each([
    ['skips a photo row that was saved but lost its answer', [{ id: 'row1' }], 1],
    ['adds a photo row that was refused, without a second upload', [], 2],
  ])('%s', async (_name, savedPhotos, expectedInserts) => {
    mockResolveCoupleId.mockResolvedValue(null);
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file://a.jpg' }] } as never);
    mockPhotoInsert.mockReturnValueOnce({ error: { message: 'no answer' } });

    await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    await fireEvent.press(screen.getByText('Choose photos'));
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByText('Memory saved, but a photo failed: no answer')).toBeTruthy());

    mockSavedPhotos = savedPhotos;
    await fireEvent.press(screen.getByText('Save'));
    expect(uploadPrivate).toHaveBeenCalledTimes(1);
    expect(mockPhotoInsert).toHaveBeenCalledTimes(expectedInserts);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('shows errorMessage and saves nothing when resolveCoupleId fails', async () => {
    mockResolveCoupleId.mockRejectedValueOnce({ message: 'network down' });

    await render(<MemoryFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Give this memory a title'), 'Trip');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('network down')).toBeTruthy());
    expect(mockInsert).not.toHaveBeenCalled();
    expect(screen.getByText('Save')).toBeTruthy();
  });
});
