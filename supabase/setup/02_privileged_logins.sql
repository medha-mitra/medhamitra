-- Step 4 of the guide: turn the 10 lifetime accounts into privileged logins.
-- First create the 10 users in Authentication > Users > Add user > Create new user:
--   email gkvip01@privileged.mitramedha.in ... gkvip10@privileged.mitramedha.in
--   a NEW strong password for each (not the demo Khazana@01 ones), tick "Auto Confirm User".
-- Then press Run on this file.

update profiles p
set is_privileged = true,
    login_id      = upper(split_part(u.email, '@', 1)),           -- GKVIP01 ... GKVIP10
    full_name     = 'Privileged ' || upper(split_part(u.email, '@', 1))
from auth.users u
where u.id = p.id
  and u.email ~ '^gkvip[0-9]{2}@privileged\.mitramedha\.in$';

-- Check: 10 rows, each with is_privileged = true and a login_id.
select p.login_id, u.email, p.is_privileged
from profiles p join auth.users u on u.id = p.id
where p.is_privileged
order by p.login_id;
