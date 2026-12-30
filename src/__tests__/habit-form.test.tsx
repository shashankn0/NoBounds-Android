/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import HabitFormScreen from '@/app/habit-form';

const mockCreateHabit = jest.fn();
const mockUpdateHabit = jest.fn();
const mockCreateImportantDate = jest.fn();
const mockResolveCoupleId = jest.fn();

let mockParams: Record<string, string | undefined> = {};
let mockSessionValue: { couple: { id: string } | null; resolveCoupleId: typeof mockResolveCoupleId } = {
  couple: null,
  resolveCoupleId: mockResolveCoupleId,
};

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => mockParams,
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
jest.mock('@/lib/supabase', () => ({
  supabase: {},
  errorMessage: (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' ? err.message : fallback,
}));
jest.mock('@/lib/habits', () => {
  const actual = jest.requireActual('@/lib/habits');
  return {
    ...actual,
    createHabit: (...args: unknown[]) => mockCreateHabit(...args),
    updateHabit: (...args: unknown[]) => mockUpdateHabit(...args),
  };
});
jest.mock('@/lib/important-dates', () => ({
  createImportantDate: (...args: unknown[]) => mockCreateImportantDate(...args),
}));

describe('HabitFormScreen resolveCoupleId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockSessionValue = { couple: null, resolveCoupleId: mockResolveCoupleId };
    mockCreateHabit.mockResolvedValue(undefined);
    mockUpdateHabit.mockResolvedValue(undefined);
    mockCreateImportantDate.mockResolvedValue(undefined);
  });

  it('asks to save again when the form looked solo but the user is paired', async () => {
    mockResolveCoupleId.mockResolvedValueOnce('c-resolved');

    await render(<HabitFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Stretch');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('You are paired now, so this will be shared. Check it, then save again.')).toBeTruthy());
    expect(mockCreateHabit).not.toHaveBeenCalled();
  });

  it('uses resolveCoupleId when creating an important date', async () => {
    mockSessionValue = { couple: { id: 'c1' }, resolveCoupleId: mockResolveCoupleId };
    mockResolveCoupleId.mockResolvedValueOnce('c1');

    await render(<HabitFormScreen />);
    await fireEvent.press(screen.getByText('Important date'));
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Anniversary');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() =>
      expect(mockCreateImportantDate).toHaveBeenCalledWith('Anniversary', expect.any(String), 'c1', undefined, false)
    );
  });

  it('does not call resolveCoupleId when editing a habit', async () => {
    mockParams = { habitId: 'h1', initialTitle: 'Old', initialScope: 'mine', initialPolicy: 'either' };

    await render(<HabitFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Updated');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(mockUpdateHabit).toHaveBeenCalledWith('h1', 'Updated', 'mine', 'either'));
    expect(mockResolveCoupleId).not.toHaveBeenCalled();
  });

  it('asks once when pairing appears while a solo draft is open', async () => {
    mockResolveCoupleId.mockResolvedValue('c1');

    const view = await render(<HabitFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Stretch');
    mockSessionValue = { couple: { id: 'c1' }, resolveCoupleId: mockResolveCoupleId };
    await view.rerender(<HabitFormScreen />);
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('You are paired now, so this will be shared. Check it, then save again.')).toBeTruthy());
    expect(mockCreateHabit).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(mockCreateHabit).toHaveBeenCalledWith('Stretch', 'c1', 'mine', 'either'));
  });

  it('keeps a shared scope when editing while the pairing is unknown', async () => {
    mockParams = { habitId: 'h1', initialTitle: 'Old', initialScope: 'ours', initialPolicy: 'both' };

    await render(<HabitFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Updated');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(mockUpdateHabit).toHaveBeenCalledWith('h1', 'Updated', 'ours', 'both'));
  });

  it('shows errorMessage and re-enables save without saving when resolveCoupleId fails', async () => {
    mockResolveCoupleId.mockRejectedValueOnce({ message: 'pairing offline' });

    await render(<HabitFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Title'), 'Stretch');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(screen.getByText('pairing offline')).toBeTruthy());
    expect(mockCreateHabit).not.toHaveBeenCalled();
    expect(screen.getByText('Save')).toBeTruthy();
  });
});
