-- 0011_live_data.sql: everything the website saves now lives in this database.
-- Run AFTER 0001–0010. Safe to run twice.
--
-- What it does
--  1. Free trial: 7 days for everyone (new sign-ups, and existing trials are cut to 7 days after sign-up).
--  2. Adds the columns the admin screens save: site name, maintenance mode, leaderboards on/off,
--     category picture, test subject / difficulty / rating, and which quizzes a question is in.
--  3. Quiz pools: Today's quiz, Quiz and Kids quiz read their questions (with answers) from here.
--     Signed-in students never get a Today's quiz question they have already answered.
--  4. Tests: a student gets a test's questions only when allowed to take it (trial, privileged,
--     free or bought), and the server marks the submitted answers. The answer key never reaches
--     the browser before the test is submitted.
--  5. Admin: user list with e-mail addresses.

begin;

-- ------------------------------------------------------------------ 1. 7-day trial
alter table settings alter column trial_days set default 7;
update settings set trial_days = 7 where trial_days <> 7;
-- Everyone's trial now ends 7 days after they signed up (privileged logins don't need a trial).
update profiles set trial_ends_at = created_at + interval '7 days'
 where not is_privileged and trial_ends_at > created_at + interval '7 days';

-- ------------------------------------------------------------------ 2. columns the admin screens save
alter table settings add column if not exists platform_name     text    not null default 'Medha Mitra';
alter table settings add column if not exists maintenance_mode  boolean not null default false;
alter table settings add column if not exists show_leaderboards boolean not null default true;
update settings set platform_name = 'Medha Mitra' where platform_name is distinct from 'Medha Mitra' and platform_name ilike '%mitra medha%';

alter table categories add column if not exists image_url text;
update categories set icon = 'puzzle' where slug = 'kids' and icon = 'smile';

alter table tests add column if not exists subject    text not null default 'General';
alter table tests add column if not exists difficulty text not null default 'medium';
alter table tests add column if not exists rating     numeric(2,1) not null default 0;
do $$ begin
  alter table tests add constraint tests_difficulty_check check (difficulty in ('easy', 'medium', 'hard'));
exception when duplicate_object then null; end $$;

-- ------------------------------------------------------------------ 3. quiz pools
-- 'today' = Today's quiz, 'quiz' = the Quiz, 'kids' = the Kids quiz.
alter table questions add column if not exists quiz_pools text[] not null default '{}';
-- Start-up: kids questions feed the Kids quiz; single-answer questions in published tests feed the other two.
update questions q set quiz_pools = array['kids']
  from categories c where c.id = q.category_id and c.slug = 'kids' and q.quiz_pools = '{}';
update questions q set quiz_pools = array['today', 'quiz']
 where q.quiz_pools = '{}' and q.type in ('single', 'truefalse')
   and not exists (select 1 from categories c where c.id = q.category_id and c.slug = 'kids')
   and exists (select 1 from test_questions tq join tests t on t.id = tq.test_id where tq.question_id = q.id and t.status = 'published');

-- Which quiz questions each signed-in student has answered.
create table if not exists quiz_answers (
  user_id     uuid not null references profiles (id) on delete cascade,
  question_id uuid not null references questions (id) on delete cascade,
  pool        text not null check (pool in ('today', 'quiz', 'kids')),
  is_correct  boolean not null,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id, pool)
);
alter table quiz_answers enable row level security;
drop policy if exists quiz_answers_own on quiz_answers;
create policy quiz_answers_own on quiz_answers for all using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid());
grant select, insert, update, delete on quiz_answers to authenticated;
grant all on quiz_answers to service_role;

-- One question as the website uses it. p_keys = include the right answers and explanation.
create or replace function question_json(q questions, p_keys boolean) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', q.id, 'category_id', q.category_id, 'type', q.type, 'text', q.text, 'extras', q.extras,
    'draft_subcategory', (select s.name from subcategories s where s.id = q.draft_subcategory_id),
    'pub_subcategory',   (select s.name from subcategories s where s.id = q.pub_subcategory_id),
    'draft_level', q.draft_level, 'pub_level', q.pub_level, 'quiz_pools', q.quiz_pools, 'created_at', q.created_at,
    'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text) order by o.position)
                           from question_options o where o.question_id = q.id), '[]'),
    'te', (select jsonb_build_object('text', t.text, 'extras', t.extras,
             'options', coalesce((select jsonb_agg(ot.text order by o.position) from question_options o
                                   join option_translations ot on ot.option_id = o.id and ot.lang = 'te'
                                  where o.question_id = q.id), '[]'))
             from question_translations t where t.question_id = q.id and t.lang = 'te'),
    'correct',     case when p_keys then (select to_jsonb(k.correct_option_ids) from question_keys k where k.question_id = q.id) end,
    'explanation', case when p_keys then (select k.explanation from question_keys k where k.question_id = q.id) end
  );
$$;

-- The questions of one quiz, with answers (the quiz shows them). Open to everyone, signed in or not.
-- Today's quiz leaves out questions this student already answered.
create or replace function quiz_pool(p_pool text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(question_json(q, true) order by q.created_at, q.id), '[]')
    from questions q
   where p_pool = any (q.quiz_pools)
     and (p_pool <> 'today' or auth.uid() is null or not exists (
          select 1 from quiz_answers a where a.user_id = auth.uid() and a.question_id = q.id and a.pool = 'today'));
$$;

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

-- Sign-up check (the "Before User Created" hook from 0009), now also obeying
-- Admin > Settings > "Allow new registrations".
create or replace function public.hook_google_signin_only(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  provider text := coalesce(event -> 'user' -> 'app_metadata' ->> 'provider', '');
begin
  if provider = 'google' then
    return jsonb_build_object('error', jsonb_build_object('message', 'You are not an authorized user. Please sign up first.', 'http_code', 403));
  end if;
  if not coalesce((select registrations_open from public.settings limit 1), true) then
    return jsonb_build_object('error', jsonb_build_object('message', 'New sign-ups are closed for now. Please try again later.', 'http_code', 403));
  end if;
  return '{}'::jsonb;
end $$;
grant select on public.settings to supabase_auth_admin;
grant execute on function public.hook_google_signin_only(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_google_signin_only(jsonb) from authenticated, anon, public;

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

-- ------------------------------------------------------------------ grants (new projects grant nothing by default)
revoke execute on function question_json(questions, boolean) from public, anon, authenticated;
grant execute on function quiz_pool(text), site_stats() to anon, authenticated;
grant execute on function test_paper(uuid), record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang),
                          my_papers(), admin_users(), can_read_question(uuid) to authenticated;
revoke execute on function test_paper(uuid), record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang),
                           my_papers(), admin_users() from public, anon;
grant execute on all functions in schema public to service_role;

commit;
