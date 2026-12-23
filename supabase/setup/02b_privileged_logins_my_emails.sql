-- Use this INSTEAD of 02_privileged_logins.sql when your 10 privileged users have your own emails
-- (for example pre1@test.com ... pre10@test.com).
-- 1. Replace the 10 emails below with the exact emails you created in Authentication > Users (keep the quotes and commas).
-- 2. Press Run. The first email becomes GKVIP01, the second GKVIP02, and so on.

with list as (
  select lower(trim(email)) as email, n
  from unnest(array[
    'pre1@test.com',
    'pre2@test.com',
    'pre3@test.com',
    'pre4@test.com',
    'pre5@test.com',
    'pre6@test.com',
    'pre7@test.com',
    'pre8@test.com',
    'pre9@test.com',
    'pre10@test.com'
  ]) with ordinality as t(email, n)
)
update profiles p
set is_privileged = true,
    login_id      = 'GKVIP' || lpad(l.n::text, 2, '0'),
    full_name     = 'Privileged ' || 'GKVIP' || lpad(l.n::text, 2, '0')
from auth.users u
join list l on lower(u.email) = l.email
where u.id = p.id;

-- Check: 10 rows. If fewer, an email above doesn't match a user exactly (look for typos).
select p.login_id, u.email, p.is_privileged
from profiles p join auth.users u on u.id = p.id
where p.is_privileged
order by p.login_id;
