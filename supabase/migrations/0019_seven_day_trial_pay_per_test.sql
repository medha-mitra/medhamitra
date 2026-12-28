-- 0019_seven_day_trial_pay_per_test.sql
-- Enforce the Medha Mitra 7-day free trial and existing per-test prices on the server.
-- Run after 0001-0018 in Supabase SQL Editor. Safe to run again.

begin;

-- The trial is fixed at seven days for all new registrations.
update settings set trial_days = 7 where trial_days <> 7;
alter table settings alter column trial_days set default 7;

-- New registrations receive exactly seven days from account creation.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, trial_ends_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.created_at, now()) + interval '7 days'
  );
  return new;
end $$;

-- If an older account is missing its profile, its seven days are measured from signup,
-- not from the date the profile is repaired.
create or replace function ensure_my_profile() returns profiles
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into profiles (id, full_name, trial_ends_at)
  select u.id,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
         coalesce(u.created_at, now()) + interval '7 days'
  from auth.users u
  where u.id = auth.uid()
  on conflict (id) do nothing;
  select * into p from profiles where id = auth.uid();
  return p;
end $$;

-- Server-side access check: during the first seven days every published test is open.
-- After the trial, paid tests require a purchase. Tests deliberately priced at ₹0 remain free.
-- Admins and privileged lifetime accounts always have access.
create or replace function can_attempt(p_test uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from tests t
    join profiles p on p.id = auth.uid()
    where t.id = p_test
      and p.status = 'active'
      and (
        p.role = 'admin'
        or (
          t.status = 'published'
          and (
            p.is_privileged
            or t.price_inr = 0
            or p.trial_ends_at > now()
            or exists (
              select 1 from purchases pu
              where pu.user_id = p.id and pu.test_id = t.id
            )
          )
        )
      )
  );
$$;

-- A student cannot bypass the trial gate by calling the order endpoint directly.
-- The amount always comes from tests.price_inr; the browser never supplies the price.
create or replace function create_payment(p_test uuid) returns payments
language plpgsql security definer set search_path = public as $$
declare
  t tests;
  p profiles;
  pay payments;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;

  select * into p from profiles where id = auth.uid();
  if not found or p.status <> 'active' then
    raise exception 'account_not_active' using errcode = '42501';
  end if;
  if p.role = 'admin' or p.is_privileged then
    raise exception 'privileged_free';
  end if;

  select * into t from tests where id = p_test and status = 'published';
  if not found then raise exception 'test_not_found'; end if;
  if t.price_inr = 0 then raise exception 'test_is_free'; end if;
  if p.trial_ends_at > now() then raise exception 'trial_active'; end if;
  if exists (select 1 from purchases where user_id = auth.uid() and test_id = p_test) then
    raise exception 'already_owned';
  end if;

  insert into payments (user_id, test_id, amount_inr)
  values (auth.uid(), p_test, t.price_inr)
  returning * into pay;
  return pay;
end $$;

revoke all on function ensure_my_profile() from public, anon;
grant execute on function ensure_my_profile() to authenticated;

commit;

-- Verification: this should return trial_days = 7.
select trial_days from settings;

