import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormHeader } from '@/components/form-header';
import { HabitRow } from '@/components/habit-row';
import { NBCard } from '@/components/nb-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useSession } from '@/contexts/session-context';
import { useTheme } from '@/hooks/use-theme';
import {
  currentStreak,
  dateKey,
  fetchCompletionsInRange,
  fetchHabits,
  habitAppliesOn,
  resolveDayStatus,
  setHabitCompletion,
  type Habit,
  type HabitCompletion,
  type HabitDayStatus,
} from '@/lib/habits';
import type { ImportantDate } from '@/lib/database-types';
import { fetchImportantDates } from '@/lib/important-dates';
import { errorMessage } from '@/lib/supabase';
import { fetchTimelineFeed, timelineHeaderLine, type TimelineFeedItem } from '@/lib/timeline';

const STREAK_LOOKBACK_DAYS = 60;

const ACTIVITY_ICON: Record<TimelineFeedItem['item_type'], keyof typeof Ionicons.glyphMap> = {
  memory: 'book',
  gratitude: 'heart',
  photo: 'image',
  prompt: 'chatbubble-ellipses',
  milestone: 'flag',
};

export default function DayHabitsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { session, couple } = useSession();
  const { date: dateParam } = useLocalSearchParams<{ date: string }>();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [importantDates, setImportantDates] = useState<ImportantDate[]>([]);
  const [activity, setActivity] = useState<TimelineFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const loadRequestRef = useRef(0);

  const selectedDate = useMemo(() => new Date(`${dateParam}T00:00:00`), [dateParam]);
  const formattedDate = useMemo(
    () => selectedDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    [selectedDate]
  );

  // reset loading state during render when dateParam changes
  const [shownDate, setShownDate] = useState(dateParam);
  if (dateParam !== shownDate) {
    setShownDate(dateParam);
    setLoading(true);
    setActivityLoading(true);
    setError(null);
    setActivityError(null);
  }

  const load = useCallback(async () => {
    const request = ++loadRequestRef.current;
    try {
      const habitRows = await fetchHabits();
      if (request !== loadRequestRef.current) return;
      const from = new Date(selectedDate);
      from.setDate(from.getDate() - STREAK_LOOKBACK_DAYS);
      const [completionRows, dateRows] = await Promise.all([
        fetchCompletionsInRange(
          habitRows.map((h) => h.id),
          dateKey(from),
          dateParam
        ),
        fetchImportantDates(),
      ]);
      if (request !== loadRequestRef.current) return;
      setError(null);
      setHabits(habitRows);
      setCompletions(completionRows);
      setImportantDates(dateRows);
    } catch (err) {
      if (request === loadRequestRef.current) setError(errorMessage(err, 'Could not load habits'));
    } finally {
      if (request === loadRequestRef.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateParam]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load only sets state after its first await
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    fetchTimelineFeed({ filter: 'all', onDate: dateParam })
      .then((rows) => {
        if (active) {
          setActivityError(null);
          setActivity(rows);
        }
      })
      .catch((err) => {
        if (active) setActivityError(errorMessage(err, 'Could not load activity'));
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateParam]);

  const currentUserId = session?.user.id ?? null;
  const partnerId = couple?.partnerId ?? null;

  const dayStatuses = useMemo<HabitDayStatus[]>(() => {
    if (!currentUserId) return [];
    return habits.filter((h) => habitAppliesOn(h, selectedDate)).map((h) => resolveDayStatus(h, dateParam, completions, currentUserId, partnerId));
  }, [habits, completions, currentUserId, partnerId, selectedDate, dateParam]);

  const dayImportantDates = importantDates.filter((d) => {
    const eventDate = new Date(`${d.event_date}T00:00:00`);
    if (d.repeats_yearly) {
      return eventDate.getMonth() === selectedDate.getMonth() && eventDate.getDate() === selectedDate.getDate();
    }
    return eventDate.getFullYear() === selectedDate.getFullYear() && eventDate.getMonth() === selectedDate.getMonth() && eventDate.getDate() === selectedDate.getDate();
  });

  async function onToggle(status: HabitDayStatus) {
    try {
      await setHabitCompletion(status.habit.id, status.dateKey, !status.myCompleted);
    } catch {
      Alert.alert('Could not update habit', 'Check your connection and try again.');
      return;
    }
    setLoading(true);
    await load();
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <FormHeader title={formattedDate} rightLabel="Done" onRightPress={() => router.back()} />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 20 }]}>
        {dayImportantDates.length > 0 ? (
          <View style={styles.section}>
            <ThemedText type="title">Important dates</ThemedText>
            {dayImportantDates.map((d) => (
              <NBCard key={d.id} style={styles.row}>
                <Ionicons name="heart" size={20} color={theme.accent} style={styles.rowIcon} />
                <View style={styles.rowText}>
                  <ThemedText type="smallBold">{d.title}</ThemedText>
                  {d.description ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {d.description}
                    </ThemedText>
                  ) : null}
                </View>
              </NBCard>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText type="title">Habits</ThemedText>
          {loading ? (
            <ThemedText type="default" themeColor="textSecondary">
              Loading…
            </ThemedText>
          ) : error ? (
            <ThemedText type="small" themeColor="destructive">
              {error}
            </ThemedText>
          ) : dayStatuses.length === 0 ? (
            <NBCard style={styles.centered}>
              <Ionicons name="calendar" size={32} color={theme.accent} />
              <ThemedText type="small" themeColor="textSecondary">
                No habits for this day.
              </ThemedText>
            </NBCard>
          ) : (
            dayStatuses.map((status) => (
              <NBCard key={status.habit.id}>
                <HabitRow
                  status={status}
                  streak={currentUserId ? currentStreak(status.habit, completions, currentUserId, partnerId, selectedDate) : 0}
                  onToggle={onToggle}
                />
              </NBCard>
            ))
          )}
        </View>

        <View style={styles.section}>
          <ThemedText type="title">Activity</ThemedText>
          {activityLoading ? (
            <ThemedText type="default" themeColor="textSecondary">
              Loading…
            </ThemedText>
          ) : activityError ? (
            <ThemedText type="small" themeColor="destructive">
              {activityError}
            </ThemedText>
          ) : activity.length === 0 ? (
            <NBCard>
              <ThemedText type="small" themeColor="textSecondary">
                No activity on this day.
              </ThemedText>
            </NBCard>
          ) : (
            activity.map((item) => (
              <NBCard key={`${item.item_type}-${item.item_id}`} style={styles.row}>
                <Pressable
                  onPress={
                    item.item_type === 'photo'
                      ? () => router.push({ pathname: '/photo-detail', params: { photoId: item.entity_id } })
                      : undefined
                  }
                  disabled={item.item_type !== 'photo'}
                  style={styles.rowPressable}>
                  <Ionicons name={ACTIVITY_ICON[item.item_type]} size={20} color={theme.accent} style={styles.rowIcon} />
                  <View style={styles.rowText}>
                    <ThemedText type="default">{timelineHeaderLine(item)}</ThemedText>
                    {item.subtitle ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {item.subtitle}
                      </ThemedText>
                    ) : null}
                  </View>
                </Pressable>
              </NBCard>
            ))
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 24 },
  section: { gap: 12 },
  centered: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rowPressable: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 },
  rowIcon: { marginTop: 2 },
  rowText: { flex: 1, gap: 2 },
});
