/**
 * The one Supabase client for the whole site. Uses the PUBLISHABLE key only
 * (sb_publishable_...), which is safe in a browser: Row Level Security in
 * supabase/migrations/0003_rls.sql decides what each person can read and write.
 * Never put the secret key (sb_secret_...) here.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './config';

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // PKCE puts the email-link code in ?code=..., which leaves the #hash routes alone.
        flowType: 'pkce',
      },
    });
  }
  return client;
}
