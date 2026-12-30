/// <reference types="jest" />
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { router } from 'expo-router';

import PairingScreen from '@/app/pairing';

let mockRefreshCouple = jest.fn(async () => {});
const mockInvoke = jest.fn();
let mockCouple: { id: string } | null = null;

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
jest.mock('@/contexts/session-context', () => ({
  useSession: () => ({ couple: mockCouple, refreshCouple: mockRefreshCouple }),
}));
jest.mock('@/lib/supabase', () => ({
  functionErrorMessage: async (_err: unknown, fallback: string) => fallback,
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
  },
}));

describe('PairingScreen polling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCouple = null;
    mockRefreshCouple = jest.fn(async () => {});
    mockInvoke.mockResolvedValue({ data: { code: 'PAIR42' }, error: null });
  });

  it('skips polling while previous refreshCouple is running, then resumes', async () => {
    jest.useFakeTimers();
    try {
      let resolveFirst!: () => void;
      const firstRefresh = jest.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveFirst = resolve;
          })
      );
      mockRefreshCouple = firstRefresh;

      await render(<PairingScreen />);
      await fireEvent.press(screen.getByText('Create invite'));
      await fireEvent.press(screen.getByText('Create invite'));
      expect(screen.getByText('PAIR42')).toBeTruthy();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(8_000);
      });
      expect(firstRefresh).toHaveBeenCalledTimes(1);

      // next 8s tick must be skipped while first poll is still pending
      await act(async () => {
        await jest.advanceTimersByTimeAsync(8_000);
      });
      expect(firstRefresh).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveFirst();
      });

      await act(async () => {
        await jest.advanceTimersByTimeAsync(8_000);
      });
      expect(firstRefresh).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('PairingScreen accepting a code', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCouple = null;
    mockRefreshCouple = jest.fn(async () => {});
    mockInvoke.mockResolvedValue({ data: {}, error: null });
  });

  async function enterCode() {
    const view = await render(<PairingScreen />);
    await fireEvent.press(screen.getByText('Enter invite code'));
    await fireEvent.changeText(screen.getByPlaceholderText('Code'), ' PAIR42 ');
    return view;
  }

  it('sends the trimmed code and closes only once when the couple loads', async () => {
    const view = await enterCode();
    mockRefreshCouple = jest.fn(async () => {
      mockCouple = { id: 'c1' };
    });
    await view.rerender(<PairingScreen />);
    await fireEvent.press(screen.getByText('Accept invite'));
    await view.rerender(<PairingScreen />);

    expect(mockInvoke).toHaveBeenCalledWith('accept-couple-invite', { body: { code: 'PAIR42' } });
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('still closes when the couple reload fails after a successful join', async () => {
    await enterCode();
    await fireEvent.press(screen.getByText('Accept invite'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('stays open and shows the error for a wrong code', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { message: 'bad' } });
    await enterCode();
    await fireEvent.press(screen.getByText('Accept invite'));
    expect(screen.getByText('Could not pair up')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });
});
