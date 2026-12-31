/// <reference types="jest" />
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import SignUpScreen from '@/app/(auth)/sign-up';

const mockSignUp = jest.fn();

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/hooks/use-theme', () => {
  const { Palettes } = jest.requireActual('@/constants/palettes');
  const first = Object.keys(Palettes)[0];
  return { useTheme: () => Palettes[first].light };
});
jest.mock('@/contexts/palette-context', () => ({ usePalette: () => ({ isDark: false }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signUp: (...args: unknown[]) => mockSignUp(...args) } },
}));

const CONFIRM_TEXT = 'If this email is new, we sent a link to confirm it. If you already have an account, sign in.';

async function submit() {
  await render(<SignUpScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText('Email'), 'new@example.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Password'), 'test-password');
  await fireEvent.press(screen.getByText('Sign up'));
}

describe('SignUpScreen', () => {
  beforeEach(() => mockSignUp.mockReset());

  it('signs up once when the keyboard submits twice', async () => {
    mockSignUp.mockReturnValue(new Promise(() => {}));
    await render(<SignUpScreen />);
    const { onSubmitEditing } = screen.getByLabelText('Password').props;
    await act(async () => {
      onSubmitEditing();
      onSubmitEditing();
    });
    expect(mockSignUp).toHaveBeenCalledTimes(1);
  });

  it('tells the user to confirm their email when no session comes back', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { session: null }, error: null });
    await submit();
    expect(screen.getByText(CONFIRM_TEXT)).toBeTruthy();
  });

  it('says nothing extra when the new account is signed in right away', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { session: { user: { id: 'me' } } }, error: null });
    await submit();
    expect(screen.queryByText(CONFIRM_TEXT)).toBeNull();
  });

  it('shows the server error', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { session: null }, error: { message: 'Password is too short' } });
    await submit();
    expect(screen.getByText('Password is too short')).toBeTruthy();
    expect(screen.queryByText(CONFIRM_TEXT)).toBeNull();
  });

  it('can be tried again after a crash in the request', async () => {
    mockSignUp.mockRejectedValue(new Error('storage failed'));
    await render(<SignUpScreen />);
    await fireEvent.press(screen.getByText('Sign up'));
    expect(screen.getByText('Could not sign up. Please try again.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sign up'));
    expect(mockSignUp).toHaveBeenCalledTimes(2);
  });
});
