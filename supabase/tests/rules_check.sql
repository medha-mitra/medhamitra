-- Access-rule checks used while writing the migrations. Run against a scratch database after all migrations except 0004 (starter content)
-- (needs the Supabase roles anon/authenticated and auth.uid()). Every line should end in 'true' or a value; none should say FAIL.
\set QUIET on
\pset format unaligned
\pset tuples_only on
-- seed as owner
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','admin@x.in','{"full_name":"Admin"}'),
 ('00000000-0000-0000-0000-000000000001','s1@x.in','{"full_name":"Asha"}'),
 ('00000000-0000-0000-0000-000000000002','s2@x.in','{"full_name":"Ravi"}');
update profiles set role='admin' where full_name='Admin';
update profiles set trial_ends_at = now() - interval '1 day' where full_name='Ravi';
insert into categories (id, slug, name) values ('10000000-0000-0000-0000-000000000001','history','History');
insert into subcategories (id, category_id, name) values ('11000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Modern India');
insert into questions (id, category_id, text) values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Q1'),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Q2');
insert into question_options (id, question_id, position, text) values
 ('30000000-0000-0000-0000-000000000011','20000000-0000-0000-0000-000000000001',0,'A'),('30000000-0000-0000-0000-000000000012','20000000-0000-0000-0000-000000000001',1,'B'),
 ('30000000-0000-0000-0000-000000000021','20000000-0000-0000-0000-000000000002',0,'A'),('30000000-0000-0000-0000-000000000022','20000000-0000-0000-0000-000000000002',1,'B');
insert into question_keys values
 ('20000000-0000-0000-0000-000000000001','{30000000-0000-0000-0000-000000000012}','because'),
 ('20000000-0000-0000-0000-000000000002','{30000000-0000-0000-0000-000000000021}','because');
insert into tests (id, category_id, title, price_inr, status) values
 ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Free test',0,'published'),
 ('40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Paid test',10,'published');
insert into test_questions select t.id, q.id, row_number() over (partition by t.id order by q.id) from tests t, questions q where q.text in ('Q1','Q2') and t.title in ('Free test','Paid test');

-- Student 1 (trial active)
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select 'new profile gets a 7-day trial: ' || (trial_ends_at = created_at + interval '7 days') from profiles;
select 'sees only own profile: ' || (count(*) = 1) from profiles;
select 'questions hidden before starting: ' || (count(*) = 0) from questions where text in ('Q1','Q2');
select 'keys hidden: ' || (count(*) = 0) from question_keys;
select 'can attempt paid in trial: ' || can_attempt('40000000-0000-0000-0000-000000000002');
do $$ begin perform start_attempt('40000000-0000-0000-0000-000000000002','te'); raise notice 'FAIL Telugu start'; exception when others then raise notice 'Telugu refused, test has no Telugu: %', sqlerrm = 'language_unavailable'; end $$;
select 'start: ' || status || ', minutes=' || round(extract(epoch from deadline_at - started_at)/60) from start_attempt('40000000-0000-0000-0000-000000000002','en');
select 'resume returns same attempt: ' || (count(distinct id) = 1) from (select id from start_attempt('40000000-0000-0000-0000-000000000002') union all select id from attempts) x;
select 'questions readable now: ' || (count(*) = 2) from questions where text in ('Q1','Q2');
select 'keys still hidden: ' || (count(*) = 0) from question_keys;
select save_answer(id,'20000000-0000-0000-0000-000000000001','{30000000-0000-0000-0000-000000000012}') from attempts;
select save_answer(id,'20000000-0000-0000-0000-000000000002','{30000000-0000-0000-0000-000000000022}', true, 1) from attempts;
do $$ begin perform attempt_review(id) from attempts; raise notice 'FAIL review allowed while running'; exception when others then raise notice 'review blocked while running: true'; end $$;
select 'submitted: ' || status || ' score=' || score || '/' || max_score || ' correct=' || correct_count || ' wrong=' || incorrect_count from (select (submit_attempt(id)).* from attempts) s;
select 'review has key, no explanation: ' || ((attempt_review(id) -> 0 ->> 'correct') is not null and (attempt_review(id) -> 0 ->> 'explanation') is null) from attempts;
do $$ begin perform is_correct from attempt_answers; raise notice 'FAIL is_correct readable'; exception when insufficient_privilege then raise notice 'is_correct column blocked: true'; end $$;
select 'own answers readable: ' || (count(*) = 2) from (select attempt_id, selected_option_ids from attempt_answers) x;
do $$ begin insert into attempts (user_id, test_id, deadline_at) values (auth.uid(), '40000000-0000-0000-0000-000000000001', now()); raise notice 'FAIL direct insert'; exception when others then raise notice 'direct attempt insert blocked: true'; end $$;
do $$ begin update attempts set score = 99; if not found then raise notice 'direct score update blocked: true'; else raise notice 'FAIL score update'; end if; end $$;
update profiles set role = 'admin', trial_ends_at = now() + interval '10 years', city = 'Guntur';
select 'cannot self-promote, can edit city: ' || (role = 'student' and city = 'Guntur' and trial_ends_at < now() + interval '8 days') from profiles;
insert into bookmarks (user_id, question_id) values (auth.uid(), '20000000-0000-0000-0000-000000000001');
insert into question_reports (user_id, question_id, reason) values (auth.uid(), '20000000-0000-0000-0000-000000000002', 'typo');
select 'wrong questions: ' || count(*) from my_wrong_questions();
do $$ begin perform publish_question_tags(); raise notice 'FAIL student published'; exception when others then raise notice 'student cannot publish: true'; end $$;

do $$ begin perform score_attempt(id, true) from attempts; raise notice 'FAIL score_attempt callable'; exception when insufficient_privilege then raise notice 'score_attempt not callable by students: true'; end $$;

-- Student 2 (trial ended)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select 'trial ended: free ok=' || can_attempt('40000000-0000-0000-0000-000000000001') || ', paid ok=' || can_attempt('40000000-0000-0000-0000-000000000002');
do $$ begin perform start_attempt('40000000-0000-0000-0000-000000000002'); raise notice 'FAIL paid start'; exception when insufficient_privilege then raise notice 'paid start blocked after trial: true'; end $$;
select 'cannot see other student attempts: ' || (count(*) = 0) from attempts;
select 'cannot see others bookmarks/reports: ' || ((select count(*) from bookmarks) + (select count(*) from question_reports) = 0);
reset role; insert into purchases (user_id, test_id) values ('00000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002'); set role authenticated;
select 'after purchase paid ok=' || can_attempt('40000000-0000-0000-0000-000000000002');
select save_answer((start_attempt('40000000-0000-0000-0000-000000000002')).id,'20000000-0000-0000-0000-000000000001','{30000000-0000-0000-0000-000000000012}');
select 'submit s2 score=' || score from (select (submit_attempt(id)).* from attempts) s;
select 'leaderboard: ' || string_agg(rank || '.' || full_name || (case when is_me then '*' else '' end), ' ' order by rank, full_name) from leaderboard('40000000-0000-0000-0000-000000000002');

-- Visitor
set role anon; set request.jwt.claim.sub = '';
select 'anon sees published tests: ' || count(*) from tests;
do $$ begin perform start_attempt('40000000-0000-0000-0000-000000000001'); raise notice 'FAIL anon start'; exception when insufficient_privilege then raise notice 'anon cannot start: true'; end $$;

-- Admin
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update questions set draft_subcategory_id = '11000000-0000-0000-0000-000000000001', draft_level = 'hard' where category_id = '10000000-0000-0000-0000-000000000001';
select 'admin publish count: ' || publish_question_tags() || ', log rows: ' || (select count(*) from publish_log);
select 'admin sees keys: ' || count(*) || ', reports: ' || (select count(*) from question_reports) from question_keys;
