# Medha Mitra database design

PostgreSQL on Supabase. The SQL is in `supabase/migrations/`:

| File | What it creates |
|---|---|
| `0001_schema.sql` | 19 tables, enums and indexes |
| `0002_functions.sql` | Server-side rules: access check, start / save / submit, marking, review, leaderboard, publish |
| `0003_rls.sql` | Row-level security: who can read and write each table |

The three files were applied to a local PostgreSQL 16 with stand-ins for Supabase's `auth` schema and roles, and the
checks in `supabase/tests/rules_check.sql` all passed. They have not been run on a real Supabase project yet.

## Principles

1. **The answer key never reaches the browser.** Correct options and explanations are in `question_keys`, which
   students cannot select. They receive correct answers only from `attempt_review()`, and only for an attempt they
   have already submitted.
2. **The server owns the clock.** `start_attempt()` sets `deadline_at` (10 minutes for every test). `save_answer()`
   rejects writes after it. Changing the clock in the browser does nothing.
3. **The server does the marking.** Students cannot insert or update `attempts`; scores come from `score_attempt()`.
   No negative marking: a wrong answer scores zero.
4. **One access rule, in one function.** `can_attempt()` mirrors `src/lib/access.ts`.
5. **Draft, then publish.** Subcategory and level are stored twice on each question (`draft_*`, `pub_*`). Students
   see `pub_*`; `publish_question_tags()` copies draft to published.

## Tables

```mermaid
erDiagram
  profiles ||--o{ attempts : takes
  profiles ||--o{ purchases : owns
  profiles ||--o{ payments : pays
  profiles ||--o{ bookmarks : saves
  profiles ||--o{ question_reports : files
  categories ||--o{ subcategories : has
  categories ||--o{ questions : groups
  categories ||--o{ tests : groups
  questions ||--|{ question_options : has
  questions ||--|| question_keys : "answer key"
  questions ||--o{ question_translations : "Telugu"
  question_options ||--o{ option_translations : "Telugu"
  tests ||--|{ test_questions : contains
  questions ||--o{ test_questions : "used in"
  tests ||--o{ attempts : "attempted as"
  attempts ||--o{ attempt_answers : records
  payments ||--o| purchases : unlocks
```

| Table | Purpose | Notes |
|---|---|---|
| `profiles` | One row per user, linked to Supabase Auth | `trial_ends_at`, `is_privileged`, `login_id`, `role` |
| `settings` | One row of platform settings | trial days, ₹10 / ₹100 prices, 20 questions, 10-minute tests, show explanations |
| `categories`, `subcategories` | The ten categories and their subcategories | A null subcategory on a question means General |
| `questions` | Question text in English, type, draft and published tags | Extras (passage, assertion, pairs, image) in `extras` JSON. `quiz_pools` holds any of `quiz`, `today`, `kids`; `today_since` is when it joined Today's Quiz; `is_premium` is separate from both |
| `question_options` | Up to six options per question | |
| `question_keys` | Correct option ids and explanation | Admin only |
| `question_translations`, `option_translations` | Telugu text | Keyed by language, so more languages need no schema change |
| `tests`, `test_questions` | A test and its ordered questions | `kind` standard or premium; `price_inr` 0 means free |
| `question_versions` | A question exactly as it was at one moment | Kept when a test starts and when an admin edits. Admin only |
| `test_sittings` | A started test: its language and question versions | Written by `start_paper()`; `record_attempt()` marks against it, so edits never change a running test |
| `attempts` | One sitting of a test | `status`, `deadline_at`, `last_position` (resume), score fields |
| `attempt_answers` | The chosen options per question | Saved on every change; `is_correct` filled at marking |
| `payments`, `purchases` | Razorpay payments and the tests they unlock | Written by the payment webhook only |
| `bookmarks` | Questions saved for revision | |
| `question_reports` | Problems students report | Open / resolved |
| `publish_log`, `audit_log` | Who published sorting, and who changed what | Admin only |

The ten privileged logins are ordinary `profiles` rows with `is_privileged = true` and a `login_id` (GKVIP01 …).
Create them once in Supabase Auth with strong passwords; the demo passwords must not be reused.

## Who can take a test (`can_attempt`)

| User | Free test | Paid test |
|---|---|---|
| Visitor | No (home-page quiz only) | No |
| Registered, in 7-day trial | Unlimited | Unlimited |
| Registered, trial ended | Unlimited | Only if bought |
| Paid (owns the test) | Unlimited | Unlimited on tests they own |
| Privileged | Unlimited | Unlimited |

## Functions the site calls

| Site action (current mock service) | Database call |
|---|---|
| Start or resume a test (`resultService.checkStart`, exam session) | `start_attempt(test_id, lang)` |
| Choose an option, mark for review | `save_answer(attempt_id, question_id, option_ids, marked, position)` |
| Submit, or time runs out | `submit_attempt(attempt_id)` |
| Result and answer review | `attempts` row + `attempt_review(attempt_id)` |
| Leaderboard and rank | `leaderboard(test_id, limit)` |
| Wrong answers on the Revision page | `my_wrong_questions()` |
| Publish changes in the question bank | `publish_question_tags()` |
| Bookmarks, reports, profile edits | Direct table access under row-level security |
| Buying a test | Server route creates a Razorpay order; the webhook inserts `payments` and `purchases` |

## Row-level security in brief

- **Visitors:** categories, published tests and settings.
- **Students:** their own profile, attempts, answers, payments, purchases, bookmarks and reports. Question text is
  readable only for tests they have started. They cannot change their role, trial date or privileged flag.
- **Admins:** everything, including answer keys, reports and logs.
- **Service role** (webhook, PDF import): bypasses row-level security; keep its key on the server only.

## Not in this design yet

- Today's quiz (the short-answer bank) and analytics roll-ups. Both can be added as tables without touching the rest.
- Real PDF / Word reading for bilingual papers: a server job that writes `questions`, `question_options`,
  `question_translations` and `question_keys`.
- Coupons, referrals and GST invoices.
