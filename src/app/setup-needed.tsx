import { LotusMark } from '@/components/brand';

/** Shown only when the site was built without SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY. */
export function SetupNeeded() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6">
      <div className="max-w-md text-center">
        <LotusMark className="mx-auto h-14 w-14" />
        <h1 className="mt-5 font-display text-2xl font-semibold text-ink">Medha Mitra is almost ready</h1>
        <p className="mt-3 text-ink-3">
          The site isn’t connected to its database yet. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
          to site.env (or to Vercel’s Environment Variables) and deploy again.
        </p>
      </div>
    </main>
  );
}
