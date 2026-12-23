-- 0006_khazana_updates.sql: changes from 19 Nov 2026. Run once, after 0001–0005.
-- Safe to run again.

-- 1. Name change: the site is now "Medha Mitra (from GK Khazana by Siddhanthi)". Renames the starter test
--    whether it still has the oldest name (GK Kazana) or the previous one (GK Khazana).
update tests set title = replace(replace(title, 'GK Kazana', 'Medha Mitra'), 'GK Khazana', 'Medha Mitra')
where title like '%GK Kazana%' or title like '%GK Khazana%';

-- 2. Privileged users: every test is free for life, so they can never be charged.
--    (can_attempt() in 0002 already lets them start every test, including the Premium Mock.)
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

-- 3. Continue with Google: take the person's name from Google ("full_name" or "name").
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, trial_ends_at)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
          now() + make_interval(days => (select trial_days from settings)));
  return new;
end $$;

-- Check: your privileged users (is_privileged = true, status = active). Each of them can start every
-- published test, paid or premium, with no trial and no payment.
select p.login_id, u.email, p.is_privileged, p.status
from profiles p join auth.users u on u.id = p.id
where p.is_privileged
order by p.login_id;
