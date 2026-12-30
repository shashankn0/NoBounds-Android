/// <reference types="jest" />
import {
  canToggleHabit,
  currentStreak,
  dateKey,
  habitAppliesOn,
  resolveDayStatus,
  type Habit,
  type HabitCompletion,
} from '@/lib/habits';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const ME = 'user-me';
const PARTNER = 'user-partner';

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    couple_id: 'c1',
    owner_user_id: ME,
    title: 'Drink water',
    owner_scope: 'ours',
    completion_policy: 'both',
    sort_order: 0,
    created_at: '2026-12-01T00:00:00Z',
    habit_kind: 'standard',
    reminder_hour: null,
    ...overrides,
  } as Habit;
}

const done = (user_id: string, completion_date: string, habit_id = 'h1'): HabitCompletion => ({
  habit_id,
  user_id,
  completion_date,
  completed: true,
});

describe('dateKey', () => {
  it('formats the local date as yyyy-mm-dd with zero padding', () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('habitAppliesOn', () => {
  it('applies daily habits every day', () => {
    expect(habitAppliesOn(habit(), new Date(2026, 11, 16))).toBe(true);
  });

  it('applies weeks_bound only on Sunday', () => {
    const weekly = habit({ habit_kind: 'weeks_bound' });
    expect(habitAppliesOn(weekly, new Date(2026, 11, 20))).toBe(true); // sunday
    expect(habitAppliesOn(weekly, new Date(2026, 11, 21))).toBe(false); // monday
  });
});

describe('canToggleHabit', () => {
  it('never lets system habits be tapped', () => {
    expect(canToggleHabit(habit({ habit_kind: 'bound_streak' }), ME, PARTNER)).toBe(false);
    expect(canToggleHabit(habit({ habit_kind: 'weeks_bound' }), ME, PARTNER)).toBe(false);
  });

  it('lets only the owner toggle a "mine" habit', () => {
    expect(canToggleHabit(habit({ owner_scope: 'mine' }), ME, PARTNER)).toBe(true);
    expect(canToggleHabit(habit({ owner_scope: 'mine' }), PARTNER, ME)).toBe(false);
  });

  it('needs a partner for a "yours" habit', () => {
    expect(canToggleHabit(habit({ owner_scope: 'yours', owner_user_id: PARTNER }), ME, PARTNER)).toBe(true);
    expect(canToggleHabit(habit({ owner_scope: 'yours', owner_user_id: PARTNER }), ME, null)).toBe(false);
  });
});

describe('resolveDayStatus for an "ours" habit', () => {
  const day = '2026-12-20';

  it('needs both partners when the policy is both', () => {
    const h = habit({ completion_policy: 'both' });
    expect(resolveDayStatus(h, day, [done(ME, day)], ME, PARTNER).isSatisfied).toBe(false);
    expect(resolveDayStatus(h, day, [done(ME, day), done(PARTNER, day)], ME, PARTNER).isSatisfied).toBe(true);
  });

  it('accepts either partner when the policy is either', () => {
    const h = habit({ completion_policy: 'either' });
    expect(resolveDayStatus(h, day, [done(PARTNER, day)], ME, PARTNER).isSatisfied).toBe(true);
  });

  it('counts only my completion when I am not paired yet', () => {
    expect(resolveDayStatus(habit(), day, [done(ME, day)], ME, null).isSatisfied).toBe(true);
  });

  it('ignores completions for other habits and other days', () => {
    const noise = [done(ME, day, 'other-habit'), done(PARTNER, '2026-12-19')];
    expect(resolveDayStatus(habit({ completion_policy: 'either' }), day, noise, ME, PARTNER).isSatisfied).toBe(false);
  });
});

describe('currentStreak', () => {
  it('counts consecutive satisfied days back from today and stops at a gap', () => {
    const h = habit({ owner_scope: 'mine' });
    const completions = ['2026-12-20', '2026-12-19', '2026-12-18', '2026-12-16'].map((d) => done(ME, d));
    expect(currentStreak(h, completions, ME, PARTNER, new Date(2026, 11, 20, 9))).toBe(3);
  });

  it('is zero when today is not done', () => {
    const h = habit({ owner_scope: 'mine' });
    expect(currentStreak(h, [done(ME, '2026-12-19')], ME, PARTNER, new Date(2026, 11, 20, 9))).toBe(0);
  });
});
