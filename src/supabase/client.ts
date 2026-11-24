import { createClient } from '@supabase/supabase-js';

const projectUrl = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = projectUrl && publishableKey
  ? createClient(projectUrl, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: window.localStorage,
    },
  })
  : null;

const ACCOUNT_AVATAR_TTL_SECONDS = 60 * 60 * 24 * 7;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add the project URL and publishable key to .env.local.');
  return supabase;
}

export async function uploadAccountAvatar(userId: string, file: File): Promise<string> {
  const client = requireSupabase();
  const { error } = await client.storage.from('avatars').upload(`${userId}/avatar`, file, {
    upsert: true,
    cacheControl: '3600',
    contentType: file.type,
  });
  if (error) throw error;
  return createAccountAvatarUrl(userId);
}

export async function createAccountAvatarUrl(userId: string): Promise<string> {
  const { data, error } = await requireSupabase().storage.from('avatars')
    .createSignedUrl(`${userId}/avatar`, ACCOUNT_AVATAR_TTL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}

export async function removeAccountAvatar(userId: string): Promise<void> {
  const { error } = await requireSupabase().storage.from('avatars').remove([`${userId}/avatar`]);
  if (error) throw error;
}
