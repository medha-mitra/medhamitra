-- Run any time to see that the database is set up. Every line should say ok.
select 'tables'      as item, case when count(*) >= 19 then 'ok' else 'MISSING: run 0001_schema.sql' end as status
  from information_schema.tables where table_schema = 'public'
union all
select 'functions', case when count(*) >= 10 then 'ok' else 'MISSING: run 0002_functions.sql' end
  from pg_proc where pronamespace = 'public'::regnamespace
   and proname in ('is_admin','handle_new_user','protect_profile_fields','can_attempt','start_attempt','save_answer',
                   'score_attempt','submit_attempt','attempt_review','leaderboard','publish_question_tags','my_wrong_questions')
union all
select 'row level security', case when bool_and(rowsecurity) then 'ok' else 'OFF on some tables: run 0003_rls.sql' end
  from pg_tables where schemaname = 'public'
union all
select 'sign-up trigger', case when count(*) = 1 then 'ok' else 'MISSING: run 0002_functions.sql' end
  from pg_trigger where tgname = 'on_auth_user_created'
union all
select 'website can read tables (API grants)', case when has_table_privilege('authenticated', 'public.profiles', 'select')
  then 'ok' else 'MISSING: run 0008_api_grants.sql (otherwise logged-in users show as logged out)' end
union all
select 'question management (0019)', case when to_regprocedure('public.start_paper(uuid,content_lang)') is not null
   and to_regclass('public.question_versions') is not null
  then 'ok' else 'MISSING: run 0019_question_management.sql' end
union all
select 'free trial length', trial_days || ' days' from settings
union all
select 'settings row', case when count(*) = 1 then 'ok' else 'MISSING: run 0001_schema.sql' end from settings
union all
select 'starter content', case when count(*) >= 10 then 'ok' else 'EMPTY: run 0004_seed.sql' end from categories
union all
select 'admin account', case when count(*) >= 1 then 'ok' else 'none yet: do step 3' end from profiles where role = 'admin'
union all
select 'privileged logins', case when count(*) = 10 then 'ok' else count(*) || ' of 10: do step 4' end from profiles where is_privileged;
