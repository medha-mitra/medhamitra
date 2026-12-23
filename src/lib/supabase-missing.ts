/**
 * Stand-in used by scripts/build.mjs ONLY when @supabase/supabase-js is not
 * installed on your own computer, so a quick local build still works. Vercel always
 * installs the real package (the build stops there if it is missing).
 */
export type SupabaseClient = never;
export function createClient(): never {
  throw new Error('@supabase/supabase-js is not installed. Run npm install.');
}
