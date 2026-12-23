-- Medha Mitra: who can read and write each table (row level security).
-- Anything without a policy is denied. The service role (payment webhook, PDF import) bypasses RLS.

alter table profiles              enable row level security;
alter table settings              enable row level security;
alter table categories            enable row level security;
alter table subcategories         enable row level security;
alter table questions             enable row level security;
alter table question_options      enable row level security;
alter table question_keys         enable row level security;
alter table question_translations enable row level security;
alter table option_translations   enable row level security;
alter table tests                 enable row level security;
alter table test_questions        enable row level security;
alter table attempts              enable row level security;
alter table attempt_answers       enable row level security;
alter table payments              enable row level security;
alter table purchases             enable row level security;
alter table bookmarks             enable row level security;
alter table question_reports      enable row level security;
alter table publish_log           enable row level security;
alter table audit_log             enable row level security;

-- A student may read a question only once they have an attempt on a test that contains it.
create or replace function can_read_question(p_question uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from attempts a join test_questions tq on tq.test_id = a.test_id
    where a.user_id = auth.uid() and tq.question_id = p_question);
$$;

-- Profiles
create policy profiles_read   on profiles for select using (id = auth.uid() or is_admin());
create policy profiles_update on profiles for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());

-- Public catalogue: anyone can browse, admins manage.
create policy settings_read   on settings      for select using (true);
create policy settings_admin  on settings      for update using (is_admin()) with check (is_admin());
create policy categories_read on categories    for select using (is_active or is_admin());
create policy categories_admin on categories   for all    using (is_admin()) with check (is_admin());
create policy subcats_read    on subcategories for select using (true);
create policy subcats_admin   on subcategories for all    using (is_admin()) with check (is_admin());
create policy tests_read      on tests         for select using (status = 'published' or is_admin());
create policy tests_admin     on tests         for all    using (is_admin()) with check (is_admin());
create policy tq_read         on test_questions for select using (is_admin() or exists (select 1 from tests t where t.id = test_id and t.status = 'published'));
create policy tq_admin        on test_questions for all    using (is_admin()) with check (is_admin());

-- Question text: only inside a test the student has started. Answer keys: admins only.
create policy questions_read  on questions             for select using (can_read_question(id));
create policy questions_admin on questions             for all    using (is_admin()) with check (is_admin());
create policy options_read    on question_options      for select using (can_read_question(question_id));
create policy options_admin   on question_options      for all    using (is_admin()) with check (is_admin());
create policy qtrans_read     on question_translations for select using (can_read_question(question_id));
create policy qtrans_admin    on question_translations for all    using (is_admin()) with check (is_admin());
create policy otrans_read     on option_translations   for select using (exists (select 1 from question_options o where o.id = option_id and can_read_question(o.question_id)));
create policy otrans_admin    on option_translations   for all    using (is_admin()) with check (is_admin());
create policy keys_admin      on question_keys         for all    using (is_admin()) with check (is_admin());

-- Attempts and answers: read your own. All writes go through start_attempt / save_answer / submit_attempt.
create policy attempts_read on attempts        for select using (user_id = auth.uid() or is_admin());
create policy answers_read  on attempt_answers for select using (exists (select 1 from attempts a where a.id = attempt_id and (a.user_id = auth.uid() or is_admin())));
-- is_correct must stay hidden while a test is running (it would reveal the key after scoring only, but keep
-- it server-side anyway): students read their saved answers without that column and get marking from attempt_review().
revoke select on attempt_answers from authenticated, anon;
grant select (attempt_id, question_id, selected_option_ids, marked_for_review, updated_at) on attempt_answers to authenticated;

-- Money: read your own. Rows are created by the payment webhook with the service role.
create policy payments_read  on payments  for select using (user_id = auth.uid() or is_admin());
create policy purchases_read on purchases for select using (user_id = auth.uid() or is_admin());

-- Study tools
create policy bookmarks_own  on bookmarks for all using (user_id = auth.uid()) with check (user_id = auth.uid() and can_read_question(question_id));
create policy reports_insert on question_reports for insert with check (user_id = auth.uid() and can_read_question(question_id));
create policy reports_read   on question_reports for select using (user_id = auth.uid() or is_admin());
create policy reports_admin  on question_reports for update using (is_admin()) with check (is_admin());

-- Admin history
create policy publish_log_admin on publish_log for select using (is_admin());
create policy audit_log_admin   on audit_log   for select using (is_admin());

-- Signed-in users may call the student functions; visitors may not.
revoke execute on function start_attempt(uuid, content_lang), save_answer(uuid, uuid, uuid[], boolean, int), submit_attempt(uuid),
  attempt_review(uuid), publish_question_tags(), my_wrong_questions() from public, anon;
grant execute on function start_attempt(uuid, content_lang), save_answer(uuid, uuid, uuid[], boolean, int), submit_attempt(uuid),
  attempt_review(uuid), leaderboard(uuid, int), publish_question_tags(), my_wrong_questions(), can_attempt(uuid) to authenticated;
