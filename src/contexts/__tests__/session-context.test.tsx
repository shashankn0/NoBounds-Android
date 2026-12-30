/// <reference types="jest" />
import type { Session } from '@supabase/supabase-js';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Alert, Pressable, Text, View } from 'react-native';

import { SessionProvider, useSession } from '@/contexts/session-context';
import { registerForPush } from '@/lib/push';

const mockStorage: Record<string, string> = {};
let mockPaired = true;
let mockLookupFails = false;
let mockProfileFails = false;
let mockSettingsFails = false;
let mockPartnerMemberFails = false;
let mockPartnerProfileFails = false;
let mockInitialUserId: string | null = 'me';
let mockAuthListener: ((event: string, session: Session | null) => void) | null = null;
let mockRpcGate: Promise<void> | null = null;
let mockRpcReject: Error | null = null;
let mockProfileGate: Promise<void> | null = null;
let mockOnProfileQueryStart: (() => void) | null = null;
let mockMemberGate: Promise<void> | null = null;
let mockProfileNameOverride: string | null = null;
let mockGetSessionGate: Promise<void> | null = null;
let mockGetSessionReject: Error | null = null;
let mockEmitInitialSession = false;
const mockSignOut = jest.fn();

let mockQueryCount = 0;

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStorage[key] ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    mockStorage[key] = value;
  }),
}));
jest.mock('@/lib/push', () => ({ registerForPush: jest.fn(), unregisterPush: jest.fn() }));
jest.mock('@/lib/storage', () => ({ getSignedUrl: jest.fn(async (_bucket: string, path: string) => `signed:${path}`) }));
jest.mock('@/lib/supabase', () => {
  // track neq filter to distinguish partner queries from self queries
  function query(table: string) {
    let userId = '';
    let notMe = false;
    const row = () => {
      if (table === 'profiles') return { id: userId, display_name: mockProfileNameOverride ?? userId, avatar_url: `${userId}.jpg`, time_zone: null, created_at: '' };
      if (table === 'user_app_settings') return { palette_id: `palette-${userId}`, appearance_mode: 'dark' };
      if (table === 'couple_members' && mockPaired) return notMe ? { user_id: 'partner' } : { couple_id: `c-${userId}` };
      return null;
    };
    const result = async () => {
      if (table === 'profiles' && userId !== 'partner' && mockProfileGate) {
        mockOnProfileQueryStart?.();
        await mockProfileGate;
      }
      if (table === 'couple_members' && !notMe && mockMemberGate) await mockMemberGate;
      mockQueryCount += 1;
      if (table === 'profiles' && userId !== 'partner' && mockProfileFails) return { data: null, error: { message: 'offline' } };
      if (table === 'profiles' && userId === 'partner' && mockPartnerProfileFails) return { data: null, error: { message: 'offline' } };
      if (table === 'user_app_settings' && mockSettingsFails) return { data: null, error: { message: 'offline' } };
      if (table === 'couple_members' && !notMe && mockLookupFails) return { data: null, error: { message: 'offline' } };
      if (table === 'couple_members' && notMe && mockPartnerMemberFails) return { data: null, error: { message: 'offline' } };
      return { data: row() };
    };
    const chain = {
      select: () => chain,
      eq: (_column: string, value: string) => {
        userId = value;
        return chain;
      },
      neq: () => {
        notMe = true;
        return chain;
      },
      maybeSingle: result,
      single: result,
    };
    return chain;
  }
  return {
    supabase: {
      // simulate network delay slower than AsyncStorage
      rpc: async () => {
        if (mockRpcGate) await mockRpcGate;
        else await new Promise((resolve) => setTimeout(resolve, 50));
        if (mockRpcReject) throw mockRpcReject;
        return { data: null, error: null };
      },
      from: query,
      auth: {
        signOut: () => mockSignOut(),
        getSession: async () => {
          if (mockGetSessionGate) await mockGetSessionGate;
          if (mockGetSessionReject) throw mockGetSessionReject;
          return {
            data: { session: mockInitialUserId ? ({ user: { id: mockInitialUserId } } as Session) : null },
          };
        },
        onAuthStateChange: (cb: (event: string, session: Session | null) => void) => {
          mockAuthListener = cb;
          if (mockEmitInitialSession && mockInitialUserId) {
            cb('INITIAL_SESSION', { user: { id: mockInitialUserId } } as Session);
          }
          return { data: { subscription: { unsubscribe: jest.fn() } } };
        },
      },
    },
  };
});

function Probe() {
  const s = useSession();
  return <Text testID="probe">{s.isLoading ? 'loading' : `${s.avatarSource} ${s.featuredAvatarUrl}`}</Text>;
}

async function launch() {
  return render(
    <SessionProvider>
      <Probe />
    </SessionProvider>
  );
}

function resetMockFlags() {
  mockStorage.profile_avatar_source = 'partner';
  mockPaired = true;
  mockLookupFails = false;
  mockProfileFails = false;
  mockSettingsFails = false;
  mockPartnerMemberFails = false;
  mockPartnerProfileFails = false;
  mockInitialUserId = 'me';
  mockAuthListener = null;
  mockRpcGate = null;
  mockRpcReject = null;
  mockProfileGate = null;
  mockOnProfileQueryStart = null;
  mockMemberGate = null;
  mockProfileNameOverride = null;
  mockGetSessionGate = null;
  mockGetSessionReject = null;
  mockEmitInitialSession = false;
  mockQueryCount = 0;
}

describe('avatar choice', () => {
  beforeEach(() => {
    resetMockFlags();
  });

  it('keeps a saved partner photo after a restart while paired', async () => {
    mockPaired = true;
    const view = await launch();
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('partner signed:partner.jpg'));
    expect(mockStorage.profile_avatar_source).toBe('partner');
  });

  it('goes back to your own photo when not paired', async () => {
    mockPaired = false;
    const view = await launch();
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('mine signed:me.jpg'));
    expect(mockStorage.profile_avatar_source).toBe('mine');
  });

  it('keeps the saved choice when the pairing lookup fails', async () => {
    mockLookupFails = true;
    const view = await launch();
    await waitFor(() => expect(view.getByTestId('probe')).toHaveTextContent('mine signed:me.jpg'));
    expect(mockStorage.profile_avatar_source).toBe('partner');
  });
});

type Snapshot = { isLoading: boolean; coupleId: string | null };

function StateProbe({ snapshots, onResolved }: { snapshots?: Snapshot[]; onResolved?: (value: string | null | Error) => void }) {
  const s = useSession();
  snapshots?.push({ isLoading: s.isLoading, coupleId: s.couple?.id ?? null });
  return (
    <View>
      <Text testID="state">
        {JSON.stringify({
          isLoading: s.isLoading,
          userId: s.session?.user.id ?? null,
          profileId: s.profile?.id ?? null,
          profileName: s.profile?.display_name ?? null,
          coupleId: s.couple?.id ?? null,
          partnerName: s.couple?.partnerName ?? null,
          paletteId: s.appSettings?.palette_id ?? null,
          avatarSource: s.avatarSource,
        })}
      </Text>
      <Pressable testID="refresh-couple" onPress={() => { void s.refreshCouple(); }} />
      <Pressable testID="refresh-profile" onPress={() => { void s.refreshProfile(); }} />
      <Pressable
        testID="resolve-couple"
        onPress={async () => {
          try {
            const id = await s.resolveCoupleId();
            onResolved?.(id);
          } catch (err) {
            onResolved?.(err as Error);
          }
        }}
      />
    </View>
  );
}

async function launchState(snapshots?: Snapshot[], onResolved?: (value: string | null | Error) => void) {
  return render(
    <SessionProvider>
      <StateProbe snapshots={snapshots} onResolved={onResolved} />
    </SessionProvider>
  );
}

function readState(view: Awaited<ReturnType<typeof render>>) {
  return JSON.parse(view.getByTestId('state').props.children as string) as {
    isLoading: boolean;
    userId: string | null;
    profileId: string | null;
    profileName: string | null;
    coupleId: string | null;
    partnerName: string | null;
    paletteId: string | null;
    avatarSource: string;
  };
}

describe('session lifecycle and error handling', () => {
  beforeEach(() => {
    resetMockFlags();
  });

  it('does not restore profile or couple when signed out mid-load', async () => {
    let releaseRpc!: () => void;
    mockRpcGate = new Promise<void>((resolve) => {
      releaseRpc = resolve;
    });

    const view = await launchState();
    await waitFor(() => expect(mockAuthListener).not.toBeNull());
    await act(async () => {});

    await act(async () => {
      mockAuthListener?.('SIGNED_OUT', null);
    });
    await act(async () => {
      releaseRpc();
    });

    await waitFor(() => expect(readState(view).isLoading).toBe(false));
    const state = readState(view);
    expect(state.userId).toBeNull();
    expect(state.profileId).toBeNull();
    expect(state.coupleId).toBeNull();
    expect(state.paletteId).toBeNull();
    expect(mockStorage.profile_avatar_source).toBe('mine');
  });

  it('clears user A data on direct switch to user B even when B lookups fail', async () => {
    mockInitialUserId = 'userA';
    const view = await launchState();
    await waitFor(() => {
      const s = readState(view);
      expect(s.isLoading).toBe(false);
      expect(s.profileId).toBe('userA');
      expect(s.coupleId).toBe('c-userA');
      expect(s.paletteId).toBe('palette-userA');
    });

    let releaseRpc!: () => void;
    mockRpcGate = new Promise<void>((resolve) => {
      releaseRpc = resolve;
    });
    mockProfileFails = true;
    mockLookupFails = true;
    mockSettingsFails = true;
    const beforeQueries = mockQueryCount;

    await act(async () => {
      mockAuthListener?.('SIGNED_IN', { user: { id: 'userB' } } as Session);
    });

    // user A data must already be cleared before B finishes loading
    const midSwitch = readState(view);
    expect(midSwitch.userId).toBe('userB');
    expect(midSwitch.profileId).toBeNull();
    expect(midSwitch.coupleId).toBeNull();
    expect(midSwitch.paletteId).toBeNull();

    await act(async () => {
      releaseRpc();
    });

    await waitFor(() => expect(mockQueryCount).toBeGreaterThanOrEqual(beforeQueries + 3));
    const state = readState(view);
    expect(state.userId).toBe('userB');
    expect(state.profileId).toBeNull();
    expect(state.coupleId).toBeNull();
    expect(state.paletteId).toBeNull();
  });

  it('keeps profile, couple and settings on a failed background refresh', async () => {
    const view = await launchState();
    await waitFor(() => {
      const s = readState(view);
      expect(s.isLoading).toBe(false);
      expect(s.coupleId).toBe('c-me');
      expect(s.partnerName).toBe('partner');
      expect(s.paletteId).toBe('palette-me');
    });

    mockProfileFails = true;
    mockLookupFails = true;
    mockSettingsFails = true;
    const beforeQueries = mockQueryCount;

    await act(async () => {
      mockAuthListener?.('TOKEN_REFRESHED', { user: { id: 'me' } } as Session);
    });

    await waitFor(() => expect(mockQueryCount).toBeGreaterThanOrEqual(beforeQueries + 3));
    let state = readState(view);
    expect(state.profileId).toBe('me');
    expect(state.coupleId).toBe('c-me');
    expect(state.partnerName).toBe('partner');
    expect(state.paletteId).toBe('palette-me');

    mockLookupFails = false;
    mockPartnerMemberFails = true;
    const beforePartnerMember = mockQueryCount;
    await fireEvent.press(view.getByTestId('refresh-couple'));
    await waitFor(() => expect(mockQueryCount).toBeGreaterThanOrEqual(beforePartnerMember + 4));
    expect(readState(view).coupleId).toBe('c-me');
    expect(readState(view).partnerName).toBe('partner');

    mockPartnerMemberFails = false;
    mockPartnerProfileFails = true;
    const beforePartnerProfile = mockQueryCount;
    await fireEvent.press(view.getByTestId('refresh-couple'));
    await waitFor(() => expect(mockQueryCount).toBeGreaterThanOrEqual(beforePartnerProfile + 5));
    expect(readState(view).coupleId).toBe('c-me');
    expect(readState(view).partnerName).toBe('partner');

    const beforeRefreshProfile = mockQueryCount;
    await fireEvent.press(view.getByTestId('refresh-profile'));
    await waitFor(() => expect(mockQueryCount).toBeGreaterThanOrEqual(beforeRefreshProfile + 1));
    state = readState(view);
    expect(state.profileId).toBe('me');
  });

  it('clears the couple on a real unpair', async () => {
    const view = await launchState();
    await waitFor(() => {
      const s = readState(view);
      expect(s.isLoading).toBe(false);
      expect(s.coupleId).toBe('c-me');
      expect(s.avatarSource).toBe('partner');
    });

    mockPaired = false;
    await fireEvent.press(view.getByTestId('refresh-couple'));

    await waitFor(() => {
      const s = readState(view);
      expect(s.coupleId).toBeNull();
      expect(s.avatarSource).toBe('mine');
    });
    expect(mockStorage.profile_avatar_source).toBe('mine');
  });

  it('never exposes isLoading=false with couple null across parallel launch loads for a paired user', async () => {
    mockEmitInitialSession = true;
    const snapshots: Snapshot[] = [];
    const view = await launchState(snapshots);

    await waitFor(() => {
      const s = readState(view);
      expect(s.isLoading).toBe(false);
      expect(s.coupleId).toBe('c-me');
    });

    expect(snapshots.some((snap) => !snap.isLoading && snap.coupleId === null)).toBe(false);
  });

  it('keeps isLoading true while a newer load is still running even if an older load ends first', async () => {
    let releaseFirstRpc!: () => void;
    mockRpcGate = new Promise<void>((resolve) => {
      releaseFirstRpc = resolve;
    });
    const snapshots: Snapshot[] = [];
    const view = await launchState(snapshots);
    await waitFor(() => expect(mockAuthListener).not.toBeNull());
    await act(async () => {});

    let releaseSecondRpc!: () => void;
    mockRpcGate = new Promise<void>((resolve) => {
      releaseSecondRpc = resolve;
    });
    await act(async () => {
      mockAuthListener?.('SIGNED_IN', { user: { id: 'me' } } as Session);
    });

    // first load fails/ends before second load finishes; isLoading must remain true
    mockLookupFails = true;
    await act(async () => {
      releaseFirstRpc();
    });
    expect(readState(view).isLoading).toBe(true);

    mockLookupFails = false;
    await act(async () => {
      releaseSecondRpc();
    });
    await waitFor(() => {
      const s = readState(view);
      expect(s.isLoading).toBe(false);
      expect(s.coupleId).toBe('c-me');
    });
    expect(snapshots.some((snap) => !snap.isLoading && snap.coupleId === null)).toBe(false);
  });

  it('refreshProfile does not cancel a running couple load and newer profile wins', async () => {
    mockRpcGate = Promise.resolve();
    const view = await launchState();
    await waitFor(() => expect(readState(view).isLoading).toBe(false));

    let releaseFullProfile!: () => void;
    mockProfileGate = new Promise<void>((resolve) => {
      releaseFullProfile = resolve;
    });
    const profileStarted = new Promise<void>((resolve) => {
      mockOnProfileQueryStart = resolve;
    });
    mockProfileNameOverride = 'old-name';
    await fireEvent.press(view.getByTestId('refresh-couple'));
    await profileStarted;

    // pause right before full load's profile query finishes, then run refreshProfile with newer name
    mockProfileGate = null;
    mockOnProfileQueryStart = null;
    mockProfileNameOverride = 'new-name';
    await fireEvent.press(view.getByTestId('refresh-profile'));
    await waitFor(() => expect(readState(view).profileName).toBe('new-name'));

    // now full load's profile query finishes with stale name, but couple load must still complete
    mockPaired = false;
    await act(async () => {
      releaseFullProfile();
    });
    await waitFor(() => expect(readState(view).coupleId).toBeNull());
    expect(readState(view).profileName).toBe('new-name');
  });

  it('ignores getSession result if an auth event arrived', async () => {
    mockRpcGate = Promise.resolve();
    let releaseGetSession!: () => void;
    mockGetSessionGate = new Promise<void>((resolve) => {
      releaseGetSession = resolve;
    });
    const view = await launchState();
    await waitFor(() => expect(mockAuthListener).not.toBeNull());

    await act(async () => {
      mockAuthListener?.('SIGNED_IN', { user: { id: 'userB' } } as Session);
    });
    await waitFor(() => expect(readState(view).coupleId).toBe('c-userB'));

    mockInitialUserId = 'userA';
    await act(async () => {
      releaseGetSession();
    });
    expect(readState(view).userId).toBe('userB');
    expect(readState(view).coupleId).toBe('c-userB');
  });

  it('sets isLoading false when getSession rejects and no auth event arrived', async () => {
    mockGetSessionReject = new Error('storage failed');
    const view = await launchState();
    await waitFor(() => expect(readState(view).isLoading).toBe(false));
    expect(readState(view).userId).toBeNull();
  });

  it('retries failed membership load after 15s when no couple is known and stops on success', async () => {
    jest.useFakeTimers();
    try {
      mockLookupFails = true;
      mockRpcGate = Promise.resolve();
      const view = await launchState();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      expect(readState(view).isLoading).toBe(false);
      expect(readState(view).coupleId).toBeNull();
      const countAfterFirstFail = mockQueryCount;

      // not yet at 14.9s
      await act(async () => {
        await jest.advanceTimersByTimeAsync(14_900);
      });
      expect(mockQueryCount).toBe(countAfterFirstFail);

      // triggers at 15s, fails again, schedules another 15s retry
      await act(async () => {
        await jest.advanceTimersByTimeAsync(200);
      });
      expect(mockQueryCount).toBeGreaterThan(countAfterFirstFail);
      const countAfterSecondFail = mockQueryCount;

      // next retry succeeds
      mockLookupFails = false;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(15_000);
      });
      expect(readState(view).coupleId).toBe('c-me');
      const countAfterSuccess = mockQueryCount;

      // no further retries after success
      await act(async () => {
        await jest.advanceTimersByTimeAsync(30_000);
      });
      expect(mockQueryCount).toBe(countAfterSuccess);
      expect(countAfterSuccess).toBeGreaterThan(countAfterSecondFail);
    } finally {
      jest.useRealTimers();
    }
  });

  it('retries when the couple is known but the partner lookup failed', async () => {
    jest.useFakeTimers();
    try {
      mockPartnerMemberFails = true;
      mockRpcGate = Promise.resolve();
      const view = await launchState();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      const countAfterFail = mockQueryCount;

      mockPartnerMemberFails = false;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(15_000);
      });
      const countAfterRetry = mockQueryCount;
      expect(countAfterRetry).toBeGreaterThan(countAfterFail);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(30_000);
      });
      expect(mockQueryCount).toBe(countAfterRetry);
      await view.unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  describe('sign-out', () => {
    let signOut: () => Promise<void>;
    function SignOutProbe() {
      const s = useSession();
      return (
        <Pressable
          testID="sign-out"
          onPress={() => {
            signOut = s.signOut;
          }}>
          <Text testID="who">{s.isLoading ? 'loading' : (s.session?.user.id ?? 'nobody')}</Text>
        </Pressable>
      );
    }
    async function pressSignOut() {
      const view = await render(
        <SessionProvider>
          <SignOutProbe />
        </SessionProvider>
      );
      await waitFor(() => expect(view.getByTestId('who').props.children).toBe('me'));
      await fireEvent.press(view.getByTestId('sign-out'));
      await act(async () => {
        await signOut();
      });
      return view;
    }
    let alert: jest.SpyInstance;
    beforeEach(() => {
      alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    });
    afterEach(() => alert.mockRestore());

    it('says so when the session could not be ended', async () => {
      mockSignOut.mockResolvedValueOnce({ error: { message: 'offline' } });
      const view = await pressSignOut();
      expect(view.getByTestId('who').props.children).toBe('me');
      expect(alert).toHaveBeenCalledTimes(1);
      expect(registerForPush).toHaveBeenCalledWith('me');
    });

    it('stays quiet when the phone signed out even though the server call failed', async () => {
      mockSignOut.mockImplementationOnce(async () => {
        mockAuthListener?.('SIGNED_OUT', null);
        return { error: { message: 'offline' } };
      });
      const view = await pressSignOut();
      expect(view.getByTestId('who').props.children).toBe('nobody');
      expect(alert).not.toHaveBeenCalled();
    });
  });

  it('clears the membership retry timer on sign-out and unmount', async () => {
    jest.useFakeTimers();
    try {
      mockLookupFails = true;
      mockRpcGate = Promise.resolve();
      const view = await launchState();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      const countAfterFail = mockQueryCount;

      await act(async () => {
        mockAuthListener?.('SIGNED_OUT', null);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(20_000);
      });
      expect(mockQueryCount).toBe(countAfterFail);

      // sign back in, fail again, then unmount before 15s
      await act(async () => {
        mockAuthListener?.('SIGNED_IN', { user: { id: 'me' } } as Session);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(0);
      });
      const countBeforeUnmount = mockQueryCount;
      await view.unmount();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(20_000);
      });
      expect(mockQueryCount).toBe(countBeforeUnmount);
    } finally {
      jest.useRealTimers();
    }
  });

  it('resolveCoupleId returns known couple, queries when missing, refreshes without awaiting, and throws on error', async () => {
    mockRpcGate = Promise.resolve();
    mockLookupFails = true;
    const results: (string | null | Error)[] = [];
    const view = await launchState(undefined, (val) => results.push(val));

    await waitFor(() => expect(readState(view).isLoading).toBe(false));
    expect(readState(view).coupleId).toBeNull();

    // fails when lookup fails
    await fireEvent.press(view.getByTestId('resolve-couple'));
    await waitFor(() => expect(results).toHaveLength(1));
    expect(results[0]).toEqual({ message: 'offline' });

    // succeeds once paired, returns id immediately and refreshes couple in background
    mockLookupFails = false;
    mockPaired = true;
    await fireEvent.press(view.getByTestId('resolve-couple'));
    await waitFor(() => expect(results).toHaveLength(2));
    expect(results[1]).toBe('c-me');
    await waitFor(() => expect(readState(view).coupleId).toBe('c-me'));

    // returns cached couple id without extra query when couple is already set
    const beforeCached = mockQueryCount;
    await fireEvent.press(view.getByTestId('resolve-couple'));
    await waitFor(() => expect(results).toHaveLength(3));
    expect(results[2]).toBe('c-me');
    expect(mockQueryCount).toBe(beforeCached);
  });
});
