-- Medha Mitra: server-side rules. Students never write attempts or scores directly;
-- they call these functions, which check access, own the timer and do the marking.

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and status = 'active');
$$;

-- New sign-up: create the profile and start the trial.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, trial_ends_at)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
          now() + make_interval(days => (select trial_days from settings)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Students may edit their own name, city, phone, exam and language, nothing else.
create or replace function protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role; new.status := old.status; new.trial_ends_at := old.trial_ends_at;
    new.is_privileged := old.is_privileged; new.login_id := old.login_id;
  end if;
  return new;
end $$;
create trigger profiles_protect before update on profiles
  for each row execute function protect_profile_fields();

-- The access rule, in one place (mirrors src/lib/access.ts).
create or replace function can_attempt(p_test uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from tests t, profiles p
    where t.id = p_test and p.id = auth.uid() and p.status = 'active'
      and (p.role = 'admin' or (t.status = 'published' and (
            p.is_privileged                         -- lifetime logins
         or t.price_inr = 0                          -- free tests: always unlimited
         or p.trial_ends_at > now()                  -- 30-day trial: everything
         or exists (select 1 from purchases pu where pu.user_id = p.id and pu.test_id = t.id))))
  );
$$;

-- Start a test, or return the unfinished attempt so the student resumes it.
-- Time allowed = settings.test_minutes (10), the same for every test and every student.
create or replace function start_attempt(p_test uuid, p_lang content_lang default 'en') returns attempts
language plpgsql security definer set search_path = public as $$
declare a attempts; n int;
begin
  if not can_attempt(p_test) then raise exception 'not_allowed' using errcode = '42501'; end if;

  select * into a from attempts where user_id = auth.uid() and test_id = p_test and status = 'in_progress';
  if found then
    if a.deadline_at > now() then return a; end if;
    perform score_attempt(a.id, true);              -- time ran out while away
  end if;

  select count(*) into n from test_questions where test_id = p_test;
  if n = 0 then raise exception 'test_has_no_questions'; end if;
  insert into attempts (user_id, test_id, language, deadline_at)
  values (auth.uid(), p_test, p_lang, now() + make_interval(mins => (select test_minutes from settings)))
  returning * into a;
  update profiles set last_active_at = now() where id = auth.uid();
  return a;
end $$;

-- Save one answer as the student goes. Called on every change, so a refresh loses nothing.
create or replace function save_answer(p_attempt uuid, p_question uuid, p_options uuid[], p_marked boolean default false, p_position int default null)
returns void language plpgsql security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt and user_id = auth.uid();
  if not found or a.status <> 'in_progress' then raise exception 'attempt_closed'; end if;
  if now() > a.deadline_at + interval '5 seconds' then raise exception 'time_up'; end if;
  if not exists (select 1 from test_questions where test_id = a.test_id and question_id = p_question) then raise exception 'question_not_in_test'; end if;
  if exists (select 1 from unnest(p_options) o where o not in (select id from question_options where question_id = p_question)) then raise exception 'bad_option'; end if;

  insert into attempt_answers (attempt_id, question_id, selected_option_ids, marked_for_review)
  values (p_attempt, p_question, coalesce(p_options, '{}'), p_marked)
  on conflict (attempt_id, question_id) do update
    set selected_option_ids = excluded.selected_option_ids, marked_for_review = excluded.marked_for_review, updated_at = now();
  if p_position is not null then update attempts set last_position = p_position where id = p_attempt; end if;
end $$;

-- Marking. No negative marking: a wrong answer scores zero.
create or replace function score_attempt(p_attempt uuid, p_auto boolean) returns attempts
language plpgsql security definer set search_path = public as $$
declare a attempts; t tests; n int; c int; w int;
begin
  select * into a from attempts where id = p_attempt for update;
  if a.status <> 'in_progress' then return a; end if;
  select * into t from tests where id = a.test_id;

  update attempt_answers aa
     set is_correct = (aa.selected_option_ids <@ k.correct_option_ids and aa.selected_option_ids @> k.correct_option_ids)
    from question_keys k
   where aa.attempt_id = p_attempt and k.question_id = aa.question_id and cardinality(aa.selected_option_ids) > 0;

  select count(*) into n from test_questions where test_id = a.test_id;
  select count(*) filter (where is_correct), count(*) filter (where is_correct = false) into c, w
    from attempt_answers where attempt_id = p_attempt;

  update attempts set
    status = case when p_auto then 'auto_submitted' else 'submitted' end::attempt_status,
    submitted_at = least(now(), a.deadline_at),
    score = c * t.marks_per_question, max_score = n * t.marks_per_question,
    correct_count = c, incorrect_count = w,
    time_taken_sec = extract(epoch from least(now(), a.deadline_at) - a.started_at)::int
  where id = p_attempt returning * into a;
  return a;
end $$;
-- Internal: only start_attempt and submit_attempt may call this.
revoke all on function score_attempt(uuid, boolean) from public, anon, authenticated;

create or replace function submit_attempt(p_attempt uuid) returns attempts
language plpgsql security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  return score_attempt(p_attempt, now() >= a.deadline_at);
end $$;

-- Answer review for a finished attempt: the only way a student receives correct answers.
-- Explanations are included only while settings.show_explanations is on.
create or replace function attempt_review(p_attempt uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a attempts; show boolean;
begin
  select * into a from attempts where id = p_attempt and (user_id = auth.uid() or is_admin());
  if not found or a.status = 'in_progress' then raise exception 'not_available'; end if;
  select show_explanations or is_admin() into show from settings;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'question_id', tq.question_id, 'position', tq.position,
      'selected', coalesce(aa.selected_option_ids, '{}'), 'is_correct', aa.is_correct,
      'correct', k.correct_option_ids,
      'explanation', case when show then k.explanation end) order by tq.position), '[]')
    from test_questions tq
    join question_keys k on k.question_id = tq.question_id
    left join attempt_answers aa on aa.attempt_id = a.id and aa.question_id = tq.question_id
    where tq.test_id = a.test_id);
end $$;

-- Leaderboard: each student's best finished attempt, by score then time.
create or replace function leaderboard(p_test uuid, p_limit int default 10)
returns table (rank bigint, user_id uuid, full_name text, city text, score numeric, max_score numeric, time_taken_sec int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with best as (
    select distinct on (a.user_id) a.user_id, a.score, a.max_score, a.time_taken_sec
    from attempts a where a.test_id = p_test and a.status <> 'in_progress'
    order by a.user_id, a.score desc, a.time_taken_sec
  ), ranked as (
    select rank() over (order by b.score desc, b.time_taken_sec) as rank, b.* from best b
  )
  select r.rank, r.user_id, p.full_name, p.city, r.score, r.max_score, r.time_taken_sec, r.user_id = auth.uid()
  from ranked r join profiles p on p.id = r.user_id
  where r.rank <= p_limit or r.user_id = auth.uid()
  order by r.rank;
$$;

-- Publish: students now see every draft subcategory and level.
create or replace function publish_question_tags() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  update questions set pub_subcategory_id = draft_subcategory_id, pub_level = draft_level, updated_at = now()
   where draft_level <> pub_level or draft_subcategory_id is distinct from pub_subcategory_id;
  get diagnostics n = row_count;
  if n > 0 then
    insert into publish_log (published_by, question_count) values (auth.uid(), n);
    insert into audit_log (actor_id, action, entity, detail) values (auth.uid(), 'questions.publish_tags', 'questions', jsonb_build_object('count', n));
  end if;
  return n;
end $$;

-- Questions whose latest answer was wrong (the Revision page).
create or replace function my_wrong_questions() returns setof uuid
language sql stable security definer set search_path = public as $$
  select question_id from (
    select distinct on (aa.question_id) aa.question_id, aa.is_correct
    from attempt_answers aa join attempts a on a.id = aa.attempt_id
    where a.user_id = auth.uid() and a.status <> 'in_progress' and aa.is_correct is not null
    order by aa.question_id, a.submitted_at desc
  ) latest where not is_correct;
$$;
