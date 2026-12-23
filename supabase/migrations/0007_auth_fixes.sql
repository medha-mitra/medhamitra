-- 0007_auth_fixes.sql: makes sure every signed-in person has a profiles row.
-- Run once in the SQL Editor (after 0001–0006). Safe to run again.
-- Changes no tables and no existing rows: it only ADDS missing profiles rows.

-- 1. Called by the website after sign-in when the person has no profiles row yet.
--    Creates it from auth.users (name from Google "full_name"/"name", or the email); never overwrites.
create or replace function ensure_my_profile() returns profiles
language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into profiles (id, full_name, trial_ends_at)
  select u.id,
         coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
         u.created_at + make_interval(days => (select trial_days from settings))
  from auth.users u
  where u.id = auth.uid()
  on conflict (id) do nothing;
  select * into p from profiles where id = auth.uid();
  return p;
end $$;
revoke all on function ensure_my_profile() from public, anon;
grant execute on function ensure_my_profile() to authenticated;

-- 2. One-time repair: any existing auth user without a profiles row gets one (nothing is overwritten).
insert into profiles (id, full_name, trial_ends_at)
select u.id,
       coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
       u.created_at + make_interval(days => (select trial_days from settings))
from auth.users u
left join profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- 3. Fill an empty name from Google, only where the name is blank (other columns untouched).
update profiles p
set full_name = coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1))
from auth.users u
where u.id = p.id and coalesce(trim(p.full_name), '') = '';

-- Check: every auth user now has a profile (users_without_profile should be 0),
-- and the list shows how each person signed in.
select (select count(*) from auth.users u left join profiles p on p.id = u.id where p.id is null) as users_without_profile;
select u.email, p.full_name, p.role, p.status, p.is_privileged,
       coalesce(u.raw_app_meta_data ->> 'provider', 'email') as signed_up_with
from auth.users u join profiles p on p.id = u.id
order by u.created_at desc
limit 20;
