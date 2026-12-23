-- Step 3 of the guide: make your own account an admin.
-- 1. Sign up on the site first (or add yourself in Authentication > Users).
-- 2. Replace you@example.com below with that email (keep the quotes), then press Run.

update profiles
set role = 'admin'
where id = (select id from auth.users where email = lower('you@example.com'));

-- Check: one row, role = admin. No row means the email is wrong or the account doesn't exist yet.
select u.email, p.full_name, p.role, p.trial_ends_at
from profiles p join auth.users u on u.id = p.id
where u.email = lower('you@example.com');
