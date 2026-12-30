/// <reference types="jest" />
import { isReunionDay, reunionStatus } from '@/lib/reunion';

// mock supabase so importing reunion.ts needs no env vars
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// local-time dates on purpose: reunionStatus reads the local calendar day
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('reunionStatus', () => {
  it('reports no date when start is missing', () => {
    expect(reunionStatus(null, null, at(2026, 12, 20))).toEqual({ kind: 'noDateSet' });
  });

  it('counts days until the start date', () => {
    expect(reunionStatus('2026-12-25', null, at(2026, 12, 20))).toEqual({ kind: 'daysUntil', days: 5 });
  });

  it('says today on the start day with no end date', () => {
    expect(reunionStatus('2026-12-20', null, at(2026, 12, 20))).toEqual({ kind: 'today' });
  });

  it('numbers the days while together inside the range', () => {
    expect(reunionStatus('2026-12-18', '2026-12-24', at(2026, 12, 20))).toEqual({ kind: 'together', dayNumber: 3 });
  });

  it('is past after the range ends', () => {
    expect(reunionStatus('2026-12-01', '2026-12-05', at(2026, 12, 20))).toEqual({ kind: 'past' });
  });

  it('uses the local calendar day late in the evening (regression: UTC rollover bug)', () => {
    // 11pm local is already tomorrow in UTC for US time zones
    expect(reunionStatus('2026-12-21', null, at(2026, 12, 20, 23))).toEqual({ kind: 'daysUntil', days: 1 });
  });
});

describe('isReunionDay', () => {
  it('is false with no start date', () => {
    expect(isReunionDay('2026-12-20', null, null)).toBe(false);
  });

  it('matches only the start day when there is no end date', () => {
    expect(isReunionDay('2026-12-20', '2026-12-20', null)).toBe(true);
    expect(isReunionDay('2026-12-21', '2026-12-20', null)).toBe(false);
  });

  it('includes both ends of a range', () => {
    expect(isReunionDay('2026-12-18', '2026-12-18', '2026-12-24')).toBe(true);
    expect(isReunionDay('2026-12-24', '2026-12-18', '2026-12-24')).toBe(true);
    expect(isReunionDay('2026-12-25', '2026-12-18', '2026-12-24')).toBe(false);
  });
});
