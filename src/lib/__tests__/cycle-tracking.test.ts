/// <reference types="jest" />
import { logDailyEntry } from '@/lib/cycle-tracking';

let mockReadResult: { data: unknown; error: unknown } = { data: null, error: null };
const mockUpsert = jest.fn(async (..._args: unknown[]) => ({ error: null }));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(async () => ({ data: { user: { id: 'me' } } })),
    },
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => mockReadResult,
        upsert: (...args: unknown[]) => mockUpsert(...args),
      };
      return chain;
    },
  },
}));

describe('logDailyEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReadResult = { data: null, error: null };
  });

  it('throws and skips upsert when the pre-upsert read fails', async () => {
    mockReadResult = { data: null, error: { message: 'offline' } };

    await expect(logDailyEntry('c1', '2026-12-20', { mood: 'happy' })).rejects.toEqual({ message: 'offline' });
    expect(mockUpsert).not.toHaveBeenCalled();
  });
});
