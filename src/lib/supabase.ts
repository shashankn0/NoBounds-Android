import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — fill in .env.local. Auth and data calls will fail until then.'
  );
}

// placeholder lets createClient boot before env vars are configured
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

// postgrest errors are plain objects with .message, not Error instances
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return fallback;
}

// supabase-js doesn't parse edge function error json; read it from context
export async function functionErrorMessage(err: unknown, fallback: string): Promise<string> {
  if (err && typeof err === 'object' && 'context' in err) {
    try {
      const body = await (err as { context: Response }).context.json();
      if (body?.message) return body.message as string;
    } catch {
      // context was not json, fall back to errorMessage
    }
  }
  return errorMessage(err, fallback);
}
