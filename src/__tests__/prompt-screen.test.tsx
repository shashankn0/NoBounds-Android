/// <reference types="jest" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import ChatScreen from '@/app/(tabs)/prompt';
import type { ChatMessage } from '@/lib/prompts';

const mockFetchChatPage = jest.fn();
const mockFetchWeeklyPrompt = jest.fn();
const mockSendMessage = jest.fn();

let mockSessionValue = {
  session: { user: { id: 'u1' } },
  couple: { id: 'c1', partnerId: 'p1', partnerName: 'Alex', partnerAvatarUrl: null },
};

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
jest.mock('@/components/screen-header', () => ({
  ScreenHeader: () => null,
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/prompts', () => {
  const actual = jest.requireActual('@/lib/prompts');
  return {
    ...actual,
    fetchChatPage: (...args: unknown[]) => mockFetchChatPage(...args),
    fetchWeeklyPrompt: (...args: unknown[]) => mockFetchWeeklyPrompt(...args),
    sendMessage: (...args: unknown[]) => mockSendMessage(...args),
  };
});

function makeMessage(id: string, coupleId: string, body: string): ChatMessage {
  return {
    id,
    couple_id: coupleId,
    user_id: 'u1',
    body,
    kind: 'text',
    photo_id: null,
    created_at: '2026-12-20T12:00:00Z',
    photoUrl: null,
  };
}

describe('ChatScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSessionValue = {
      session: { user: { id: 'u1' } },
      couple: { id: 'c1', partnerId: 'p1', partnerName: 'Alex', partnerAvatarUrl: null },
    };
    mockFetchWeeklyPrompt.mockResolvedValue(null);
  });

  it('clears messages and draft when couple changes', async () => {
    mockFetchChatPage.mockResolvedValueOnce([makeMessage('m1', 'c1', 'Old couple message')]);

    const view = await render(<ChatScreen />);
    await waitFor(() => expect(screen.getByText('Old couple message')).toBeTruthy());

    const input = screen.getByPlaceholderText('Message');
    await fireEvent.changeText(input, 'unsent draft');
    expect(screen.getByDisplayValue('unsent draft')).toBeTruthy();

    mockSessionValue = {
      session: { user: { id: 'u1' } },
      couple: { id: 'c2', partnerId: 'p2', partnerName: 'Sam', partnerAvatarUrl: null },
    };
    mockFetchChatPage.mockResolvedValueOnce([makeMessage('m2', 'c2', 'New couple message')]);

    await view.rerender(<ChatScreen />);

    await waitFor(() => expect(screen.getByText('New couple message')).toBeTruthy());
    expect(screen.queryByText('Old couple message')).toBeNull();
    expect(screen.queryByDisplayValue('unsent draft')).toBeNull();
  });

  it('offers retry for a failed load but not for a failed message', async () => {
    mockFetchChatPage.mockRejectedValueOnce(new Error('load failed')).mockResolvedValue([]);
    mockSendMessage.mockRejectedValueOnce(new Error('send failed'));
    await render(<ChatScreen />);
    await fireEvent.press(await screen.findByText('Retry'));
    await waitFor(() => expect(screen.queryByText('load failed')).toBeNull());

    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'hello');
    await fireEvent.press(screen.getByLabelText('Send message'));
    expect(await screen.findByText('send failed')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(screen.getByPlaceholderText('Message').props.value).toBe('hello');

    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'hello again');
    expect(screen.queryByText('send failed')).toBeNull();
  });
});
