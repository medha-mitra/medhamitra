-- 0012_tests_columns.sql: the three columns the admin "save test" writes to the tests table.
--
-- Fixes:  save tests: Could not find the 'difficulty' column of 'tests' in the schema cache
--
-- These columns are part of 0011_live_data.sql (section 2). This file adds ONLY them, for a project
-- where 0011 has not been run (or did not finish). It is safe to run more than once and safe to run
-- before or after 0011:
--   - it only ADDS columns that are missing (existing tests get the defaults below);
--   - it does not drop, rename or rewrite anything, and touches no other table.

begin;

alter table public.tests add column if not exists subject    text         not null default 'General';
alter table public.tests add column if not exists difficulty text         not null default 'medium';
alter table public.tests add column if not exists rating     numeric(2,1) not null default 0;

-- Same rule (and same name) as 0011, so running both never adds it twice.
do $$ begin
  alter table public.tests add constraint tests_difficulty_check check (difficulty in ('easy', 'medium', 'hard'));
exception when duplicate_object then null; end $$;

commit;

-- Tell the Supabase API about the new columns straight away (clears the "schema cache" error).
notify pgrst, 'reload schema';
