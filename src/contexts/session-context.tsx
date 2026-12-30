import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { loadAvatarSource, saveAvatarSource, type AvatarSource } from '@/lib/avatar-preference';
import { registerForPush, unregisterPush } from '@/lib/push';
import { getSignedUrl } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  time_zone: string | null;
  created_at: string;
};

// partnerAvatarUrl is a bare avatars-bucket storage path, not a signed url
type Couple = {
  id: string;
  partnerId: string | null;
  partnerName: string | null;
  partnerAvatarUrl: string | null;
};

type AppSettings = {
  palette_id: string;
  appearance_mode: 'system' | 'light' | 'dark';
};

type SessionContextValue = {
  isLoading: boolean;
  session: Session | null;
  profile: Profile | null;
  couple: Couple | null;
  appSettings: AppSettings | null;
  refreshCouple: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resolveCoupleId: () => Promise<string | null>;
  signOut: () => Promise<void>;
  avatarSource: AvatarSource;
  setAvatarSource: (source: AvatarSource) => Promise<void>;
  myAvatarUrl: string | null;
  partnerAvatarUrl: string | null;
  featuredAvatarUrl: string | null;
};

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

// return null until the signed url matches path so an old photo never flashes
function useAvatarUrl(path: string | null | undefined) {
  const [signed, setSigned] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    let isCurrent = true;
    getSignedUrl('avatars', path).then((url) => {
      if (isCurrent) setSigned({ path, url });
    });
    return () => {
      isCurrent = false;
    };
  }, [path]);

  return signed && signed.path === path ? signed.url : null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [savedAvatarSource, setAvatarSourceState] = useState<AvatarSource>('mine');
  const activeUserIdRef = useRef<string | null>(null);
  const coupleRef = useRef<Couple | null>(null);
  const loadCounterRef = useRef(0);
  const profileCounterRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const avatarSource = couple ? savedAvatarSource : 'mine';
  const myAvatarUrl = useAvatarUrl(profile?.avatar_url);
  const partnerAvatarUrl = useAvatarUrl(couple?.partnerAvatarUrl);

  function clearRetryTimer() {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }

  function updateCouple(next: Couple | null) {
    coupleRef.current = next;
    setCouple(next);
  }

  function scheduleMembershipRetry(targetUserId: string) {
    // a couple without a partner name is only half loaded
    if (coupleRef.current?.partnerName) return;
    clearRetryTimer();
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (mountedRef.current && activeUserIdRef.current === targetUserId) {
        void loadUserData(targetUserId);
      }
    }, 15_000);
  }

  async function loadUserData(targetUserId: string) {
    clearRetryTimer();
    const loadId = ++loadCounterRef.current;
    const isCurrent = () =>
      mountedRef.current && loadCounterRef.current === loadId && activeUserIdRef.current === targetUserId;

    try {
      // ensure_own_profile() returns void as a signup repair net; fetch the row separately
      await supabase.rpc('ensure_own_profile');
      if (!isCurrent()) return;

      const profileReqId = ++profileCounterRef.current;
      const { data: profileRow, error: profileError } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, time_zone, created_at')
        .eq('id', targetUserId)
        .maybeSingle();
      if (!isCurrent()) return;
      if (!profileError && profileCounterRef.current === profileReqId) {
        setProfile((profileRow as Profile) ?? null);
      }

      const [{ data: memberRow, error: memberError }, { data: settingsRow, error: settingsError }] = await Promise.all([
        supabase.from('couple_members').select('couple_id').eq('user_id', targetUserId).maybeSingle(),
        supabase
          .from('user_app_settings')
          .select('palette_id, appearance_mode')
          .eq('user_id', targetUserId)
          .maybeSingle(),
      ]);
      if (!isCurrent()) return;
      if (!settingsError) {
        setAppSettings((settingsRow as AppSettings | null) ?? null);
      }

      if (memberError) {
        scheduleMembershipRetry(targetUserId);
        return;
      }
      if (!memberRow) {
        updateCouple(null);
        setAvatarSourceState('mine');
        saveAvatarSource('mine');
        return;
      }

      const { data: partnerMemberRow, error: partnerMemberError } = await supabase
        .from('couple_members')
        .select('user_id')
        .eq('couple_id', memberRow.couple_id)
        .neq('user_id', targetUserId)
        .maybeSingle();
      if (!isCurrent()) return;
      if (partnerMemberError) {
        if (coupleRef.current?.id !== memberRow.couple_id) {
          updateCouple({ id: memberRow.couple_id, partnerId: null, partnerName: null, partnerAvatarUrl: null });
        }
        scheduleMembershipRetry(targetUserId);
        return;
      }

      let partnerName: string | null = null;
      let partnerAvatarUrl: string | null = null;
      if (partnerMemberRow) {
        const { data: partnerProfileRow, error: partnerProfileError } = await supabase
          .from('profiles')
          .select('display_name, avatar_url')
          .eq('id', partnerMemberRow.user_id)
          .maybeSingle();
        if (!isCurrent()) return;
        if (partnerProfileError) {
          if (coupleRef.current?.id !== memberRow.couple_id) {
            updateCouple({
              id: memberRow.couple_id,
              partnerId: partnerMemberRow.user_id,
              partnerName: null,
              partnerAvatarUrl: null,
            });
          }
          scheduleMembershipRetry(targetUserId);
          return;
        }
        const partnerProfile = partnerProfileRow as { display_name: string | null; avatar_url: string | null } | null;
        partnerName = partnerProfile?.display_name ?? null;
        partnerAvatarUrl = partnerProfile?.avatar_url ?? null;
      }
      updateCouple({ id: memberRow.couple_id, partnerId: partnerMemberRow?.user_id ?? null, partnerName, partnerAvatarUrl });
    } catch {
      if (isCurrent()) scheduleMembershipRetry(targetUserId);
    } finally {
      if (mountedRef.current && loadCounterRef.current === loadId) {
        setIsLoading(false);
      }
    }
  }

  async function applySession(nextSession: Session | null) {
    const targetUserId = nextSession?.user.id ?? null;
    const prevUserId = activeUserIdRef.current;
    if (prevUserId !== targetUserId) clearRetryTimer();
    activeUserIdRef.current = targetUserId;
    setSession(nextSession);

    if (!nextSession || !targetUserId) {
      clearRetryTimer();
      loadCounterRef.current += 1;
      profileCounterRef.current += 1;
      setProfile(null);
      updateCouple(null);
      setAppSettings(null);
      setAvatarSourceState('mine');
      saveAvatarSource('mine');
      setIsLoading(false);
      return;
    }

    // clear prior user state immediately so failed lookups never leak it
    if (prevUserId && prevUserId !== targetUserId) {
      profileCounterRef.current += 1;
      setProfile(null);
      updateCouple(null);
      setAppSettings(null);
    }

    await loadUserData(targetUserId);
  }

  useEffect(() => {
    mountedRef.current = true;
    let authEventArrived = false;

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventArrived = true;
      void applySession(nextSession);
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mountedRef.current || authEventArrived) return;
        return applySession(data.session);
      })
      .catch(() => {
        if (mountedRef.current && !authEventArrived) {
          setIsLoading(false);
        }
      });

    return () => {
      mountedRef.current = false;
      clearRetryTimer();
      subscription.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only auth subscription
  }, []);

  useEffect(() => {
    loadAvatarSource().then(setAvatarSourceState);
  }, []);

  async function setAvatarSource(source: AvatarSource) {
    setAvatarSourceState(source);
    await saveAvatarSource(source);
  }

  async function refreshCouple() {
    const targetUserId = activeUserIdRef.current;
    if (!targetUserId) return;
    await loadUserData(targetUserId);
  }

  async function refreshProfile() {
    const targetUserId = activeUserIdRef.current;
    if (!targetUserId) return;
    const profileReqId = ++profileCounterRef.current;
    const { data: profileRow, error: profileError } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url, time_zone, created_at')
      .eq('id', targetUserId)
      .single();
    if (!mountedRef.current || activeUserIdRef.current !== targetUserId || profileCounterRef.current !== profileReqId) {
      return;
    }
    if (!profileError) {
      setProfile((profileRow as Profile) ?? null);
    }
  }

  async function resolveCoupleId(): Promise<string | null> {
    if (coupleRef.current) return coupleRef.current.id;
    const targetUserId = activeUserIdRef.current;
    if (!targetUserId) return null;
    const { data, error } = await supabase
      .from('couple_members')
      .select('couple_id')
      .eq('user_id', targetUserId)
      .maybeSingle();
    if (error) throw error;
    if (data?.couple_id) {
      void refreshCouple();
      return data.couple_id;
    }
    return null;
  }

  async function signOut() {
    if (session) await unregisterPush(session.user.id);
    const { error } = await supabase.auth.signOut();
    // an error can still end the session on this phone, which is fine
    if (error && activeUserIdRef.current) {
      // unregisterPush already ran, so turn notifications back on
      void registerForPush(activeUserIdRef.current);
      Alert.alert('Could not sign out', 'Check your connection and try again.');
    }
  }

  const featuredAvatarUrl = avatarSource === 'partner' ? partnerAvatarUrl : myAvatarUrl;

  return (
    <SessionContext.Provider
      value={{
        isLoading,
        session,
        profile,
        couple,
        appSettings,
        refreshCouple,
        refreshProfile,
        resolveCoupleId,
        signOut,
        avatarSource,
        setAvatarSource,
        myAvatarUrl,
        partnerAvatarUrl,
        featuredAvatarUrl,
      }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
