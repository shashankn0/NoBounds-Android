import { File } from 'expo-file-system';

import { supabase } from '@/lib/supabase';

const SIGNED_URL_TTL_SECONDS = 3600;

// path must match the bucket's RLS ownership rule
// read via File.arrayBuffer() because RN's Blob polyfill loses mimeType and base64-roundtrips
export async function uploadPrivate(bucket: string, path: string, uri: string, contentType: string): Promise<void> {
  const arrayBuffer = await new File(uri).arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, arrayBuffer, { contentType });
  if (error) throw error;
}

export async function getSignedUrl(bucket: string, path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error) return null;
  return data?.signedUrl ?? null;
}

export async function getSignedUrls(bucket: string, paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
  if (error || !data) return {};

  const result: Record<string, string> = {};
  for (const entry of data) {
    if (entry.signedUrl && entry.path) {
      result[entry.path] = entry.signedUrl;
    }
  }
  return result;
}
