/// <reference types="jest" />
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import SignInScreen from '@/app/(auth)/sign-in';

const mockSignIn = jest.fn();

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/hooks/use-theme', () => {
  const { Palettes } = jest.requireActual('@/constants/palettes');
  return { useTheme: () => Palettes.classic_rose.light };
});
jest.mock('@/contexts/palette-context', () => ({ usePalette: () => ({ isDark: false }) }));
jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: (...args: unknown[]) => mockSignIn(...args) } },
}));

describe('SignInScreen', () => {
  beforeEach(() => mockSignIn.mockReset());

  it('signs in once when the keyboard submits twice', async () => {
    mockSignIn.mockReturnValue(new Promise(() => {}));
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'person@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
    const { onSubmitEditing } = screen.getByLabelText('Password').props;
    // both taps land before react redraws, and the sign-in stays pending
    await act(async () => {
      onSubmitEditing();
      onSubmitEditing();
    });
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(mockSignIn).toHaveBeenCalledWith({ email: 'person@example.com', password: 'test-password' });
  });

  it('shows server errors', async () => {
    mockSignIn.mockResolvedValueOnce({ error: { message: 'Invalid login credentials' } });
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByText('Sign in'));
    expect(screen.getByText('Invalid login credentials')).toBeTruthy();
  });

  it('can be tried again after a crash in the request', async () => {
    mockSignIn.mockRejectedValue(new Error('storage failed'));
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByText('Sign in'));
    expect(screen.getByText('Could not sign in. Please try again.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sign in'));
    expect(mockSignIn).toHaveBeenCalledTimes(2);
  });
});
