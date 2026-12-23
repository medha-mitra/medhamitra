/**
 * Build-time settings. scripts/build.mjs fills __GKK_CONFIG__ from site.env or Vercel's Environment
 * Variables. Only PUBLIC values belong here: they end up inside the web page.
 */
declare const __GKK_CONFIG__: {
  supabaseUrl: string;
  supabasePublishableKey: string;
  /** Optional public main address of the site (SITE_URL), used in a help message. */
  siteUrlHint: string;
  /** Razorpay Key Id (public). The Key Secret lives only in Supabase Edge Function secrets. */
  razorpayKeyId: string;
};

export const config = __GKK_CONFIG__;
/** The site always runs on Supabase. */
export const usingSupabase = true;
/** False until SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are filled in: the site shows a set-up page. */
export const configured = /^https:\/\/.+/.test(config.supabaseUrl) && !!config.supabasePublishableKey;
