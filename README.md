# Medha Mitra — quiz and competitive exam platform

From GK Khazana by Siddhanthi. Production website: React 19 + TypeScript, Supabase (log-in and
database), Razorpay (payments), hosted on Vercel.

**To put it live, follow `START-HERE-HOSTING.md`.** It covers the database, log-in emails,
Google, Razorpay and the noreply@zetacraft.com sender, step by step.

## What it does

- **Students**: sign up with email (6-digit code), log in with password or Google (+ emailed code
  every time), 7-day free trial, practice tests and Premium Preparation Mocks in English and Telugu,
  results marked by the server, revision of wrong answers, bookmarks, leaderboards, Today's quiz,
  Quiz, Kids quiz, paid tests bought with Razorpay.
- **Admins**: overview and analytics from real data, categories, question bank, test editor, upload
  papers (CSV, JSON, Excel, Word, PDF) into tests or into Today's quiz / Quiz / Kids quiz, PDF
  download of any category or question bank (questions + answer key), users, payments, reports,
  site settings (prices, trial length, registrations, maintenance mode, leaderboards).
- **Privileged logins** GKVIP01–10: every test free for life.

## Folders

| Folder | What's in it |
|---|---|
| `src/` | the website |
| `scripts/build.mjs` | the build Vercel runs (`npm run build` → `dist/`) |
| `supabase/migrations/` | database tables, security rules and functions, run in order 0001–0019 (0019 is needed by this version) |
| `supabase/functions/` | Razorpay Edge Functions: `razorpay-order`, `razorpay-verify`, `razorpay-webhook` |
| `supabase/email-templates/` | sign-up, Google sign-in and password-reset code emails |
| `site.env` | the three public settings (Supabase URL, publishable key, site address) |

## Run it on your computer

```bash
npm install
npm run build      # reads site.env, writes dist/
npx serve dist     # open the address it prints
```

## Security

- Only the Supabase **publishable** key is in the site; the build stops if a secret key is found.
- The Google client secret, the Razorpay Key Secret and the webhook secret live only in Supabase.
- Row Level Security is on for every table; students read only their own data.
- Test answer keys reach a student only after they submit; the server marks every test.
- A purchase is recorded only by the payment functions, after checking Razorpay's signature and the amount.

## Admin guide

`docs/Medha-Mitra-Admin-Guide.pdf` explains every admin screen and button, with screenshots.
