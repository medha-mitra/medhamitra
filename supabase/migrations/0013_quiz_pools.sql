-- 0013_quiz_pools.sql: what the Quiz (cricket ball), Kids quiz (beach ball) and Today's quiz need.
--
-- Fixes: the Quiz and Kids quiz open with no questions, because the database function the website
-- calls to load them (quiz_pool) does not exist. These objects are the quiz part of 0011_live_data.sql,
-- copied exactly, WITHOUT 0011's other changes (no trial dates, settings, tests or log-in changes).
--
-- Safe:
--   - run it more than once, and before or after 0011 (everything is "if not exists" / "or replace");
--   - it drops no table, deletes no row, and adds no column (questions.quiz_pools must already exist);
--   - it only fills quiz_pools on questions whose quiz_pools is still empty ('{}'), so any
--     question an admin has already put in (or taken out of) a quiz keeps that choice.
--
-- Run AFTER 0001–0010 and after questions.quiz_pools was added.

begin;

-- 0. Stop with a clear message if the column this file relies on is missing.
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'questions' and column_name = 'quiz_pools') then
    raise exception 'questions.quiz_pools is missing. Run first: alter table public.questions add column if not exists quiz_pools text[] not null default ''{}'';';
  end if;
end $$;

-- 1. First fill of the three quizzes (only questions not in any quiz yet), the same rule as 0011:
--    the Kids category's questions → Kids quiz;
--    single-answer / true-false questions used in a published test → Today's quiz and the Quiz.
update public.questions q set quiz_pools = array['kids']
  from public.categories c
 where c.id = q.category_id and c.slug = 'kids' and q.quiz_pools = '{}';

update public.questions q set quiz_pools = array['today', 'quiz']
 where q.quiz_pools = '{}' and q.type in ('single', 'truefalse')
   and not exists (select 1 from public.categories c where c.id = q.category_id and c.slug = 'kids')
   and exists (select 1 from public.test_questions tq join public.tests t on t.id = tq.test_id
                where tq.question_id = q.id and t.status = 'published');

-- 2. Which quiz questions each signed-in student has answered (Today's quiz never repeats one).
create table if not exists public.quiz_answers (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  pool        text not null check (pool in ('today', 'quiz', 'kids')),
  is_correct  boolean not null,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id, pool)
);
alter table public.quiz_answers enable row level security;
drop policy if exists quiz_answers_own on public.quiz_answers;
create policy quiz_answers_own on public.quiz_answers for all
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.quiz_answers to authenticated;
grant all on public.quiz_answers to service_role;

-- 3. One question as the website uses it. p_keys = include the right answers and explanation.
create or replace function public.question_json(q public.questions, p_keys boolean) returns jsonb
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

-- 4. The questions of one quiz ('today', 'quiz' or 'kids'), with answers (the quizzes show them).
--    Open to everyone, signed in or not. Today's quiz leaves out questions this student already answered.
create or replace function public.quiz_pool(p_pool text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(question_json(q, true) order by q.created_at, q.id), '[]')
    from questions q
   where p_pool = any (q.quiz_pools)
     and (p_pool <> 'today' or auth.uid() is null or not exists (
          select 1 from quiz_answers a where a.user_id = auth.uid() and a.question_id = q.id and a.pool = 'today'));
$$;

-- 5. Permissions (new Supabase projects grant nothing by default).
--    Visitors and students may call quiz_pool; question_json is only used inside the server.
revoke execute on function public.question_json(public.questions, boolean) from public, anon, authenticated;
grant  execute on function public.quiz_pool(text) to anon, authenticated;
grant  execute on function public.question_json(public.questions, boolean), public.quiz_pool(text) to service_role;

commit;

-- Tell the Supabase API about the new function and table straight away.
notify pgrst, 'reload schema';
