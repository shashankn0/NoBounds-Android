import { supabase } from '@/lib/supabase';

// user_feedback is insert-only from the client (no select policy)

export async function submitFeedback(kind: 'feedback' | 'bug_report', message: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error('Not signed in');

  const { error } = await supabase.from('user_feedback').insert({ user_id: userId, kind, message });
  if (error) throw error;
}
