/**
 * Fixed values the site needs before the database answers. All real content (categories, tests,
 * questions, users, settings) lives in Supabase; nothing here is sample data.
 */
import type { PlatformSettings } from '@/types';

/** The Kids category is "kids" in the app and the row with slug 'kids' in the database. */
export const KIDS_CATEGORY_ID = 'kids';

/** Shown until the settings row arrives from the database (Admin > Settings changes the real ones). */
export const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Medha Mitra',
  supportEmail: '',
  trialDays: 7,
  premiumMockPrice: 100,
  showExplanations: false,
  paidTestPrice: 10,
  allowRegistrations: true,
  maintenanceMode: false,
  showLeaderboards: true,
  instagramUrl: '',
  whatsappUrl: '',
  facebookUrl: '',
};
