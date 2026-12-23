-- 0019_question_management.sql
-- Run AFTER 0001–0018 (0011 may be skipped if 0012–0014 were run). Safe to run more than once.
-- Deletes no question, test, attempt or payment.
--
--  1. Free trial: exactly 7 days from sign-up.
--  2. Questions: "Premium" flag, and when a question was put into Today's quiz.
--  3. A question's subcategory must belong to its category (checked by the database).
--  4. Languages: the server knows which questions exist in English and in Telugu.
--  5. Question versions and test sittings: a student who has started a test keeps the questions and
--     the answers they started with, even if an admin edits a question meanwhile.
--  6. Saving questions in one transaction, with checks and history; publishing / unpublishing a test.

begin;

-- ------------------------------------------------------------------ 1. 7-day trial
alter table public.settings alter column trial_days set default 7;
update public.settings set trial_days = 7 where trial_days = 30;
-- Trials given out under the old 30-day default now end 7 days after sign-up. Trials an admin extended
-- or ended by hand (any other end date), privileged logins and purchases are left alone.
update public.profiles set trial_ends_at = created_at + interval '7 days'
 where not is_privileged and trial_ends_at between created_at + interval '30 days' - interval '1 hour'
                                               and created_at + interval '30 days' + interval '1 hour';

-- ------------------------------------------------------------------ 2. premium flag, Today's quiz date
alter table public.questions add column if not exists is_premium  boolean not null default false;
alter table public.questions add column if not exists today_since timestamptz;
comment on column public.questions.is_premium  is 'Premium question: in quizzes only for students with an active trial, a purchase or a lifetime login.';
comment on column public.questions.today_since is 'When the question was put into Today''s quiz (kept by a trigger).';
create index if not exists questions_premium_idx on public.questions (id) where is_premium;

-- ------------------------------------------------------------------ 3. checks kept by the database
create or replace function public.questions_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if not (new.quiz_pools <@ array['today', 'quiz', 'kids']) then
    raise exception 'Unknown quiz type.' using errcode = '23514';
  end if;
  if new.draft_subcategory_id is not null
     and (tg_op = 'INSERT' or new.draft_subcategory_id is distinct from old.draft_subcategory_id or new.category_id <> old.category_id)
     and not exists (select 1 from subcategories s where s.id = new.draft_subcategory_id and s.category_id = new.category_id) then
    raise exception 'That subcategory does not belong to the chosen category.' using errcode = '23514';
  end if;
  if new.pub_subcategory_id is not null
     and (tg_op = 'INSERT' or new.pub_subcategory_id is distinct from old.pub_subcategory_id or new.category_id <> old.category_id)
     and not exists (select 1 from subcategories s where s.id = new.pub_subcategory_id and s.category_id = new.category_id) then
    raise exception 'That subcategory does not belong to the chosen category.' using errcode = '23514';
  end if;
  if 'today' = any (new.quiz_pools) then
    if tg_op = 'INSERT' then new.today_since := now();
    elsif not ('today' = any (old.quiz_pools)) then new.today_since := now();
    else new.today_since := old.today_since; end if;
  else new.today_since := null; end if;
  return new;
end $$;
drop trigger if exists questions_guard on public.questions;
create trigger questions_guard before insert or update on public.questions
  for each row execute function public.questions_guard();

-- published_at = when the test last went from draft to published (editing a live test doesn't move it).
create or replace function public.tests_published_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status <> 'published' then new.published_at := null;
  elsif tg_op = 'INSERT' then new.published_at := now();
  elsif old.status <> 'published' then new.published_at := now();
  else new.published_at := old.published_at; end if;
  return new;
end $$;
drop trigger if exists tests_published_at on public.tests;
create trigger tests_published_at before insert or update on public.tests
  for each row execute function public.tests_published_at();

-- ------------------------------------------------------------------ 4. languages
-- Written in Telugu = more Telugu letters than Latin ones (Telugu questions may contain "DNA" or "ISRO").
create or replace function public.is_telugu_text(p text) returns boolean
language sql immutable parallel safe as $$
  select length(regexp_replace(coalesce(p, ''), '[^ఀ-౿]', '', 'g')) > length(regexp_replace(coalesce(p, ''), '[^A-Za-z]', '', 'g'));
$$;

-- Is this question complete in p_lang? (Same rule as src/lib/lang.ts, inLanguage.)
create or replace function public.question_in_lang(p_question uuid, p_lang content_lang) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when is_telugu_text(q.text) then p_lang = 'te'
    when p_lang = 'en' then true
    else exists (
      select 1 from question_translations t
       where t.question_id = q.id and t.lang = 'te' and btrim(t.text) <> ''
         and (coalesce(q.extras ->> 'passage', '')   !~ '[A-Za-z]' or btrim(coalesce(t.extras ->> 'passage', '')) <> '')
         and (coalesce(q.extras ->> 'assertion', '') !~ '[A-Za-z]' or btrim(coalesce(t.extras ->> 'assertion', '')) <> '')
         and (coalesce(q.extras ->> 'reason', '')    !~ '[A-Za-z]' or btrim(coalesce(t.extras ->> 'reason', '')) <> '')
         and not exists (
           select 1 from jsonb_array_elements(coalesce(q.extras -> 'pairs', '[]')) with ordinality e(p, n)
            where (e.p ->> 'left'  ~ '[A-Za-z]' and btrim(coalesce(t.extras -> 'pairs' -> (n::int - 1) ->> 'left',  '')) = '')
               or (e.p ->> 'right' ~ '[A-Za-z]' and btrim(coalesce(t.extras -> 'pairs' -> (n::int - 1) ->> 'right', '')) = '')))
      and not exists (
        -- Every option needs Telugu, except ones without letters ("1947").
        select 1 from question_options o
          left join option_translations ot on ot.option_id = o.id and ot.lang = 'te'
         where o.question_id = q.id and o.text ~ '[A-Za-z]' and btrim(coalesce(ot.text, '')) = '')
  end
  from questions q where q.id = p_question;
$$;

-- The explanation in Telugu lives with the answer key, where students can't read it during a test.
alter table public.question_keys add column if not exists explanation_te text not null default '';

-- One question as the website uses it. p_keys = include the right answers and explanation.
-- New: premium, today_since; Telugu options always line up with the options ('' where one is missing).
create or replace function public.question_json(q questions, p_keys boolean) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', q.id, 'category_id', q.category_id, 'type', q.type, 'text', q.text, 'extras', q.extras,
    'draft_subcategory', (select s.name from subcategories s where s.id = q.draft_subcategory_id),
    'pub_subcategory',   (select s.name from subcategories s where s.id = q.pub_subcategory_id),
    'draft_level', q.draft_level, 'pub_level', q.pub_level, 'quiz_pools', q.quiz_pools, 'created_at', q.created_at,
    'is_premium', q.is_premium, 'today_since', q.today_since,
    'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text) order by o.position)
                           from question_options o where o.question_id = q.id), '[]'),
    'te', (select jsonb_build_object('text', t.text, 'extras', t.extras,
             'options', coalesce((select jsonb_agg(coalesce(ot.text, '') order by o.position) from question_options o
                                   left join option_translations ot on ot.option_id = o.id and ot.lang = 'te'
                                  where o.question_id = q.id), '[]'))
             from question_translations t where t.question_id = q.id and t.lang = 'te'),
    'correct',     case when p_keys then (select to_jsonb(k.correct_option_ids) from question_keys k where k.question_id = q.id) end,
    'explanation', case when p_keys then (select k.explanation from question_keys k where k.question_id = q.id) end,
    'explanation_te', case when p_keys then (select k.explanation_te from question_keys k where k.question_id = q.id) end
  );
$$;

-- Premium quiz questions follow the rules paid tests already follow: open during the trial, to students who
-- have bought something, to lifetime logins and to admins. (Mirrors hasPremiumAccess in src/lib/access.ts.)
create or replace function public.has_premium_access() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.status = 'active'
    and (p.role = 'admin' or p.is_privileged or p.trial_ends_at > now()
         or exists (select 1 from purchases pu where pu.user_id = p.id)));
$$;

create or replace function public.quiz_pool(p_pool text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(question_json(q, true) order by q.created_at, q.id), '[]')
    from questions q
   where p_pool = any (q.quiz_pools)
     and (not q.is_premium or (select has_premium_access()))
     and (p_pool <> 'today' or auth.uid() is null or not exists (
          select 1 from quiz_answers a where a.user_id = auth.uid() and a.question_id = q.id and a.pool = 'today'));
$$;

-- How many premium questions each quiz is holding back from this visitor (a number only).
create or replace function public.quiz_locked() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when has_premium_access() then '{"today":0,"quiz":0,"kids":0}'::jsonb else jsonb_build_object(
    'today', count(*) filter (where 'today' = any (quiz_pools)),
    'quiz',  count(*) filter (where 'quiz'  = any (quiz_pools)),
    'kids',  count(*) filter (where 'kids'  = any (quiz_pools))) end
  from questions where is_premium;
$$;

-- How many of a published test's questions exist in each language (shown before the test starts).
create or replace function public.test_language_counts() returns table (test_id uuid, en int, te int)
language sql stable security definer set search_path = public as $$
  select tq.test_id, count(*) filter (where question_in_lang(tq.question_id, 'en'))::int,
                     count(*) filter (where question_in_lang(tq.question_id, 'te'))::int
    from test_questions tq join tests t on t.id = tq.test_id
   where t.status = 'published' or is_admin()
   group by tq.test_id;
$$;

-- ------------------------------------------------------------------ 5. versions and sittings
-- One row per distinct wording + key of a question. Contains answer keys: students can never read it.
create table if not exists public.question_versions (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null,          -- no foreign key: the history outlives a deleted question
  digest      text not null,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  unique (question_id, digest)
);
-- A started test: which question versions, in which order, in which language.
create table if not exists public.test_sittings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  test_id     uuid not null references public.tests (id) on delete cascade,
  language    content_lang not null,
  version_ids uuid[] not null,
  marks_per_question numeric(4,2) not null,
  started_at  timestamptz not null default now(),
  attempt_id  uuid references public.attempts (id) on delete cascade
);
create index if not exists test_sittings_user_idx    on public.test_sittings (user_id, started_at desc);
create index if not exists test_sittings_attempt_idx on public.test_sittings (attempt_id);
alter table public.question_versions enable row level security;
alter table public.test_sittings     enable row level security;
revoke all on public.question_versions, public.test_sittings from public, anon, authenticated;
grant select on public.question_versions, public.test_sittings to authenticated;   -- rows: admins only, below
grant all on public.question_versions, public.test_sittings to service_role;
drop policy if exists question_versions_admin on public.question_versions;
create policy question_versions_admin on public.question_versions for select using (is_admin());
drop policy if exists test_sittings_admin on public.test_sittings;
create policy test_sittings_admin on public.test_sittings for select using (is_admin());

-- Remember the question as it is now; returns the version's id (the same id while nothing changed).
create or replace function public.keep_question_version(p_question uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare j jsonb; d text; v uuid;
begin
  select question_json(q, true) into j from questions q where q.id = p_question;
  if j is null then return null; end if;
  d := md5(jsonb_build_object('type', j -> 'type', 'text', j -> 'text', 'extras', j -> 'extras', 'options', j -> 'options',
                              'te', j -> 'te', 'correct', j -> 'correct', 'explanation', j -> 'explanation', 'explanation_te', j -> 'explanation_te')::text);
  insert into question_versions (question_id, digest, data) values (p_question, d, j)
  on conflict (question_id, digest) do nothing returning id into v;
  if v is null then select id into v from question_versions where question_id = p_question and digest = d; end if;
  return v;
end $$;
revoke execute on function public.keep_question_version(uuid) from public, anon, authenticated;

-- The questions of a sitting, without answers.
create or replace function public.sitting_json(s test_sittings) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('sitting_id', s.id, 'test_id', s.test_id, 'language', s.language, 'started_at', s.started_at, 'done', s.attempt_id is not null,
    'questions', (select coalesce(jsonb_agg((v.data - 'correct' - 'explanation' - 'explanation_te') order by x.n), '[]')
                    from unnest(s.version_ids) with ordinality x(id, n) join question_versions v on v.id = x.id));
$$;
revoke execute on function public.sitting_json(test_sittings) from public, anon, authenticated;

-- Start a test in one language. Only questions that exist in that language are used.
create or replace function public.start_paper(p_test uuid, p_lang content_lang) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s test_sittings; ids uuid[];
begin
  if not can_attempt(p_test) then raise exception 'no_access' using errcode = '42501'; end if;
  select array_agg(keep_question_version(x.question_id) order by x.position) into ids
    from (select tq.question_id, tq.position from test_questions tq
           where tq.test_id = p_test and question_in_lang(tq.question_id, p_lang) order by tq.position) x;
  if ids is null then raise exception 'language_unavailable' using errcode = '22023'; end if;
  delete from test_sittings where user_id = auth.uid() and attempt_id is null and started_at < now() - interval '30 days';
  insert into test_sittings (user_id, test_id, language, version_ids, marks_per_question)
  values (auth.uid(), p_test, p_lang, ids, (select marks_per_question from tests where id = p_test)) returning * into s;
  return sitting_json(s);
end $$;

create or replace function public.test_has_lang(p_test uuid, p_lang content_lang) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from test_questions tq where tq.test_id = p_test and question_in_lang(tq.question_id, p_lang));
$$;
revoke execute on function public.test_has_lang(uuid, content_lang) from public, anon, authenticated;

-- The older start_attempt() goes by the same language rule.
create or replace function public.attempts_language() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not test_has_lang(new.test_id, new.language) then raise exception 'language_unavailable' using errcode = '22023'; end if;
  return new;
end $$;
drop trigger if exists attempts_language on public.attempts;
create trigger attempts_language before insert on public.attempts
  for each row when (new.status = 'in_progress') execute function public.attempts_language();

-- The same questions again, after a refresh.
create or replace function public.resume_paper(p_sitting uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select sitting_json(s) from test_sittings s where s.id = p_sitting and s.user_id = auth.uid();
$$;

-- Bookmarks and reports: also for questions of a test this student has started (a report sent during a
-- first attempt used to be refused, because the attempt is only saved at the end).
create or replace function public.can_read_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin()
      or exists (select 1 from attempts a join test_questions tq on tq.test_id = a.test_id
                  where a.user_id = auth.uid() and tq.question_id = p_question)
      or exists (select 1 from test_sittings s join question_versions v on v.id = any (s.version_ids)
                  where s.user_id = auth.uid() and v.question_id = p_question)
      or exists (select 1 from questions q where q.id = p_question and cardinality(q.quiz_pools) > 0
                    and (not q.is_premium or has_premium_access()));
$$;

-- Save and mark a finished test. With p_sitting, it is marked against the version the student started.
drop function if exists public.record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang);
create or replace function public.record_attempt(p_test uuid, p_answers jsonb, p_marked uuid[], p_started timestamptz,
                                          p_time_taken int, p_auto boolean, p_lang content_lang default 'en', p_sitting uuid default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare t tests; s settings; sit test_sittings; att attempts; marks numeric; n_correct int := 0; n_wrong int := 0; n_total int := 0; show boolean;
begin
  select * into t from tests where id = p_test;
  select * into s from settings;
  show := s.show_explanations or is_admin();
  if p_sitting is not null then
    -- "for update": two quick submits can't both be saved.
    select * into sit from test_sittings where id = p_sitting and user_id = auth.uid() and test_id = p_test for update;
    if not found then raise exception 'no_access' using errcode = '42501'; end if;
    if not exists (select 1 from profiles where id = auth.uid() and status = 'active') then raise exception 'no_access' using errcode = '42501'; end if;
    if sit.attempt_id is not null then
      select * into att from attempts where id = sit.attempt_id;
    end if;
    p_lang := sit.language; p_started := sit.started_at; marks := sit.marks_per_question;
  else
    if not can_attempt(p_test) then raise exception 'no_access' using errcode = '42501'; end if;
    if not test_has_lang(p_test, p_lang) then raise exception 'language_unavailable' using errcode = '22023'; end if;
    marks := t.marks_per_question;
  end if;

  if att.id is null then
    insert into attempts (user_id, test_id, status, language, started_at, deadline_at, submitted_at, time_taken_sec)
    values (auth.uid(), p_test, case when p_auto then 'auto_submitted' else 'submitted' end::attempt_status, p_lang,
            least(coalesce(p_started, now()), now()), coalesce(p_started, now()) + make_interval(mins => s.test_minutes),
            now(), greatest(0, coalesce(p_time_taken, 0)))
    returning * into att;

    insert into attempt_answers (attempt_id, question_id, selected_option_ids, marked_for_review, is_correct)
    select att.id, k.question_id, sel.ids, k.question_id = any (coalesce(p_marked, '{}')),
           case when cardinality(sel.ids) = 0 then null else (sel.ids @> k.ok and k.ok @> sel.ids) end
      from (select v.question_id, array(select jsonb_array_elements_text(v.data -> 'correct'))::uuid[] as ok
              from question_versions v join questions q on q.id = v.question_id where sit.id is not null and v.id = any (sit.version_ids)
            union all
            select tq.question_id, qk.correct_option_ids
              from test_questions tq join question_keys qk on qk.question_id = tq.question_id where sit.id is null and tq.test_id = p_test) k
      cross join lateral (select coalesce(array(select jsonb_array_elements_text(p_answers -> k.question_id::text))::uuid[], '{}') as ids) sel;

    select count(*) filter (where is_correct), count(*) filter (where is_correct = false), count(*)
      into n_correct, n_wrong, n_total from attempt_answers where attempt_id = att.id;
    update attempts set score = n_correct * marks, max_score = n_total * marks, correct_count = n_correct, incorrect_count = n_wrong
     where id = att.id returning * into att;
    if sit.id is not null then update test_sittings set attempt_id = att.id where id = sit.id; end if;
  end if;

  return jsonb_build_object('attempt_id', att.id, 'submitted_at', att.submitted_at, 'score', att.score, 'max_score', att.max_score,
    'correct_count', att.correct_count, 'incorrect_count', att.incorrect_count,
    'review', case when sit.id is not null then
        (select coalesce(jsonb_agg(jsonb_build_object('question_id', v.question_id, 'correct', v.data -> 'correct',
                 'explanation', case when show then v.data ->> 'explanation' else '' end,
                 'explanation_te', case when show then v.data ->> 'explanation_te' else '' end)), '[]')
           from question_versions v where v.id = any (sit.version_ids))
      else
        (select coalesce(jsonb_agg(jsonb_build_object('question_id', k.question_id, 'correct', k.correct_option_ids,
                 'explanation', case when show then k.explanation else '' end,
                 'explanation_te', case when show then k.explanation_te else '' end)), '[]')
           from test_questions tq join question_keys k on k.question_id = tq.question_id where tq.test_id = p_test) end);
end $$;

-- The questions exactly as they were in a finished attempt, with answers. Null for attempts made before 0019.
create or replace function public.attempt_paper(p_attempt uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select (select jsonb_agg(case when (select show_explanations from settings) or is_admin() then v.data else v.data || '{"explanation":"","explanation_te":""}' end order by x.n)
            from unnest(s.version_ids) with ordinality x(id, n) join question_versions v on v.id = x.id)
    from test_sittings s join attempts a on a.id = s.attempt_id
   where a.id = p_attempt and a.status <> 'in_progress' and (a.user_id = auth.uid() or is_admin());
$$;

-- ------------------------------------------------------------------ 6. admin saves
-- Create or update questions with their options, answer key and Telugu, all or nothing.
-- p_rows = [{question: {...}, options: [...], key: {...}, te: {question: {...}, options: [...]} | null}, ...]
create or replace function public.admin_save_questions(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; q jsonb; old questions; cur questions; qid uuid; v_old uuid; v_new uuid; opt_ids uuid[]; ok uuid[]; changed text[];
        n_new int := 0; n_upd int := 0;
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    q := r -> 'question'; qid := (q ->> 'id')::uuid;
    if btrim(coalesce(q ->> 'text', '')) = '' then raise exception 'Write the question text first.' using errcode = '23514'; end if;
    if not exists (select 1 from categories where id = (q ->> 'category_id')::uuid) then raise exception 'That category no longer exists.' using errcode = '23503'; end if;
    if jsonb_array_length(coalesce(r -> 'options', '[]')) not between 1 and 6 then raise exception 'A question needs between 1 and 6 options.' using errcode = '23514'; end if;
    if exists (select 1 from jsonb_array_elements(r -> 'options') o where btrim(coalesce(o ->> 'text', '')) = '') then
      raise exception 'Every option needs text.' using errcode = '23514'; end if;
    opt_ids := array(select (o ->> 'id')::uuid from jsonb_array_elements(r -> 'options') o);
    ok := array(select jsonb_array_elements_text(r -> 'key' -> 'correct_option_ids'))::uuid[];
    if cardinality(ok) = 0 or not (ok <@ opt_ids) then raise exception 'Mark the correct answer.' using errcode = '23514'; end if;
    if q ->> 'type' <> 'multiple' and cardinality(ok) <> 1 then raise exception 'This question type has exactly one correct answer.' using errcode = '23514'; end if;

    select * into old from questions where id = qid for update;
    if old.id is not null then v_old := keep_question_version(qid); end if;

    insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level, quiz_pools, is_premium, created_by, created_at, updated_at)
    values (qid, (q ->> 'category_id')::uuid, (q ->> 'type')::question_type, q ->> 'text', coalesce(q -> 'extras', '{}'),
            (q ->> 'draft_subcategory_id')::uuid, (q ->> 'draft_level')::question_level, (q ->> 'pub_subcategory_id')::uuid, (q ->> 'pub_level')::question_level,
            array(select distinct jsonb_array_elements_text(coalesce(q -> 'quiz_pools', '[]'))), coalesce((q ->> 'is_premium')::boolean, false),
            auth.uid(), coalesce((q ->> 'created_at')::timestamptz, now()), now())
    on conflict (id) do update set category_id = excluded.category_id, type = excluded.type, text = excluded.text, extras = excluded.extras,
      draft_subcategory_id = excluded.draft_subcategory_id, draft_level = excluded.draft_level, pub_subcategory_id = excluded.pub_subcategory_id,
      pub_level = excluded.pub_level, quiz_pools = excluded.quiz_pools, is_premium = excluded.is_premium, updated_at = now()
    returning * into cur;

    -- The option set is written again as a whole, keeping the option ids (their Telugu goes and comes back with them).
    delete from question_options where question_id = qid;
    insert into question_options (id, question_id, position, text)
      select (o ->> 'id')::uuid, qid, n - 1, o ->> 'text' from jsonb_array_elements(r -> 'options') with ordinality x(o, n);
    insert into question_keys (question_id, correct_option_ids, explanation, explanation_te)
      values (qid, ok, coalesce(r -> 'key' ->> 'explanation', ''), coalesce(r -> 'key' ->> 'explanation_te', ''))
      on conflict (question_id) do update set correct_option_ids = excluded.correct_option_ids, explanation = excluded.explanation, explanation_te = excluded.explanation_te;
    delete from question_translations where question_id = qid and lang = 'te';
    if btrim(coalesce(r -> 'te' -> 'question' ->> 'text', '')) <> '' then
      insert into question_translations (question_id, lang, text, extras)
        values (qid, 'te', r -> 'te' -> 'question' ->> 'text', coalesce(r -> 'te' -> 'question' -> 'extras', '{}'));
      insert into option_translations (option_id, lang, text)
        select (o ->> 'option_id')::uuid, 'te', o ->> 'text' from jsonb_array_elements(coalesce(r -> 'te' -> 'options', '[]')) o
         where btrim(coalesce(o ->> 'text', '')) <> '' and (o ->> 'option_id')::uuid = any (opt_ids);
    end if;

    if old.id is null then n_new := n_new + 1;
    else
      n_upd := n_upd + 1;
      v_new := keep_question_version(qid);
      changed := array_remove(array[
        case when v_new <> v_old then 'content' end,
        case when old.category_id <> cur.category_id then 'category' end,
        case when old.draft_subcategory_id is distinct from cur.draft_subcategory_id then 'subcategory' end,
        case when old.draft_level <> cur.draft_level then 'level' end,
        case when not (old.quiz_pools @> cur.quiz_pools and cur.quiz_pools @> old.quiz_pools) then 'quizzes' end,
        case when old.is_premium <> cur.is_premium then 'premium' end], null);
      if cardinality(changed) > 0 then
        insert into audit_log (actor_id, action, entity, entity_id, detail)
        values (auth.uid(), 'question.update', 'question', qid::text, jsonb_build_object('changed', changed, 'from_version', v_old, 'to_version', v_new));
      end if;
    end if;
  end loop;
  if n_new > 0 then
    insert into audit_log (actor_id, action, entity, detail) values (auth.uid(), 'questions.create', 'questions', jsonb_build_object('count', n_new));
  end if;
  return jsonb_build_object('created', n_new, 'updated', n_upd);
end $$;

-- Replace a test's question list in one step, so a dropped connection can't leave a test empty.
create or replace function public.admin_set_test_questions(p_test uuid, p_questions uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  delete from test_questions where test_id = p_test;
  insert into test_questions (test_id, question_id, position)
    select p_test, x.id, x.n from unnest(p_questions) with ordinality x(id, n);
end $$;

-- Publish / unpublish. Repeating the call changes nothing.
create or replace function public.admin_set_test_status(p_test uuid, p_status test_status) returns test_status
language plpgsql security definer set search_path = public as $$
declare t tests;
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  select * into t from tests where id = p_test for update;
  if not found then raise exception 'That test no longer exists.' using errcode = 'P0002'; end if;
  if t.status = p_status then return t.status; end if;
  if p_status = 'published' and not exists (select 1 from test_questions where test_id = p_test) then
    raise exception 'Add at least one question before publishing.' using errcode = '23514'; end if;
  update tests set status = p_status where id = p_test;
  insert into audit_log (actor_id, action, entity, entity_id, detail)
  values (auth.uid(), case when p_status = 'published' then 'test.publish' else 'test.unpublish' end, 'test', p_test::text, jsonb_build_object('title', t.title));
  return p_status;
end $$;

-- ------------------------------------------------------------------ grants
revoke execute on function public.question_json(questions, boolean), public.question_in_lang(uuid, content_lang) from public, anon, authenticated;
revoke execute on function public.start_paper(uuid, content_lang), public.resume_paper(uuid), public.attempt_paper(uuid),
  public.record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang, uuid),
  public.admin_save_questions(jsonb), public.admin_set_test_questions(uuid, uuid[]), public.admin_set_test_status(uuid, test_status) from public, anon;
grant execute on function public.start_paper(uuid, content_lang), public.resume_paper(uuid), public.attempt_paper(uuid),
  public.record_attempt(uuid, jsonb, uuid[], timestamptz, int, boolean, content_lang, uuid),
  public.admin_save_questions(jsonb), public.admin_set_test_questions(uuid, uuid[]), public.admin_set_test_status(uuid, test_status) to authenticated;
grant execute on function public.quiz_pool(text), public.quiz_locked(), public.test_language_counts(), public.has_premium_access(), public.can_read_question(uuid) to anon, authenticated;
grant execute on all functions in schema public to service_role;

commit;

notify pgrst, 'reload schema';

-- Check: trial_days should be 7, and students_over_7_days counts only trials an admin extended by hand.
select (select trial_days from settings) as trial_days,
       (select count(*) from profiles where not is_privileged and trial_ends_at > created_at + interval '7 days 1 hour') as students_over_7_days,
       (select count(*) from questions where is_premium) as premium_questions;
