-- 0005_more_functions.sql: extra server functions for phases 4 to 6.
-- Run AFTER 0001–0004 (dev project first, then prod). Safe to run again: every function is "create or replace".

-- Test cards: how many times I've taken each test and my latest result ("Attempted 3× · last 16/20").
create or replace function my_test_stats()
returns table (test_id uuid, attempt_count int, last_score numeric, last_max_score numeric, last_submitted_at timestamptz, has_open_attempt boolean)
language sql stable security definer set search_path = public as $$
  select a.test_id,
         count(*) filter (where a.status <> 'in_progress')::int,
         (array_agg(a.score          order by a.submitted_at desc) filter (where a.status <> 'in_progress'))[1],
         (array_agg(a.max_score      order by a.submitted_at desc) filter (where a.status <> 'in_progress'))[1],
         max(a.submitted_at),
         bool_or(a.status = 'in_progress')
  from attempts a
  where a.user_id = auth.uid()
  group by a.test_id;
$$;

-- The tests I own (bought), for "My tests" and the paid-user rule.
create or replace function my_purchased_tests() returns setof uuid
language sql stable security definer set search_path = public as $$
  select test_id from purchases where user_id = auth.uid();
$$;

-- Payment confirmed by Razorpay. Called ONLY by the server webhook with the secret key
-- (service_role), after it has checked Razorpay's signature. Grants the test to the student.
create or replace function confirm_payment(p_order_id text, p_payment_id text, p_method text default null)
returns payments language plpgsql security definer set search_path = public as $$
declare pay payments;
begin
  select * into pay from payments where provider_order_id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if pay.status = 'success' then return pay; end if;          -- Razorpay may call twice: do it once
  update payments set status = 'success', provider_payment_id = p_payment_id,
         method = coalesce(p_method, method), updated_at = now()
   where id = pay.id returning * into pay;
  insert into purchases (user_id, test_id, payment_id) values (pay.user_id, pay.test_id, pay.id)
  on conflict (user_id, test_id) do nothing;
  insert into audit_log (actor_id, action, entity, entity_id, detail)
  values (pay.user_id, 'payment.success', 'payments', pay.id::text, jsonb_build_object('amount_inr', pay.amount_inr, 'test_id', pay.test_id));
  return pay;
end $$;

-- Start a payment: the browser asks for an order row at the price set on the test.
-- The server then creates the Razorpay order and stores its id in provider_order_id.
create or replace function create_payment(p_test uuid) returns payments
language plpgsql security definer set search_path = public as $$
declare t tests; pay payments;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select * into t from tests where id = p_test and status = 'published';
  if not found then raise exception 'test_not_found'; end if;
  if t.price_inr = 0 then raise exception 'test_is_free'; end if;
  if exists (select 1 from purchases where user_id = auth.uid() and test_id = p_test) then raise exception 'already_owned'; end if;
  if exists (select 1 from profiles where id = auth.uid() and is_privileged) then raise exception 'privileged_free'; end if;  -- free for life
  insert into payments (user_id, test_id, amount_inr) values (auth.uid(), p_test, t.price_inr) returning * into pay;
  return pay;
end $$;

-- Admin dashboard numbers.
create or replace function admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'students',         (select count(*) from profiles where role = 'student'),
    'new_students_7d',  (select count(*) from profiles where role = 'student' and created_at > now() - interval '7 days'),
    'active_trials',    (select count(*) from profiles where role = 'student' and trial_ends_at > now()),
    'published_tests',  (select count(*) from tests where status = 'published'),
    'questions',        (select count(*) from questions),
    'attempts_today',   (select count(*) from attempts where started_at::date = current_date),
    'attempts_total',   (select count(*) from attempts where status <> 'in_progress'),
    'revenue_inr',      (select coalesce(sum(amount_inr), 0) from payments where status = 'success'),
    'revenue_30d_inr',  (select coalesce(sum(amount_inr), 0) from payments where status = 'success' and created_at > now() - interval '30 days'),
    'open_reports',     (select count(*) from question_reports where status = 'open'),
    'unpublished_tags', (select count(*) from questions where draft_level <> pub_level or draft_subcategory_id is distinct from pub_subcategory_id)
  );
end $$;

-- Admin: suspend or reactivate a student (also blocks starting tests via can_attempt).
create or replace function admin_set_user_status(p_user uuid, p_status account_status) returns profiles
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if not is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  update profiles set status = p_status where id = p_user returning * into p;
  insert into audit_log (actor_id, action, entity, entity_id) values (auth.uid(), 'user.' || p_status, 'profiles', p_user::text);
  return p;
end $$;

-- Close attempts whose 10 minutes ran out while the student was away (run on a schedule, see guide).
create or replace function close_expired_attempts() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from attempts where status = 'in_progress' and deadline_at < now() - interval '1 minute' loop
    perform score_attempt(r.id, true); n := n + 1;
  end loop;
  return n;
end $$;

-- Who may call what.
revoke all on function my_test_stats(), my_purchased_tests(), create_payment(uuid), admin_overview(),
  admin_set_user_status(uuid, account_status) from public, anon;
grant execute on function my_test_stats(), my_purchased_tests(), create_payment(uuid), admin_overview(),
  admin_set_user_status(uuid, account_status) to authenticated;
-- Server only (secret key / scheduled job): students can never confirm a payment or close attempts.
revoke all on function confirm_payment(text, text, text), close_expired_attempts() from public, anon, authenticated;
grant execute on function confirm_payment(text, text, text), close_expired_attempts() to service_role;
