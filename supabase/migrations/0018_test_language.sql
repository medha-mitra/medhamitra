-- 0018: each test's language (English only / English + Telugu / Telugu only),
-- so students can filter tests by language in Explore and on every category page.
-- Safe: adds one optional column and fills it from the tests' questions. It changes no question,
-- test name, price or attempt, and deletes nothing. Run it once; running it again is harmless.

alter table public.tests add column if not exists language text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tests_language_check') then
    alter table public.tests add constraint tests_language_check check (language is null or language in ('en', 'bi', 'te'));
  end if;
end $$;

-- Fill in tests that have no language yet:
--   the Telugu category, or every question written in Telugu with no English version -> 'te'
--   every question has a Telugu version                                                -> 'bi'
--   otherwise                                                                           -> 'en'
update public.tests t
   set language = case
     when c.slug = 'telugu' or lower(trim(c.name)) = 'telugu' then 'te'
     when exists (select 1 from public.test_questions tq where tq.test_id = t.id)
      and not exists (
        select 1 from public.test_questions tq join public.questions q on q.id = tq.question_id
         where tq.test_id = t.id
           and (q.text !~ '[ఀ-౿]' or exists (select 1 from public.question_translations x where x.question_id = q.id))
      ) then 'te'
     when exists (select 1 from public.test_questions tq where tq.test_id = t.id)
      and not exists (
        select 1 from public.test_questions tq
         where tq.test_id = t.id
           and not exists (select 1 from public.question_translations x where x.question_id = tq.question_id)
      ) then 'bi'
     else 'en'
   end
  from public.categories c
 where c.id = t.category_id and t.language is null;

notify pgrst, 'reload schema';

-- Check: how many tests are in each language.
select coalesce(language, '(none)') as language, count(*) from public.tests group by 1 order by 1;
