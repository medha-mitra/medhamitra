-- 0014_admin_and_tests.sql: the rest of 0011_live_data.sql that the live site needs, WITHOUT the parts
-- that change students' trials or log-in.
--
-- Fixes, on a project where 0011 was never run:
--   - Admin > Categories: "save categories: column image_url of categories does not exist"
--     (new / edited categories, and the questions and tests in them, never reach the database)
--   - Admin > Settings: "save settings: column platform_name does not exist"
--   - Tests: students can't open or submit a test (test_paper / record_attempt are missing)
--   - Results, revision and bookmarks pages (my_papers), bookmarking quiz questions (can_read_question)
--   - Admin > Users list with e-mails, and the overview counts (admin_users, site_stats)
--
-- NOT included from 0011 (left exactly as they are):
--   - section 1: trial length and students' trial end dates (change the trial in Admin > Settings instead)
--   - the update to the Google sign-in hook (0009's hook stays as it is)
--   - the tests columns and quiz parts (already done by 0012 and 0013)
--
-- Safe: only adds missing columns (with defaults) and creates or replaces functions. Drops no table,
-- deletes no row, changes no existing data. Safe to run more than once, and before or after 0011.

begin;

-- ------------------------------------------------------------------ columns the admin screens save
alter table public.settings add column if not exists platform_name     text    not null default 'Medha Mitra';
alter table public.settings add column if not exists maintenance_mode  boolean not null default false;
alter table public.settings add column if not exists show_leaderboards boolean not null default true;

alter table public.categories add column if not exists image_url text;

-- ------------------------------------------------------------------ 4. tests
-- The questions of a test the student may take (no answers).
create or replace function test_paper(p_test uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_attempt(p_test) then raise exception 'no_access' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(question_json(q, false) order by tq.position), '[]')
            from test_questions tq join questions q on q.id = tq.question_id where tq.test_id = p_test);
end $$;

-- Save and mark a finished test in one go. p_answers = {"<question id>": ["<option id>", ...]}.
-- Same marking as the website: all the right options = full marks, anything else = 0 (no negative marking).
create or replace function record_attempt(p_test uuid, p_answers jsonb, p_marked uuid[], p_started timestamptz,
                                          p_time_taken int, p_auto boolean, p_lang content_lang default 'en')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare t tests; s settings; att attempts; n_correct int := 0; n_wrong int := 0; n_total int := 0; show boolean;
begin
  if not can_attempt(p_test) then raise exception 'no_access' using errcode = '42501'; end if;
  select * into t from tests where id = p_test;
  select * into s from settings;
  insert into attempts (user_id, test_id, status, language, started_at, deadline_at, submitted_at, time_taken_sec)
  values (auth.uid(), p_test, case when p_auto then 'auto_submitted' else 'submitted' end::attempt_status, p_lang,
          least(coalesce(p_started, now()), now()), coalesce(p_started, now()) + make_interval(mins => s.test_minutes),
          now(), greatest(0, coalesce(p_time_taken, 0)))
  returning * into att;

  insert into attempt_answers (attempt_id, question_id, selected_option_ids, marked_for_review, is_correct)
  select att.id, tq.question_id, sel.ids, tq.question_id = any (coalesce(p_marked, '{}')),
         case when cardinality(sel.ids) = 0 then null
              else (sel.ids @> k.correct_option_ids and k.correct_option_ids @> sel.ids) end
    from test_questions tq
    join question_keys k on k.question_id = tq.question_id
    cross join lateral (select coalesce(array(select jsonb_array_elements_text(p_answers -> tq.question_id::text))::uuid[], '{}') as ids) sel
   where tq.test_id = p_test;

  select count(*) filter (where is_correct), count(*) filter (where is_correct = false), count(*)
    into n_correct, n_wrong, n_total from attempt_answers where attempt_id = att.id;
  update attempts set score = n_correct * t.marks_per_question, max_score = n_total * t.marks_per_question,
         correct_count = n_correct, incorrect_count = n_wrong
   where id = att.id returning * into att;

  show := s.show_explanations or is_admin();
  return jsonb_build_object('attempt_id', att.id, 'submitted_at', att.submitted_at, 'score', att.score,
    'review', (select coalesce(jsonb_agg(jsonb_build_object('question_id', k.question_id, 'correct', k.correct_option_ids,
                 'explanation', case when show then k.explanation else '' end)), '[]')
                 from test_questions tq join question_keys k on k.question_id = tq.question_id where tq.test_id = p_test));
end $$;

-- Everything a student needs for their results, revision and bookmarks pages:
-- the questions of tests they finished, with the right answers.
create or replace function my_papers() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(question_json(q, true)), '[]') from questions q
   where q.id in (select tq.question_id from test_questions tq
                   where tq.test_id in (select a.test_id from attempts a where a.user_id = auth.uid() and a.status <> 'in_progress'))
      or q.id in (select aa.question_id from attempt_answers aa join attempts a on a.id = aa.attempt_id
                   where a.user_id = auth.uid() and a.status <> 'in_progress');
$$;

-- Bookmarks and reports may also point at quiz questions now.
create or replace function can_read_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin()
      or exists (select 1 from attempts a join test_questions tq on tq.test_id = a.test_id
                  where a.user_id = auth.uid() and tq.question_id = p_question)
      or exists (select 1 from questions q where q.id = p_question and cardinality(q.quiz_pools) > 0);
$$;

-- ------------------------------------------------------------------ 5. admin
create or replace function admin_users() returns table (
  id uuid, email text, full_name text, role user_role, status account_status, city text, phone text, target_exam text,
  trial_ends_at timestamptz, is_privileged boolean, login_id text, created_at timestamptz, last_active_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  return query select p.id, u.email::text, p.full_name, p.role, p.status, p.city, p.phone, p.target_exam,
                      p.trial_ends_at, p.is_privileged, p.login_id, p.created_at, p.last_active_at
                 from profiles p join auth.users u on u.id = p.id order by p.created_at desc;
end $$;

-- Public figures for the home and About pages (counts only, nothing personal).
create or replace function site_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'students', (select count(*) from profiles where role = 'student'),
    'tests',    (select count(*) from tests where status = 'published'),
    'attempts', (select count(*) from attempts where status <> 'in_progress'));
$$;

-- ------------------------------------------------------------------ permissions (as in 0011)
grant execute on function site_stats() to anon, authenticated;
grant execute on function test_paper(uuid), record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang),
                          my_papers(), admin_users(), can_read_question(uuid) to authenticated;
revoke execute on function test_paper(uuid), record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang),
                           my_papers(), admin_users() from public, anon;
grant execute on function test_paper(uuid), record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang),
                          my_papers(), admin_users(), can_read_question(uuid), site_stats() to service_role;

commit;

-- Tell the Supabase API about the new columns and functions straight away.
notify pgrst, 'reload schema';
