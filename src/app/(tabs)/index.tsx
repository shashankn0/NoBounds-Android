import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CyclePhaseBar } from '@/components/cycle-phase-bar';
import { HabitRow } from '@/components/habit-row';
import { HomeDateIdeasCard } from '@/components/home-date-ideas-card';
import { HomeGiftIdeasCard } from '@/components/home-gift-ideas-card';
import { HomeTodoListCard } from '@/components/home-todo-list-card';
import { HomeWeeklyShareCard } from '@/components/home-weekly-share-card';
import { NBCard } from '@/components/nb-card';
import { NBPrimaryButton, NBSecondaryButton } from '@/components/nb-button';
import { PetPreviewRow } from '@/components/pet-preview-row';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset } from '@/constants/theme';
import { useSession } from '@/contexts/session-context';
import { useTheme } from '@/hooks/use-theme';
import { NO_PHASE_TEXT, calculateCyclePhase, fetchCycleProfile, fetchPeriodLogs, type CyclePhaseSnapshot } from '@/lib/cycle-tracking';
import type { CycleTrackingProfile, PresencePhoto, UserPet } from '@/lib/database-types';
import {
  DEFAULT_EXTENSION_ENABLED,
  EXTENSION_IDS,
  loadExtensionEnabled,
  loadExtensionOrder,
  type ExtensionId,
} from '@/lib/extension-preferences';
import {
  currentStreak,
  dateKey,
  fetchCompletionsInRange,
  fetchHabits,
  toggleHabitToday,
  todaysDayStatuses,
  type Habit,
  type HabitCompletion,
  type HabitDayStatus,
} from '@/lib/habits';
import { fetchPets } from '@/lib/pets';
import { getSignedUrl } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

// fetch 60 days so streak badges work without loading all history
const STREAK_LOOKBACK_DAYS = 60;

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { session, couple } = useSession();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [myPet, setMyPet] = useState<UserPet | null>(null);
  const [partnerPet, setPartnerPet] = useState<UserPet | null>(null);
  const [lastBound, setLastBound] = useState<PresencePhoto | null>(null);
  const [lastBoundUrl, setLastBoundUrl] = useState<string | null>(null);
  const [cycleProfile, setCycleProfile] = useState<CycleTrackingProfile | null>(null);
  const [cyclePhase, setCyclePhase] = useState<CyclePhaseSnapshot | null>(null);
  const [cycleOptingIn, setCycleOptingIn] = useState(false);
  const [extensionEnabled, setExtensionEnabled] = useState(DEFAULT_EXTENSION_ENABLED);
  const [extensionOrder, setExtensionOrder] = useState<ExtensionId[]>(EXTENSION_IDS);

  const loadHabits = useCallback(async () => {
    try {
      const habitRows = await fetchHabits();
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - STREAK_LOOKBACK_DAYS);
      const completionRows = await fetchCompletionsInRange(
        habitRows.map((h) => h.id),
        dateKey(from),
        dateKey(to)
      );
      setHabits(habitRows);
      setCompletions(completionRows);
    } catch {
      // summary card only, calendar shows errors
    }
  }, []);

  const currentUserId = session?.user.id ?? null;
  const partnerId = couple?.partnerId ?? null;

  const habitStatuses = useMemo<HabitDayStatus[]>(() => {
    if (!currentUserId) return [];
    return todaysDayStatuses(habits, completions, currentUserId, partnerId);
  }, [habits, completions, currentUserId, partnerId]);

  const loadExtras = useCallback(async () => {
    if (!couple || !session) return;
    try {
      const [pets, { data: photoRows }, cycleProfileRow] = await Promise.all([
        fetchPets(couple.id),
        supabase
          .from('presence_photos')
          .select('*')
          .eq('couple_id', couple.id)
          .neq('user_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(1),
        fetchCycleProfile(),
      ]);
      setMyPet(pets.find((p) => p.user_id === session.user.id) ?? null);
      setPartnerPet(pets.find((p) => p.user_id !== session.user.id) ?? null);

      const latest = ((photoRows as PresencePhoto[] | null) ?? [])[0] ?? null;
      setLastBound(latest);
      setLastBoundUrl(latest ? await getSignedUrl('presence', latest.storage_path) : null);

      setCycleProfile(cycleProfileRow);
      if (cycleProfileRow) {
        const periodLogs = await fetchPeriodLogs();
        setCyclePhase(
          calculateCyclePhase(new Date(), periodLogs, cycleProfileRow.avg_cycle_length_days, cycleProfileRow.avg_period_length_days)
        );
      }
    } catch {
      // summary cards only, detail screens show errors
    }
  }, [couple, session]);

  // reload on focus so changes on the extensions sheet appear without remounting
  useFocusEffect(
    useCallback(() => {
      loadHabits();
      loadExtras();
      loadExtensionEnabled().then(setExtensionEnabled);
      loadExtensionOrder().then(setExtensionOrder);
    }, [loadHabits, loadExtras])
  );

  async function onToggle(status: HabitDayStatus) {
    try {
      await toggleHabitToday(status.habit.id, !status.myCompleted);
    } catch {
      Alert.alert('Could not update habit', 'Check your connection and try again.');
      return;
    }
    await loadHabits();
  }

  async function onEnableCycleSharing() {
    if (!session || !couple) return;
    setCycleOptingIn(true);
    try {
      const { error: profileError } = await supabase
        .from('cycle_tracking_profiles')
        .insert({ user_id: session.user.id, couple_id: couple.id });
      if (profileError && profileError.code !== '23505') {
        Alert.alert('Could not turn on cycle sharing', 'Check your connection and try again.');
        return;
      }
      const { error: permissionsError } = await supabase
        .from('cycle_sharing_permissions')
        .insert({ user_id: session.user.id });
      if (permissionsError && permissionsError.code !== '23505') {
        Alert.alert('Could not turn on cycle sharing', 'Check your connection and try again.');
        return;
      }
      await loadExtras();
    } finally {
      setCycleOptingIn(false);
    }
  }

  function renderExtensionCard(id: ExtensionId) {
    switch (id) {
      case 'habits':
        if (habits.length === 0) return null;
        return (
          <NBCard>
            <View style={styles.rowBetween}>
              <ThemedText type="title">Today&apos;s habits</ThemedText>
              <Pressable onPress={() => router.push('/timeline')}>
                <ThemedText type="link" themeColor="accent">
                  See all
                </ThemedText>
              </Pressable>
            </View>
            {habitStatuses.slice(0, 3).map((status) => (
              <HabitRow
                key={status.habit.id}
                status={status}
                streak={currentUserId ? currentStreak(status.habit, completions, currentUserId, partnerId) : 0}
                onToggle={onToggle}
              />
            ))}
            {habitStatuses.length > 3 ? (
              <ThemedText type="small" themeColor="textSecondary">
                +{habitStatuses.length - 3} more in Timeline
              </ThemedText>
            ) : null}
          </NBCard>
        );
      case 'pet':
        return (
          <NBCard>
            <View style={styles.rowBetween}>
              <ThemedText type="title">Your pets</ThemedText>
              <Ionicons name="paw" size={18} color={theme.accent} />
            </View>
            <View style={styles.petRowSpacing}>
              <PetPreviewRow myPet={myPet} partnerPet={partnerPet} />
            </View>
            <View style={styles.cardButton}>
              {myPet ? (
                <NBSecondaryButton title="Visit play area" onPress={() => router.push('/play')} />
              ) : (
                <NBPrimaryButton title="Choose your pet" onPress={() => router.push('/pet')} />
              )}
            </View>
          </NBCard>
        );
      case 'cycle-tracking':
        return (
          <NBCard>
            <View style={styles.rowBetween}>
              <ThemedText type="title">Cycle tracking</ThemedText>
              <Ionicons name="heart-circle" size={18} color={theme.accent} />
            </View>
            {cycleProfile && cyclePhase ? (
              <View style={styles.cardBody}>
                {cyclePhase.anchorPeriodStart ? (
                  <CyclePhaseBar phase={cyclePhase.currentPhase} progress={cyclePhase.phaseProgress} />
                ) : (
                  <ThemedText type="small" themeColor="textSecondary">
                    {NO_PHASE_TEXT}
                  </ThemedText>
                )}
              </View>
            ) : (
              <ThemedText type="small" themeColor="textSecondary" style={styles.cardBody}>
                Optionally track your cycle and share selected details with your partner for support.
              </ThemedText>
            )}
            <View style={styles.cardButton}>
              {cycleProfile ? (
                <NBSecondaryButton title="Open dashboard" onPress={() => router.push('/cycle-tracking')} />
              ) : (
                <NBPrimaryButton
                  title={cycleOptingIn ? 'Enabling…' : 'Enable cycle sharing'}
                  onPress={onEnableCycleSharing}
                  disabled={cycleOptingIn}
                />
              )}
            </View>
          </NBCard>
        );
      case 'date-ideas':
        return couple ? <HomeDateIdeasCard coupleId={couple.id} /> : null;
      case 'gifts':
        return couple ? <HomeGiftIdeasCard coupleId={couple.id} /> : null;
      case 'weekly-share':
        return couple && session ? <HomeWeeklyShareCard coupleId={couple.id} currentUserId={session.user.id} /> : null;
      case 'todo-list':
        return couple && session ? (
          <HomeTodoListCard coupleId={couple.id} currentUserId={session.user.id} partnerName={couple.partnerName?.trim() || 'Partner'} />
        ) : null;
    }
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScreenHeader showPairing />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + BottomTabInset }]}>
        {!couple ? (
          <NBCard>
            <ThemedText type="title">Invite your partner</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.cardBody}>
              Create a code to connect. You can keep using No Bounds while you wait.
            </ThemedText>
            <View style={styles.cardButton}>
              <NBPrimaryButton title="Set up pairing" onPress={() => router.push('/pairing')} />
            </View>
          </NBCard>
        ) : (
          <NBCard>
            <ThemedText type="title">{couple.partnerName?.trim() || 'Partner'}&apos;s Last Bound</ThemedText>
            {lastBound && lastBoundUrl ? (
              <>
                <Pressable onPress={() => router.push({ pathname: '/photo-detail', params: { photoId: lastBound.id } })}>
                  <Image source={{ uri: lastBoundUrl }} style={styles.lastBoundImage} resizeMethod="resize" />
                </Pressable>
                {lastBound.mood_tag ? (
                  <ThemedText type="small" themeColor="accent" style={[styles.lastBoundMood, styles.lastBoundMoodText]}>
                    {lastBound.mood_tag}
                  </ThemedText>
                ) : null}
              </>
            ) : (
              <ThemedText type="default" style={styles.cardBody}>
                Waiting for a photo from your partner.
              </ThemedText>
            )}
          </NBCard>
        )}

        {!couple ? (
          habits.length > 0 ? (
            <NBCard>
              <View style={styles.rowBetween}>
                <ThemedText type="title">Today&apos;s habits</ThemedText>
                <Pressable onPress={() => router.push('/timeline')}>
                  <ThemedText type="link" themeColor="accent">
                    See all
                  </ThemedText>
                </Pressable>
              </View>
              {habitStatuses.slice(0, 3).map((status) => (
                <HabitRow
                  key={status.habit.id}
                  status={status}
                  streak={currentUserId ? currentStreak(status.habit, completions, currentUserId, partnerId) : 0}
                  onToggle={onToggle}
                />
              ))}
              {habitStatuses.length > 3 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  +{habitStatuses.length - 3} more in Timeline
                </ThemedText>
              ) : null}
            </NBCard>
          ) : (
            <NBCard>
              <ThemedText type="title">Today&apos;s habits</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.habitEmpty}>
                Start with personal habits—they&apos;ll merge when you connect.
              </ThemedText>
              <View style={styles.cardButton}>
                <NBSecondaryButton title="Open timeline" onPress={() => router.push('/timeline')} />
              </View>
            </NBCard>
          )
        ) : (
          extensionOrder
            .filter((id) => extensionEnabled[id])
            .map((id) => <View key={id}>{renderExtensionCard(id)}</View>)
        )}

        <NBCard>
          <View style={styles.rowBetween}>
            <ThemedText type="title">Extensions</ThemedText>
            <Ionicons name="grid" size={20} color={theme.textSecondary} />
          </View>
          <ThemedText type="small" themeColor="textSecondary" style={styles.cardBody}>
            Turn optional home cards on or off, and tell us what you&apos;d like next.
          </ThemedText>
          <View style={styles.cardButton}>
            <NBSecondaryButton title="Manage extensions" onPress={() => router.push('/extensions')} />
          </View>
        </NBCard>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16 },
  cardBody: { marginTop: 8, marginBottom: 4 },
  cardButton: { marginTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  habitEmpty: { marginTop: 10 },
  lastBoundImage: { width: '100%', height: 240, borderRadius: 14, marginTop: 8 },
  lastBoundMood: { marginTop: 8 },
  lastBoundMoodText: { fontWeight: '600' },
  petRowSpacing: { marginTop: 12 },
});
