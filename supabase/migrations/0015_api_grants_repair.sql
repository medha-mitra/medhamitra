-- 0015_api_grants_repair.sql: gives the website (Supabase Data API) its permissions on the tables again.
--
-- Fixes:  save categories: permission denied for table categories   (Postgres error 42501)
--         and the same "permission denied for table …" on any other table.
--
-- WHY: Supabase projects created after 30 May 2026 give the website's roles (anon, authenticated) no
-- permission on tables by default. 0008_api_grants.sql grants them; on this project those grants are
-- missing (0008 was not run, or ran before some tables existed). This file is 0008 again, plus the
-- quiz_answers table added later.
--
-- SAFE: changes no table and no row, and does NOT loosen security. Row Level Security (0003_rls.sql)
-- still decides WHICH rows each person may see or change: only admins can change categories, tests and
-- questions; students only their own data; visitors only read the published catalogue.
-- Safe to run more than once.

-- Visitors (not signed in): read the public catalogue. RLS shows only published tests, etc.
grant usage on schema public to anon, authenticated, service_role;
grant select on settings, categories, subcategories, tests, test_questions,
                questions, question_options, question_translations, option_translations
  to anon;

-- Signed-in people: RLS limits each table (own profile/attempts/payments; admin-only writes).
grant select, insert, update, delete on
  profiles, settings, categories, subcategories, tests, test_questions,
  questions, question_options, question_translations, option_translations, question_keys,
  attempts, payments, purchases, bookmarks, question_reports, publish_log, audit_log
  to authenticated;

-- Today's quiz answers (0013), if that table exists.
do $$ begin
  if to_regclass('public.quiz_answers') is not null then
    grant select, insert, update, delete on public.quiz_answers to authenticated;
  end if;
end $$;

-- Saved answers: readable WITHOUT the is_correct column (kept server-side, as in 0003 / 0008).
revoke all on attempt_answers from anon, authenticated;
grant select (attempt_id, question_id, selected_option_ids, marked_for_review, updated_at) on attempt_answers to authenticated;

-- Answer keys are never readable by visitors.
revoke all on question_keys from anon;

-- Server-side code using the secret key (payment functions) gets full access.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Functions used inside the security rules must be callable by the roles the rules run as.
-- Each one is granted only if it exists, so a missing function can't stop this file (it is listed in the
-- check at the end instead).
do $$
declare f text;
begin
  foreach f in array array['is_admin()', 'can_read_question(uuid)'] loop
    if to_regprocedure('public.' || f) is not null then
      execute format('grant execute on function public.%s to anon, authenticated', f);
    else raise notice 'missing function: %', f; end if;
  end loop;
  foreach f in array array['can_attempt(uuid)', 'start_attempt(uuid, content_lang)', 'save_answer(uuid, uuid, uuid[], boolean, int)',
                           'submit_attempt(uuid)', 'attempt_review(uuid)', 'leaderboard(uuid, int)', 'publish_question_tags()',
                           'my_wrong_questions()', 'ensure_my_profile()'] loop
    if to_regprocedure('public.' || f) is not null then
      execute format('grant execute on function public.%s to authenticated', f);
    else raise notice 'missing function: %', f; end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- Check: every column should say true, and missing_functions should be empty.
-- If is_admin_account is false, the account you save with is not an admin (START-HERE-HOSTING.md step 4).
-- If missing_functions lists ensure_my_profile(), run 0007_auth_fixes.sql and then this file again.
select
  has_table_privilege('authenticated', 'public.categories',    'INSERT') as categories_insert,
  has_table_privilege('authenticated', 'public.categories',    'UPDATE') as categories_update,
  has_table_privilege('authenticated', 'public.subcategories', 'INSERT') as subcategories_insert,
  has_table_privilege('authenticated', 'public.questions',     'INSERT') as questions_insert,
  has_table_privilege('authenticated', 'public.tests',         'INSERT') as tests_insert,
  exists (select 1 from profiles where role = 'admin')                    as is_admin_account,
  (select coalesce(string_agg(f, ', '), '') from unnest(array['is_admin()', 'can_read_question(uuid)', 'can_attempt(uuid)',
      'start_attempt(uuid, content_lang)', 'save_answer(uuid, uuid, uuid[], boolean, int)', 'submit_attempt(uuid)',
      'attempt_review(uuid)', 'leaderboard(uuid, int)', 'publish_question_tags()', 'my_wrong_questions()', 'ensure_my_profile()']) f
    where to_regprocedure('public.' || f) is null)                        as missing_functions;
