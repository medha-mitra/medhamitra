-- 0016_telugu_category.sql: adds the "Telugu" category.
--
-- Tests in this category are Telugu only:
--   - admins write each question and its options in Telugu (no English version, no translation);
--   - students go straight to the test in Telugu: no language choice and no "Quick view in English".
-- The website recognises the category by its slug 'telugu' (or the name Telugu).
--
-- Safe: only ADDS the category if it isn't there yet. Changes no other row. Safe to run more than once.

insert into public.categories (slug, name, description, icon, sort_order)
select 'telugu', 'Telugu', 'తెలుగు భాష, సాహిత్యం మరియు వ్యాకరణం. Tests in this category are in Telugu only.', 'book',
       coalesce((select max(sort_order) from public.categories where slug <> 'kids'), 0) + 1
where not exists (select 1 from public.categories where slug = 'telugu' or lower(trim(name)) = 'telugu');

-- Topics (subcategories) can be added in Admin > Categories, as for any category.

notify pgrst, 'reload schema';

-- Check: one row, Telugu.
select slug, name, sort_order from public.categories where slug = 'telugu' or lower(trim(name)) = 'telugu';
