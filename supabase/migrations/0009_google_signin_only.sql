-- 0009_google_signin_only.sql: "Continue with Google" is for LOG-IN only.
-- Run once in the SQL Editor (after 0001–0008). Safe to run again. Changes no tables or rows
-- (except renaming the starter test title, below).
--
-- How it works: Supabase calls this function just BEFORE it creates any new account
-- (Authentication > Auth Hooks > "Before User Created"). If the new account would come from
-- Google, the function refuses it, so the account is never created and the person sees:
--   "You are not an authorized user. Please sign up first."
-- People who already signed up with email + password can still use Google to log in with the
-- same email: Supabase links Google to their existing account, no new account is created,
-- so this function is not involved.
-- Accounts that were already created with Google before this hook keep working.

create or replace function public.hook_google_signin_only(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  provider text := coalesce(event -> 'user' -> 'app_metadata' ->> 'provider', '');
begin
  if provider = 'google' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'message', 'You are not an authorized user. Please sign up first.',
        'http_code', 403
      )
    );
  end if;
  return '{}'::jsonb;   -- email sign-ups (with the 6-digit code) and admin-created users: allowed
end $$;

-- Only Supabase Auth may call it.
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_google_signin_only(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_google_signin_only(jsonb) from authenticated, anon, public;

-- Name change: Medha Mitra (from GK Khazana by Siddhanthi).
update tests set title = replace(title, 'Mitra Medha', 'Medha Mitra') where title like '%Mitra Medha%';

-- Check: what the hook answers for a Google sign-up (an error) and an email sign-up ({}).
select public.hook_google_signin_only('{"user":{"email":"new@gmail.com","app_metadata":{"provider":"google"}}}') as google_signup,
       public.hook_google_signin_only('{"user":{"email":"new@gmail.com","app_metadata":{"provider":"email"}}}')  as email_signup;

-- AFTER running this file, switch the hook on (it does nothing until you do):
-- Authentication > Auth Hooks > Add hook > "Before User Created" > Hook type: Postgres
-- > Schema: public > Function: hook_google_signin_only > Create.
