import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://srctnjwzwrzpbwfwmgfc.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_6nN7NxL5U5pSsABv08HZoQ_AdP_F8F7';

function readEnvValue(viteKey: string, serverKey: string): string {
  const metaEnv =
    typeof import.meta !== 'undefined'
      ? ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {})
      : {};
  const procEnv =
    typeof process !== 'undefined' && process.env ? process.env : {};

  return metaEnv[viteKey] || procEnv[serverKey] || procEnv[viteKey] || '';
}

export const SUPABASE_URL =
  readEnvValue('VITE_SUPABASE_URL', 'SUPABASE_URL') || DEFAULT_SUPABASE_URL;

export const SUPABASE_ANON_KEY =
  readEnvValue('VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY') ||
  DEFAULT_SUPABASE_ANON_KEY;

export function createWopySupabaseClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export const supabase: SupabaseClient = createWopySupabaseClient();
