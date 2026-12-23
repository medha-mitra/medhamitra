-- 0008_api_grants.sql: lets the website (Supabase Data API) reach the tables.
--
-- WHY: Supabase projects created after 30 May 2026 no longer give the API roles (anon, authenticated)
-- automatic permission on new tables ("Automatically expose new tables" is off by default).
-- Without these GRANTs every request fails with "permission denied for table profiles" (code 42501),
-- so after a successful log-in the site cannot read the person's profile and shows Log in / Sign up.
--
-- SAFE: changes no tables and no rows. Row Level Security (0003_rls.sql) still decides WHICH rows each
-- person may see or change; these grants only open the door for RLS to do its job.
-- Run once in the SQL Editor, after 0001–0007. Safe to run again.

grant usage on schema public to anon, authenticated, service_role;

-- Visitors (not signed in): read the public catalogue. RLS shows only published tests, etc.
grant select on settings, categories, subcategories, tests, test_questions,
                questions, question_options, question_translations, option_translations
  to anon;

-- Signed-in people: RLS limits each table (own profile/attempts/payments; admin-only writes).
grant select, insert, update, delete on
  profiles, settings, categories, subcategories, tests, test_questions,
  questions, question_options, question_translations, option_translations, question_keys,
  attempts, payments, purchases, bookmarks, question_reports, publish_log, audit_log
  to authenticated;

-- Saved answers: readable WITHOUT the is_correct column (kept server-side, as in 0003).
revoke all on attempt_answers from anon, authenticated;
grant select (attempt_id, question_id, selected_option_ids, marked_for_review, updated_at) on attempt_answers to authenticated;

-- Answer keys are never readable by visitors.
revoke all on question_keys from anon;

-- Server-side code using the secret key (payment webhook later) gets full access.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Functions used inside the RLS rules must be callable by the roles the rules run as.
grant execute on function is_admin(), can_read_question(uuid) to anon, authenticated;
grant execute on function can_attempt(uuid), start_attempt(uuid, content_lang),
  save_answer(uuid, uuid, uuid[], boolean, int), submit_attempt(uuid), attempt_review(uuid),
  leaderboard(uuid, int), publish_question_tags(), my_wrong_questions(), ensure_my_profile()
  to authenticated;

-- Check 1: should list profiles with SELECT for authenticated (and many more rows).
select table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'authenticated' and table_name = 'profiles'
order by privilege_type;
