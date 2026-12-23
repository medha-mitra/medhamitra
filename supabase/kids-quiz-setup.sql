-- kids-quiz-setup.sql: adds the Kids quiz starter content AND puts it into the Kids quiz, in one run.
--
-- = 0010_kids_quiz.sql (the Kids category, 6 topics, 41 questions with options, answers and Telugu)
--   + the Kids step of 0013 (tag those questions for the Kids quiz).
--
-- Safe: it only ADDS rows. Every insert skips anything that already exists, nothing is deleted or
-- changed, and only Kids-category questions that are in no quiz yet get tagged 'kids'.
-- Run it in the Supabase SQL Editor after 0013_quiz_pools.sql. Safe to run more than once.

-- 0010_kids_quiz.sql: the Kids category and its starter questions (English + Telugu) for the Kids quiz.
-- Run AFTER 0001–0009. Safe to run twice: every insert skips rows that already exist.
-- The Kids category is not shown in the exam category lists; it only feeds the Kids quiz.
-- Contents: 1 category, 6 topics, 41 questions.

begin;

insert into categories (id, slug, name, description, icon, sort_order) values ('173c0713-9991-40df-afb8-ebbf1c03ccdb', 'kids', 'Kids', 'Easy, fun questions for children: animals, nature, numbers, India and more.', 'puzzle', 99) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('84cc48d2-68ee-4c75-a2d2-78b7302c2d2b', (select id from categories where slug = 'kids'), 'Animals & Birds', 1) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3', (select id from categories where slug = 'kids'), 'Nature & Space', 2) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('32fe0794-0597-48ae-af23-1f9c0f9b13f8', (select id from categories where slug = 'kids'), 'Numbers & Shapes', 3) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('292347af-0290-4a52-a942-de9ad978bbc8', (select id from categories where slug = 'kids'), 'Our India', 4) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('884e4df6-daf2-4820-a232-ac7bb8ab5271', (select id from categories where slug = 'kids'), 'My Body & Health', 5) on conflict do nothing;
insert into subcategories (id, category_id, name, sort_order) values ('ed1c0b21-5268-4afa-a245-7e7dc74e9de5', (select id from categories where slug = 'kids'), 'Colours & Everyday', 6) on conflict do nothing;

-- k001: Which animal is known as the King of the Jungle?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('58af3efb-acfe-4d31-a17a-47bd91bd49ec', (select id from categories where slug = 'kids'), 'single', 'Which animal is known as the King of the Jungle?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('4974934e-5c14-45f1-aefc-06b2614deb99', '58af3efb-acfe-4d31-a17a-47bd91bd49ec', 0, 'Lion') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('822491c2-bc7a-48ce-ab72-7fad2c47fbc1', '58af3efb-acfe-4d31-a17a-47bd91bd49ec', 1, 'Elephant') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a12fb8c2-307c-4113-a2ed-0d5ae994cfbb', '58af3efb-acfe-4d31-a17a-47bd91bd49ec', 2, 'Tiger') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8c947ae9-8b98-4ac1-ae61-decf9a0de90f', '58af3efb-acfe-4d31-a17a-47bd91bd49ec', 3, 'Bear') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('58af3efb-acfe-4d31-a17a-47bd91bd49ec', array['4974934e-5c14-45f1-aefc-06b2614deb99']::uuid[], 'The lion is called the King of the Jungle.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('58af3efb-acfe-4d31-a17a-47bd91bd49ec', 'te', 'అడవికి రాజు అని ఏ జంతువును పిలుస్తారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('4974934e-5c14-45f1-aefc-06b2614deb99', 'te', 'సింహం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('822491c2-bc7a-48ce-ab72-7fad2c47fbc1', 'te', 'ఏనుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a12fb8c2-307c-4113-a2ed-0d5ae994cfbb', 'te', 'పులి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8c947ae9-8b98-4ac1-ae61-decf9a0de90f', 'te', 'ఎలుగుబంటి') on conflict do nothing;
-- k002: What is the national bird of India?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('4476bdf6-18e3-4e6f-a850-76ae82b470b9', (select id from categories where slug = 'kids'), 'single', 'What is the national bird of India?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('77c62e4b-51c7-42ea-adca-612f62c0ff3a', '4476bdf6-18e3-4e6f-a850-76ae82b470b9', 0, 'Sparrow') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('83759d58-8596-44f9-a267-551d12d6c137', '4476bdf6-18e3-4e6f-a850-76ae82b470b9', 1, 'Peacock') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('323ce721-e408-4ffb-adac-c052ac1d7f02', '4476bdf6-18e3-4e6f-a850-76ae82b470b9', 2, 'Parrot') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a0f3bb45-a06e-4d32-a2c1-813fc7ca03c0', '4476bdf6-18e3-4e6f-a850-76ae82b470b9', 3, 'Crow') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('4476bdf6-18e3-4e6f-a850-76ae82b470b9', array['83759d58-8596-44f9-a267-551d12d6c137']::uuid[], 'The peacock is India’s national bird.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('4476bdf6-18e3-4e6f-a850-76ae82b470b9', 'te', 'భారతదేశ జాతీయ పక్షి ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('77c62e4b-51c7-42ea-adca-612f62c0ff3a', 'te', 'పిచ్చుక') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('83759d58-8596-44f9-a267-551d12d6c137', 'te', 'నెమలి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('323ce721-e408-4ffb-adac-c052ac1d7f02', 'te', 'చిలుక') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a0f3bb45-a06e-4d32-a2c1-813fc7ca03c0', 'te', 'కాకి') on conflict do nothing;
-- k003: How many legs does a spider have?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('0b1ad961-6a90-4675-a229-962c7c338572', (select id from categories where slug = 'kids'), 'single', 'How many legs does a spider have?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('63cdfca7-6c67-4b7c-aa7f-a741d15f77b5', '0b1ad961-6a90-4675-a229-962c7c338572', 0, 'Four') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('2e4d80ed-21ed-4bf2-a0d8-f0dad567a70e', '0b1ad961-6a90-4675-a229-962c7c338572', 1, 'Ten') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d4477fa6-9040-4438-a6ca-6b090c477f19', '0b1ad961-6a90-4675-a229-962c7c338572', 2, 'Eight') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('05bc50d1-6d0b-4521-a297-4ec28275af16', '0b1ad961-6a90-4675-a229-962c7c338572', 3, 'Six') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('0b1ad961-6a90-4675-a229-962c7c338572', array['d4477fa6-9040-4438-a6ca-6b090c477f19']::uuid[], 'Spiders have eight legs.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('0b1ad961-6a90-4675-a229-962c7c338572', 'te', 'సాలీడుకు ఎన్ని కాళ్లు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('63cdfca7-6c67-4b7c-aa7f-a741d15f77b5', 'te', 'నాలుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('2e4d80ed-21ed-4bf2-a0d8-f0dad567a70e', 'te', 'పది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d4477fa6-9040-4438-a6ca-6b090c477f19', 'te', 'ఎనిమిది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('05bc50d1-6d0b-4521-a297-4ec28275af16', 'te', 'ఆరు') on conflict do nothing;
-- k004: Which animal gives us milk?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('a1954cd9-8f41-4757-a91c-4a147d49352d', (select id from categories where slug = 'kids'), 'single', 'Which animal gives us milk?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('147afe99-1dcb-41fd-a44d-78d2ed0b971b', 'a1954cd9-8f41-4757-a91c-4a147d49352d', 0, 'Dog') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ca59c004-aa86-44c1-a298-33f6486b5061', 'a1954cd9-8f41-4757-a91c-4a147d49352d', 1, 'Cat') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('454703e3-05cb-45ef-ae9c-11f21e8f78d5', 'a1954cd9-8f41-4757-a91c-4a147d49352d', 2, 'Lion') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8a6f5bd5-2903-45e0-a12a-2f0f18a3cdf6', 'a1954cd9-8f41-4757-a91c-4a147d49352d', 3, 'Cow') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('a1954cd9-8f41-4757-a91c-4a147d49352d', array['8a6f5bd5-2903-45e0-a12a-2f0f18a3cdf6']::uuid[], 'Cows give us milk.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('a1954cd9-8f41-4757-a91c-4a147d49352d', 'te', 'మనకు పాలు ఇచ్చే జంతువు ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('147afe99-1dcb-41fd-a44d-78d2ed0b971b', 'te', 'కుక్క') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ca59c004-aa86-44c1-a298-33f6486b5061', 'te', 'పిల్లి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('454703e3-05cb-45ef-ae9c-11f21e8f78d5', 'te', 'సింహం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8a6f5bd5-2903-45e0-a12a-2f0f18a3cdf6', 'te', 'ఆవు') on conflict do nothing;
-- k005: Which is the largest animal on land?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('dee74337-574b-4bfd-a629-357b9c1e3de1', (select id from categories where slug = 'kids'), 'single', 'Which is the largest animal on land?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('14084620-5393-4769-a575-e5068578fdac', 'dee74337-574b-4bfd-a629-357b9c1e3de1', 0, 'Elephant') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('408d11aa-187c-4968-a94c-a7f1eca04d43', 'dee74337-574b-4bfd-a629-357b9c1e3de1', 1, 'Giraffe') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8aad987e-a749-402b-a925-1454511823fd', 'dee74337-574b-4bfd-a629-357b9c1e3de1', 2, 'Horse') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8b7e8876-1aa4-44f3-a55a-66f05312388b', 'dee74337-574b-4bfd-a629-357b9c1e3de1', 3, 'Camel') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('dee74337-574b-4bfd-a629-357b9c1e3de1', array['14084620-5393-4769-a575-e5068578fdac']::uuid[], 'The elephant is the largest land animal.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('dee74337-574b-4bfd-a629-357b9c1e3de1', 'te', 'భూమిపై అతి పెద్ద జంతువు ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('14084620-5393-4769-a575-e5068578fdac', 'te', 'ఏనుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('408d11aa-187c-4968-a94c-a7f1eca04d43', 'te', 'జిరాఫీ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8aad987e-a749-402b-a925-1454511823fd', 'te', 'గుర్రం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8b7e8876-1aa4-44f3-a55a-66f05312388b', 'te', 'ఒంటె') on conflict do nothing;
-- k006: Which animal is called the Ship of the Desert?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('219d43dd-98bf-4acd-acce-f265ca0c2d0e', (select id from categories where slug = 'kids'), 'single', 'Which animal is called the Ship of the Desert?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('4d283e22-e995-4acb-aa0c-a3c297dec0ea', '219d43dd-98bf-4acd-acce-f265ca0c2d0e', 0, 'Goat') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9f89b309-a3b3-47b1-a488-3d27877e9fb2', '219d43dd-98bf-4acd-acce-f265ca0c2d0e', 1, 'Camel') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('2a5568c5-13eb-442c-ad9a-4430fda0577b', '219d43dd-98bf-4acd-acce-f265ca0c2d0e', 2, 'Horse') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('2cdbf381-1892-4bbe-a1f6-c212aca46200', '219d43dd-98bf-4acd-acce-f265ca0c2d0e', 3, 'Donkey') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('219d43dd-98bf-4acd-acce-f265ca0c2d0e', array['9f89b309-a3b3-47b1-a488-3d27877e9fb2']::uuid[], 'Camels can walk for days in the desert.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('219d43dd-98bf-4acd-acce-f265ca0c2d0e', 'te', 'ఎడారి ఓడ అని ఏ జంతువును పిలుస్తారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('4d283e22-e995-4acb-aa0c-a3c297dec0ea', 'te', 'మేక') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9f89b309-a3b3-47b1-a488-3d27877e9fb2', 'te', 'ఒంటె') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('2a5568c5-13eb-442c-ad9a-4430fda0577b', 'te', 'గుర్రం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('2cdbf381-1892-4bbe-a1f6-c212aca46200', 'te', 'గాడిద') on conflict do nothing;
-- k007: Where does a bird live?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('c023907f-b035-4155-acac-ac2e0a86a008', (select id from categories where slug = 'kids'), 'single', 'Where does a bird live?', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('80a394c5-59a1-4c1f-a58f-c6cb236cc48b', 'c023907f-b035-4155-acac-ac2e0a86a008', 0, 'Stable') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('bc8ca2af-0a03-43e2-ad78-4033266dddc4', 'c023907f-b035-4155-acac-ac2e0a86a008', 1, 'Kennel') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('b43fc44d-c9f6-4b20-ab01-bfef90981bbb', 'c023907f-b035-4155-acac-ac2e0a86a008', 2, 'Nest') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6abd0720-1c55-40f6-a9c8-02907888df42', 'c023907f-b035-4155-acac-ac2e0a86a008', 3, 'Den') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('c023907f-b035-4155-acac-ac2e0a86a008', array['b43fc44d-c9f6-4b20-ab01-bfef90981bbb']::uuid[], 'Birds build nests to live in.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('c023907f-b035-4155-acac-ac2e0a86a008', 'te', 'పక్షి ఎక్కడ నివసిస్తుంది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('80a394c5-59a1-4c1f-a58f-c6cb236cc48b', 'te', 'గుర్రపుశాల') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('bc8ca2af-0a03-43e2-ad78-4033266dddc4', 'te', 'కుక్కల గూడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('b43fc44d-c9f6-4b20-ab01-bfef90981bbb', 'te', 'గూడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6abd0720-1c55-40f6-a9c8-02907888df42', 'te', 'గుహ') on conflict do nothing;
-- k008: A baby dog is called a…
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('3e33d937-f3c3-4f3e-a1b5-2705f20adb72', (select id from categories where slug = 'kids'), 'single', 'A baby dog is called a…', '{}'::jsonb, (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general', (select id from subcategories where id = '84cc48d2-68ee-4c75-a2d2-78b7302c2d2b'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('2a96606b-0a4e-4ad8-ae61-eaf75a5da809', '3e33d937-f3c3-4f3e-a1b5-2705f20adb72', 0, 'Kitten') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('1a2c46ad-e5d1-420d-ad3b-8f217bf2e55b', '3e33d937-f3c3-4f3e-a1b5-2705f20adb72', 1, 'Calf') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('23fe7006-e477-46d5-a308-741490465ce2', '3e33d937-f3c3-4f3e-a1b5-2705f20adb72', 2, 'Cub') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('877e3e8e-1d10-4cd9-a653-556c99097108', '3e33d937-f3c3-4f3e-a1b5-2705f20adb72', 3, 'Puppy') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('3e33d937-f3c3-4f3e-a1b5-2705f20adb72', array['877e3e8e-1d10-4cd9-a653-556c99097108']::uuid[], 'A baby dog is a puppy.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('3e33d937-f3c3-4f3e-a1b5-2705f20adb72', 'te', 'కుక్క పిల్లను ఏమని పిలుస్తారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('2a96606b-0a4e-4ad8-ae61-eaf75a5da809', 'te', 'పిల్లి పిల్ల') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('1a2c46ad-e5d1-420d-ad3b-8f217bf2e55b', 'te', 'దూడ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('23fe7006-e477-46d5-a308-741490465ce2', 'te', 'సింహం పిల్ల') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('877e3e8e-1d10-4cd9-a653-556c99097108', 'te', 'కుక్కపిల్ల (పప్పీ)') on conflict do nothing;
-- k009: Which planet do we live on?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('4b1539e5-961d-40e0-a141-f72bcf4d6f2a', (select id from categories where slug = 'kids'), 'single', 'Which planet do we live on?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('262cd6bc-7387-44e9-ad2c-2b6c533d80ce', '4b1539e5-961d-40e0-a141-f72bcf4d6f2a', 0, 'Earth') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('829610a5-d261-4768-a407-c5f5a49bb019', '4b1539e5-961d-40e0-a141-f72bcf4d6f2a', 1, 'Mars') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('c7322e24-c570-42a4-aa41-e5ef1faf3039', '4b1539e5-961d-40e0-a141-f72bcf4d6f2a', 2, 'Venus') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8d4dd934-dc7e-4ed1-a521-b7e702bf7269', '4b1539e5-961d-40e0-a141-f72bcf4d6f2a', 3, 'Jupiter') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('4b1539e5-961d-40e0-a141-f72bcf4d6f2a', array['262cd6bc-7387-44e9-ad2c-2b6c533d80ce']::uuid[], 'We live on planet Earth.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('4b1539e5-961d-40e0-a141-f72bcf4d6f2a', 'te', 'మనం ఏ గ్రహంపై నివసిస్తున్నాం?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('262cd6bc-7387-44e9-ad2c-2b6c533d80ce', 'te', 'భూమి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('829610a5-d261-4768-a407-c5f5a49bb019', 'te', 'అంగారకుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('c7322e24-c570-42a4-aa41-e5ef1faf3039', 'te', 'శుక్రుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8d4dd934-dc7e-4ed1-a521-b7e702bf7269', 'te', 'బృహస్పతి') on conflict do nothing;
-- k010: What gives us light during the day?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('d6f7c96c-38dd-43b2-a0f8-b74fdd674040', (select id from categories where slug = 'kids'), 'single', 'What gives us light during the day?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('284924e3-9130-4744-a3ed-911f6f37b893', 'd6f7c96c-38dd-43b2-a0f8-b74fdd674040', 0, 'A lamp') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('57585d9b-75d7-4d74-ad00-439a5049c1a9', 'd6f7c96c-38dd-43b2-a0f8-b74fdd674040', 1, 'The Sun') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('89506dde-9b9e-4373-a206-fc9bc6612ffe', 'd6f7c96c-38dd-43b2-a0f8-b74fdd674040', 2, 'The Moon') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('db567218-c894-4d03-ad18-7f148d17f7fd', 'd6f7c96c-38dd-43b2-a0f8-b74fdd674040', 3, 'The stars') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('d6f7c96c-38dd-43b2-a0f8-b74fdd674040', array['57585d9b-75d7-4d74-ad00-439a5049c1a9']::uuid[], 'The Sun lights up the day.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('d6f7c96c-38dd-43b2-a0f8-b74fdd674040', 'te', 'పగటిపూట మనకు వెలుగు ఇచ్చేది ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('284924e3-9130-4744-a3ed-911f6f37b893', 'te', 'దీపం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('57585d9b-75d7-4d74-ad00-439a5049c1a9', 'te', 'సూర్యుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('89506dde-9b9e-4373-a206-fc9bc6612ffe', 'te', 'చంద్రుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('db567218-c894-4d03-ad18-7f148d17f7fd', 'te', 'నక్షత్రాలు') on conflict do nothing;
-- k011: How many colours are there in a rainbow?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', (select id from categories where slug = 'kids'), 'single', 'How many colours are there in a rainbow?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('45e3731c-e77b-443b-a194-38729933e572', '1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', 0, 'Six') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9d8ccb07-2c58-45f4-a94b-ba11301fa6b2', '1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', 1, 'Nine') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6f9b7c75-6bab-47eb-aaa2-99bd726a3bed', '1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', 2, 'Seven') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8a3e7ab5-29fc-4e72-a197-4d6878e4a02e', '1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', 3, 'Five') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', array['6f9b7c75-6bab-47eb-aaa2-99bd726a3bed']::uuid[], 'A rainbow has seven colours: VIBGYOR.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('1bcac7cf-1f4d-47ef-a0d3-9cb46a861725', 'te', 'ఇంద్రధనస్సులో ఎన్ని రంగులు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('45e3731c-e77b-443b-a194-38729933e572', 'te', 'ఆరు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9d8ccb07-2c58-45f4-a94b-ba11301fa6b2', 'te', 'తొమ్మిది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6f9b7c75-6bab-47eb-aaa2-99bd726a3bed', 'te', 'ఏడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8a3e7ab5-29fc-4e72-a197-4d6878e4a02e', 'te', 'ఐదు') on conflict do nothing;
-- k012: Which season is the hottest?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('c83714f5-0d2c-4f30-aad9-c97bd8262794', (select id from categories where slug = 'kids'), 'single', 'Which season is the hottest?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6ad76fad-996d-44c7-a897-5d74808a4a26', 'c83714f5-0d2c-4f30-aad9-c97bd8262794', 0, 'Winter') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('117813ef-4a66-4efd-abee-3935df5baf15', 'c83714f5-0d2c-4f30-aad9-c97bd8262794', 1, 'Rainy') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('e6560262-6588-4795-a950-72b13e3fdb93', 'c83714f5-0d2c-4f30-aad9-c97bd8262794', 2, 'Spring') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('281fb218-ad20-4c53-a896-f04c21fa86ef', 'c83714f5-0d2c-4f30-aad9-c97bd8262794', 3, 'Summer') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('c83714f5-0d2c-4f30-aad9-c97bd8262794', array['281fb218-ad20-4c53-a896-f04c21fa86ef']::uuid[], 'Summer is the hottest season.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('c83714f5-0d2c-4f30-aad9-c97bd8262794', 'te', 'అత్యంత వేడిగా ఉండే కాలం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6ad76fad-996d-44c7-a897-5d74808a4a26', 'te', 'చలికాలం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('117813ef-4a66-4efd-abee-3935df5baf15', 'te', 'వర్షాకాలం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('e6560262-6588-4795-a950-72b13e3fdb93', 'te', 'వసంతం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('281fb218-ad20-4c53-a896-f04c21fa86ef', 'te', 'వేసవి') on conflict do nothing;
-- k013: What do plants need to make their food?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', (select id from categories where slug = 'kids'), 'single', 'What do plants need to make their food?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('966d51cc-8996-4e62-ac0f-402b5736bd17', '19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', 0, 'Sunlight') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7af299b1-6ae5-481e-ac2f-8f6691f45df6', '19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', 1, 'Milk') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('089234e7-6324-4450-a48f-8191db499afd', '19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', 2, 'Sugar') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('07ab2a06-142b-47e2-a516-625bd4b8b568', '19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', 3, 'Salt') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', array['966d51cc-8996-4e62-ac0f-402b5736bd17']::uuid[], 'Plants use sunlight, water and air to make food.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('19c66c7e-8c5c-4fd0-ab45-caaedb7f805f', 'te', 'మొక్కలు ఆహారం తయారు చేసుకోవడానికి ఏమి కావాలి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('966d51cc-8996-4e62-ac0f-402b5736bd17', 'te', 'సూర్యరశ్మి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7af299b1-6ae5-481e-ac2f-8f6691f45df6', 'te', 'పాలు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('089234e7-6324-4450-a48f-8191db499afd', 'te', 'చక్కెర') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('07ab2a06-142b-47e2-a516-625bd4b8b568', 'te', 'ఉప్పు') on conflict do nothing;
-- k014: Water turns into ice when it is…
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('de09f655-8553-408e-ae11-268eda118f11', (select id from categories where slug = 'kids'), 'single', 'Water turns into ice when it is…', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('905e3fb6-129a-491b-a975-b06a789857d6', 'de09f655-8553-408e-ae11-268eda118f11', 0, 'Mixed with sugar') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('67bbc89e-8d32-4180-a910-2c01444577ae', 'de09f655-8553-408e-ae11-268eda118f11', 1, 'Very cold') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('f9da914c-677c-4a74-a393-9c7879d601c6', 'de09f655-8553-408e-ae11-268eda118f11', 2, 'Very hot') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('280c11bd-fb44-4e85-abc1-d3f7541bc9bf', 'de09f655-8553-408e-ae11-268eda118f11', 3, 'Boiled') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('de09f655-8553-408e-ae11-268eda118f11', array['67bbc89e-8d32-4180-a910-2c01444577ae']::uuid[], 'Water freezes into ice when it is very cold.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('de09f655-8553-408e-ae11-268eda118f11', 'te', 'నీరు ఎప్పుడు మంచుగా మారుతుంది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('905e3fb6-129a-491b-a975-b06a789857d6', 'te', 'చక్కెర కలిపినప్పుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('67bbc89e-8d32-4180-a910-2c01444577ae', 'te', 'బాగా చల్లగా ఉన్నప్పుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('f9da914c-677c-4a74-a393-9c7879d601c6', 'te', 'బాగా వేడిగా ఉన్నప్పుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('280c11bd-fb44-4e85-abc1-d3f7541bc9bf', 'te', 'మరిగించినప్పుడు') on conflict do nothing;
-- k015: Which is the closest star to the Earth?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('348f2fb5-dcb4-4659-aaad-308a1954ce5f', (select id from categories where slug = 'kids'), 'single', 'Which is the closest star to the Earth?', '{}'::jsonb, (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general', (select id from subcategories where id = 'e799eefa-19eb-44a6-a48d-c4b8bd9a2dc3'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ea9d0e15-5a91-43d1-a946-f385c8109396', '348f2fb5-dcb4-4659-aaad-308a1954ce5f', 0, 'Pole Star') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('f5817fe0-eeb2-4444-aa39-f692e8dfaf35', '348f2fb5-dcb4-4659-aaad-308a1954ce5f', 1, 'Mars') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('364110a2-28e9-4efe-a430-00c80b6bbde3', '348f2fb5-dcb4-4659-aaad-308a1954ce5f', 2, 'The Sun') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('784c65e0-14b0-451c-a43e-98bba2e600ac', '348f2fb5-dcb4-4659-aaad-308a1954ce5f', 3, 'The Moon') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('348f2fb5-dcb4-4659-aaad-308a1954ce5f', array['364110a2-28e9-4efe-a430-00c80b6bbde3']::uuid[], 'The Sun is a star, and it is the closest one to us.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('348f2fb5-dcb4-4659-aaad-308a1954ce5f', 'te', 'భూమికి అతి దగ్గరి నక్షత్రం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ea9d0e15-5a91-43d1-a946-f385c8109396', 'te', 'ధ్రువ నక్షత్రం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('f5817fe0-eeb2-4444-aa39-f692e8dfaf35', 'te', 'అంగారకుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('364110a2-28e9-4efe-a430-00c80b6bbde3', 'te', 'సూర్యుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('784c65e0-14b0-451c-a43e-98bba2e600ac', 'te', 'చంద్రుడు') on conflict do nothing;
-- k016: How many days are there in a week?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('00630437-6ff1-4138-a4c5-2291f538d0b4', (select id from categories where slug = 'kids'), 'single', 'How many days are there in a week?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('bc989510-ed88-4915-aa5c-753823a9608e', '00630437-6ff1-4138-a4c5-2291f538d0b4', 0, 'Five') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('bf89e168-5a6c-40be-a518-b7241590e264', '00630437-6ff1-4138-a4c5-2291f538d0b4', 1, 'Six') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('0355e983-00e3-42cf-ae42-fdf417e05d29', '00630437-6ff1-4138-a4c5-2291f538d0b4', 2, 'Ten') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ebd87421-53ff-4854-afdb-0ecf90d454e4', '00630437-6ff1-4138-a4c5-2291f538d0b4', 3, 'Seven') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('00630437-6ff1-4138-a4c5-2291f538d0b4', array['ebd87421-53ff-4854-afdb-0ecf90d454e4']::uuid[], 'A week has seven days.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('00630437-6ff1-4138-a4c5-2291f538d0b4', 'te', 'వారంలో ఎన్ని రోజులు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('bc989510-ed88-4915-aa5c-753823a9608e', 'te', 'ఐదు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('bf89e168-5a6c-40be-a518-b7241590e264', 'te', 'ఆరు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('0355e983-00e3-42cf-ae42-fdf417e05d29', 'te', 'పది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ebd87421-53ff-4854-afdb-0ecf90d454e4', 'te', 'ఏడు') on conflict do nothing;
-- k017: How many sides does a triangle have?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', (select id from categories where slug = 'kids'), 'single', 'How many sides does a triangle have?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d0bd5ac4-239d-4fa8-a696-334ebf348fae', '7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', 0, 'Three') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('f54778d3-9e4d-4db6-ab63-68467145ed80', '7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', 1, 'Four') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('43dbc255-5af9-470c-af9f-289a46787ce7', '7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', 2, 'Five') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('e041fa42-87d1-471b-a84b-d0daf9d6769a', '7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', 3, 'Six') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', array['d0bd5ac4-239d-4fa8-a696-334ebf348fae']::uuid[], 'A triangle has three sides.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('7fc1d5a0-98c6-4d88-a8c7-2e6ea06adb5b', 'te', 'త్రిభుజానికి ఎన్ని భుజాలు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d0bd5ac4-239d-4fa8-a696-334ebf348fae', 'te', 'మూడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('f54778d3-9e4d-4db6-ab63-68467145ed80', 'te', 'నాలుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('43dbc255-5af9-470c-af9f-289a46787ce7', 'te', 'ఐదు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('e041fa42-87d1-471b-a84b-d0daf9d6769a', 'te', 'ఆరు') on conflict do nothing;
-- k018: What is 5 + 3?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('728fa6e6-b8a3-4526-aeec-0c3c53bdea88', (select id from categories where slug = 'kids'), 'single', 'What is 5 + 3?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7f5277a3-bba9-450f-a98c-181b994c5677', '728fa6e6-b8a3-4526-aeec-0c3c53bdea88', 0, '6') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('5b613ea5-8baf-4ec6-a173-d2e56422c516', '728fa6e6-b8a3-4526-aeec-0c3c53bdea88', 1, '8') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7207fea2-3c4a-4a43-a13c-7cc64cfa0250', '728fa6e6-b8a3-4526-aeec-0c3c53bdea88', 2, '7') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('17b1ff09-9136-4d82-abb4-2b89e96e1e38', '728fa6e6-b8a3-4526-aeec-0c3c53bdea88', 3, '9') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('728fa6e6-b8a3-4526-aeec-0c3c53bdea88', array['5b613ea5-8baf-4ec6-a173-d2e56422c516']::uuid[], '5 plus 3 is 8.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('728fa6e6-b8a3-4526-aeec-0c3c53bdea88', 'te', '5 + 3 ఎంత?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7f5277a3-bba9-450f-a98c-181b994c5677', 'te', '6') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('5b613ea5-8baf-4ec6-a173-d2e56422c516', 'te', '8') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7207fea2-3c4a-4a43-a13c-7cc64cfa0250', 'te', '7') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('17b1ff09-9136-4d82-abb4-2b89e96e1e38', 'te', '9') on conflict do nothing;
-- k019: What is 10 − 4?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('17f3b7a0-fa36-42ef-a576-800e0e582217', (select id from categories where slug = 'kids'), 'single', 'What is 10 − 4?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('73012268-014b-49a8-aba9-452d16bbcd16', '17f3b7a0-fa36-42ef-a576-800e0e582217', 0, '7') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a3734426-0388-479c-ade6-4ee890ce557a', '17f3b7a0-fa36-42ef-a576-800e0e582217', 1, '4') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('cbf9e5ff-4b1e-446d-aaad-18999088d812', '17f3b7a0-fa36-42ef-a576-800e0e582217', 2, '6') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('860f58df-a41d-478a-a260-c318be92aa66', '17f3b7a0-fa36-42ef-a576-800e0e582217', 3, '5') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('17f3b7a0-fa36-42ef-a576-800e0e582217', array['cbf9e5ff-4b1e-446d-aaad-18999088d812']::uuid[], '10 minus 4 is 6.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('17f3b7a0-fa36-42ef-a576-800e0e582217', 'te', '10 − 4 ఎంత?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('73012268-014b-49a8-aba9-452d16bbcd16', 'te', '7') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a3734426-0388-479c-ade6-4ee890ce557a', 'te', '4') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('cbf9e5ff-4b1e-446d-aaad-18999088d812', 'te', '6') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('860f58df-a41d-478a-a260-c318be92aa66', 'te', '5') on conflict do nothing;
-- k020: How many months are there in a year?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('a50c97e7-ddf5-4360-a9fa-be9d48640bcc', (select id from categories where slug = 'kids'), 'single', 'How many months are there in a year?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('dca13915-79b8-4bdb-a1c9-b8385a17a48b', 'a50c97e7-ddf5-4360-a9fa-be9d48640bcc', 0, 'Ten') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6dfa5ec4-4812-4656-ae6e-2be389a14482', 'a50c97e7-ddf5-4360-a9fa-be9d48640bcc', 1, 'Eleven') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('67e1e2bd-a037-47e4-ad1e-107f34724c0a', 'a50c97e7-ddf5-4360-a9fa-be9d48640bcc', 2, 'Fourteen') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('27a0f0b7-1e31-4df3-aa29-8cd1f2ca5b17', 'a50c97e7-ddf5-4360-a9fa-be9d48640bcc', 3, 'Twelve') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('a50c97e7-ddf5-4360-a9fa-be9d48640bcc', array['27a0f0b7-1e31-4df3-aa29-8cd1f2ca5b17']::uuid[], 'A year has twelve months.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('a50c97e7-ddf5-4360-a9fa-be9d48640bcc', 'te', 'సంవత్సరంలో ఎన్ని నెలలు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('dca13915-79b8-4bdb-a1c9-b8385a17a48b', 'te', 'పది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6dfa5ec4-4812-4656-ae6e-2be389a14482', 'te', 'పదకొండు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('67e1e2bd-a037-47e4-ad1e-107f34724c0a', 'te', 'పద్నాలుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('27a0f0b7-1e31-4df3-aa29-8cd1f2ca5b17', 'te', 'పన్నెండు') on conflict do nothing;
-- k021: Which shape is round like a ball?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('bfb4f7e0-77a7-4cd0-aa99-527a1380705e', (select id from categories where slug = 'kids'), 'single', 'Which shape is round like a ball?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('482228a5-a75b-4bde-a91e-e2a97e30be0c', 'bfb4f7e0-77a7-4cd0-aa99-527a1380705e', 0, 'Sphere') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('10601cc1-915d-4cc9-a2cd-15e83eb33a04', 'bfb4f7e0-77a7-4cd0-aa99-527a1380705e', 1, 'Cube') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('df3672ae-a572-48f9-ab75-ff24ececad36', 'bfb4f7e0-77a7-4cd0-aa99-527a1380705e', 2, 'Cone') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('dc7e7b26-b9d7-4ed7-a189-530e83c41299', 'bfb4f7e0-77a7-4cd0-aa99-527a1380705e', 3, 'Square') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('bfb4f7e0-77a7-4cd0-aa99-527a1380705e', array['482228a5-a75b-4bde-a91e-e2a97e30be0c']::uuid[], 'A ball is a sphere.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('bfb4f7e0-77a7-4cd0-aa99-527a1380705e', 'te', 'బంతిలా గుండ్రంగా ఉండే ఆకారం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('482228a5-a75b-4bde-a91e-e2a97e30be0c', 'te', 'గోళం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('10601cc1-915d-4cc9-a2cd-15e83eb33a04', 'te', 'ఘనం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('df3672ae-a572-48f9-ab75-ff24ececad36', 'te', 'శంకువు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('dc7e7b26-b9d7-4ed7-a189-530e83c41299', 'te', 'చతురస్రం') on conflict do nothing;
-- k022: What is 2 × 5?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('479aa66f-6f27-4a6f-a26d-252f0aa56b7a', (select id from categories where slug = 'kids'), 'single', 'What is 2 × 5?', '{}'::jsonb, (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general', (select id from subcategories where id = '32fe0794-0597-48ae-af23-1f9c0f9b13f8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('17f805e2-fd68-4b4b-ac13-99dbb0b82936', '479aa66f-6f27-4a6f-a26d-252f0aa56b7a', 0, '25') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('2085519f-5bff-4d9c-ad8b-20fa89f3a553', '479aa66f-6f27-4a6f-a26d-252f0aa56b7a', 1, '10') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a9bbb1ce-3a56-43c6-a3f0-8232a4c3125b', '479aa66f-6f27-4a6f-a26d-252f0aa56b7a', 2, '7') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('0f06e483-9349-4e8e-a0dd-064ce43784eb', '479aa66f-6f27-4a6f-a26d-252f0aa56b7a', 3, '12') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('479aa66f-6f27-4a6f-a26d-252f0aa56b7a', array['2085519f-5bff-4d9c-ad8b-20fa89f3a553']::uuid[], '2 times 5 is 10.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('479aa66f-6f27-4a6f-a26d-252f0aa56b7a', 'te', '2 × 5 ఎంత?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('17f805e2-fd68-4b4b-ac13-99dbb0b82936', 'te', '25') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('2085519f-5bff-4d9c-ad8b-20fa89f3a553', 'te', '10') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a9bbb1ce-3a56-43c6-a3f0-8232a4c3125b', 'te', '7') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('0f06e483-9349-4e8e-a0dd-064ce43784eb', 'te', '12') on conflict do nothing;
-- k023: What is the capital of India?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('3046580f-dc1c-4f84-a175-190191425ed7', (select id from categories where slug = 'kids'), 'single', 'What is the capital of India?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6e9e9c13-c307-4d70-a697-db168fb2b852', '3046580f-dc1c-4f84-a175-190191425ed7', 0, 'Hyderabad') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a2e909f3-5dc3-4747-aac9-a65895840ec6', '3046580f-dc1c-4f84-a175-190191425ed7', 1, 'Kolkata') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6de63823-73b5-4ef7-a17a-7d2c60584e69', '3046580f-dc1c-4f84-a175-190191425ed7', 2, 'New Delhi') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7a1500ec-78c8-4416-ac89-e8460ed972e6', '3046580f-dc1c-4f84-a175-190191425ed7', 3, 'Mumbai') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('3046580f-dc1c-4f84-a175-190191425ed7', array['6de63823-73b5-4ef7-a17a-7d2c60584e69']::uuid[], 'New Delhi is the capital of India.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('3046580f-dc1c-4f84-a175-190191425ed7', 'te', 'భారతదేశ రాజధాని ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6e9e9c13-c307-4d70-a697-db168fb2b852', 'te', 'హైదరాబాద్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a2e909f3-5dc3-4747-aac9-a65895840ec6', 'te', 'కోల్‌కతా') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6de63823-73b5-4ef7-a17a-7d2c60584e69', 'te', 'న్యూఢిల్లీ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7a1500ec-78c8-4416-ac89-e8460ed972e6', 'te', 'ముంబై') on conflict do nothing;
-- k024: What is the national animal of India?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('42401826-cc57-4b6b-ab68-f15cd5da3da5', (select id from categories where slug = 'kids'), 'single', 'What is the national animal of India?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('82899040-c883-47ff-ab65-8c2ecab7ee5a', '42401826-cc57-4b6b-ab68-f15cd5da3da5', 0, 'Lion') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('f90bd366-85a8-4840-a886-136ec01d21f7', '42401826-cc57-4b6b-ab68-f15cd5da3da5', 1, 'Elephant') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('5d609156-7c20-4326-a64e-996dfb1e1126', '42401826-cc57-4b6b-ab68-f15cd5da3da5', 2, 'Deer') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('86eeae25-8d3c-4667-a18a-cf5a78e33a45', '42401826-cc57-4b6b-ab68-f15cd5da3da5', 3, 'Tiger') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('42401826-cc57-4b6b-ab68-f15cd5da3da5', array['86eeae25-8d3c-4667-a18a-cf5a78e33a45']::uuid[], 'The Bengal tiger is India’s national animal.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('42401826-cc57-4b6b-ab68-f15cd5da3da5', 'te', 'భారతదేశ జాతీయ జంతువు ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('82899040-c883-47ff-ab65-8c2ecab7ee5a', 'te', 'సింహం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('f90bd366-85a8-4840-a886-136ec01d21f7', 'te', 'ఏనుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('5d609156-7c20-4326-a64e-996dfb1e1126', 'te', 'జింక') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('86eeae25-8d3c-4667-a18a-cf5a78e33a45', 'te', 'పులి') on conflict do nothing;
-- k025: How many colours are there in the Indian flag (not counting the wheel)?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('bae6c35f-6d1a-437d-a717-5581ad17fa81', (select id from categories where slug = 'kids'), 'single', 'How many colours are there in the Indian flag (not counting the wheel)?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('bc8a711a-d95e-4147-a827-0f27a32f9436', 'bae6c35f-6d1a-437d-a717-5581ad17fa81', 0, 'Three') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('51053329-7ecf-4884-ab3e-575730991c4a', 'bae6c35f-6d1a-437d-a717-5581ad17fa81', 1, 'Two') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('4e7e8361-f5f6-42ba-a290-ae97663b6448', 'bae6c35f-6d1a-437d-a717-5581ad17fa81', 2, 'Four') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('4741e13a-600d-4e20-a731-579b815b6a42', 'bae6c35f-6d1a-437d-a717-5581ad17fa81', 3, 'Five') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('bae6c35f-6d1a-437d-a717-5581ad17fa81', array['bc8a711a-d95e-4147-a827-0f27a32f9436']::uuid[], 'Saffron, white and green.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('bae6c35f-6d1a-437d-a717-5581ad17fa81', 'te', 'భారత జాతీయ జెండాలో (చక్రం కాకుండా) ఎన్ని రంగులు ఉన్నాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('bc8a711a-d95e-4147-a827-0f27a32f9436', 'te', 'మూడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('51053329-7ecf-4884-ab3e-575730991c4a', 'te', 'రెండు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('4e7e8361-f5f6-42ba-a290-ae97663b6448', 'te', 'నాలుగు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('4741e13a-600d-4e20-a731-579b815b6a42', 'te', 'ఐదు') on conflict do nothing;
-- k026: Who is called the Father of the Nation in India?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', (select id from categories where slug = 'kids'), 'single', 'Who is called the Father of the Nation in India?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('154b7065-2dc5-4a5a-af9d-6572ff99e092', 'e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', 0, 'Subhas Chandra Bose') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('08435d73-9590-4dc7-ad66-908a4a834049', 'e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', 1, 'Mahatma Gandhi') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d45f7799-2ad3-4cee-ad60-975c77958c52', 'e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', 2, 'Jawaharlal Nehru') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('011e548c-f878-468b-a5a2-7ff3ba08856f', 'e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', 3, 'Bhagat Singh') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', array['08435d73-9590-4dc7-ad66-908a4a834049']::uuid[], 'Mahatma Gandhi is called the Father of the Nation.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('e7f237d6-e6f6-4a4a-a73e-1314b4fe0ab5', 'te', 'భారత జాతిపిత అని ఎవరిని పిలుస్తారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('154b7065-2dc5-4a5a-af9d-6572ff99e092', 'te', 'సుభాష్ చంద్రబోస్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('08435d73-9590-4dc7-ad66-908a4a834049', 'te', 'మహాత్మా గాంధీ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d45f7799-2ad3-4cee-ad60-975c77958c52', 'te', 'జవహర్‌లాల్ నెహ్రూ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('011e548c-f878-468b-a5a2-7ff3ba08856f', 'te', 'భగత్ సింగ్') on conflict do nothing;
-- k027: What is the national flower of India?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('d158d96e-e2ca-4e6b-acfa-d38f27986caf', (select id from categories where slug = 'kids'), 'single', 'What is the national flower of India?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7c1c9696-75c5-4401-a32a-b9b18f469b32', 'd158d96e-e2ca-4e6b-acfa-d38f27986caf', 0, 'Sunflower') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a0eeb520-2d92-4c84-afb7-117c2f592443', 'd158d96e-e2ca-4e6b-acfa-d38f27986caf', 1, 'Jasmine') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6e67b44b-f7dd-4365-a92b-2a123477b1de', 'd158d96e-e2ca-4e6b-acfa-d38f27986caf', 2, 'Lotus') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d6e42504-8e21-4931-a177-8aa302364a1c', 'd158d96e-e2ca-4e6b-acfa-d38f27986caf', 3, 'Rose') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('d158d96e-e2ca-4e6b-acfa-d38f27986caf', array['6e67b44b-f7dd-4365-a92b-2a123477b1de']::uuid[], 'The lotus is India’s national flower.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('d158d96e-e2ca-4e6b-acfa-d38f27986caf', 'te', 'భారతదేశ జాతీయ పుష్పం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7c1c9696-75c5-4401-a32a-b9b18f469b32', 'te', 'పొద్దుతిరుగుడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a0eeb520-2d92-4c84-afb7-117c2f592443', 'te', 'మల్లె') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6e67b44b-f7dd-4365-a92b-2a123477b1de', 'te', 'తామర') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d6e42504-8e21-4931-a177-8aa302364a1c', 'te', 'గులాబీ') on conflict do nothing;
-- k028: On which day is Independence Day celebrated?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('e915d258-2a6e-4ede-a744-1ec73f2b9675', (select id from categories where slug = 'kids'), 'single', 'On which day is Independence Day celebrated?', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('0156282f-e879-4762-a151-d95d2c8faee2', 'e915d258-2a6e-4ede-a744-1ec73f2b9675', 0, '26 January') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('50e11bd6-af4d-4d3c-ab42-325c10b5afd4', 'e915d258-2a6e-4ede-a744-1ec73f2b9675', 1, '2 October') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('63b61bd4-e369-4c56-adfe-97e8fb083dd4', 'e915d258-2a6e-4ede-a744-1ec73f2b9675', 2, '14 November') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('719c1759-b377-4e0d-ae88-4a6c565c88a2', 'e915d258-2a6e-4ede-a744-1ec73f2b9675', 3, '15 August') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('e915d258-2a6e-4ede-a744-1ec73f2b9675', array['719c1759-b377-4e0d-ae88-4a6c565c88a2']::uuid[], 'India became independent on 15 August 1947.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('e915d258-2a6e-4ede-a744-1ec73f2b9675', 'te', 'స్వాతంత్ర్య దినోత్సవాన్ని ఏ రోజున జరుపుకుంటారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('0156282f-e879-4762-a151-d95d2c8faee2', 'te', 'జనవరి 26') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('50e11bd6-af4d-4d3c-ab42-325c10b5afd4', 'te', 'అక్టోబర్ 2') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('63b61bd4-e369-4c56-adfe-97e8fb083dd4', 'te', 'నవంబర్ 14') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('719c1759-b377-4e0d-ae88-4a6c565c88a2', 'te', 'ఆగస్టు 15') on conflict do nothing;
-- k029: Children’s Day in India is celebrated on…
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('ca212327-a34d-4917-a084-a1ccf523a5cc', (select id from categories where slug = 'kids'), 'single', 'Children’s Day in India is celebrated on…', '{}'::jsonb, (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general', (select id from subcategories where id = '292347af-0290-4a52-a942-de9ad978bbc8'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d986781f-4526-4725-ac86-4978795cd51f', 'ca212327-a34d-4917-a084-a1ccf523a5cc', 0, '14 November') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('49e01b03-1e9a-47db-a7b7-819a4c1b87e0', 'ca212327-a34d-4917-a084-a1ccf523a5cc', 1, '5 September') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d03a9a5c-289e-42d5-a9f0-39b37d63dd5a', 'ca212327-a34d-4917-a084-a1ccf523a5cc', 2, '15 August') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8a9c5087-b0f9-4ad4-a176-0753e85d3e1a', 'ca212327-a34d-4917-a084-a1ccf523a5cc', 3, '1 January') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('ca212327-a34d-4917-a084-a1ccf523a5cc', array['d986781f-4526-4725-ac86-4978795cd51f']::uuid[], 'It is Jawaharlal Nehru’s birthday.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('ca212327-a34d-4917-a084-a1ccf523a5cc', 'te', 'భారతదేశంలో బాలల దినోత్సవాన్ని ఎప్పుడు జరుపుకుంటారు?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d986781f-4526-4725-ac86-4978795cd51f', 'te', 'నవంబర్ 14') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('49e01b03-1e9a-47db-a7b7-819a4c1b87e0', 'te', 'సెప్టెంబర్ 5') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d03a9a5c-289e-42d5-a9f0-39b37d63dd5a', 'te', 'ఆగస్టు 15') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8a9c5087-b0f9-4ad4-a176-0753e85d3e1a', 'te', 'జనవరి 1') on conflict do nothing;
-- k030: Which part of the body do we use to see?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('687d5c12-3618-40d2-aca5-f960fdb05af5', (select id from categories where slug = 'kids'), 'single', 'Which part of the body do we use to see?', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('62e0584f-4c77-4fab-a68c-bc2d6aa509f5', '687d5c12-3618-40d2-aca5-f960fdb05af5', 0, 'Hands') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('4b8ba620-0b6d-415c-acf7-a233dc3c3ada', '687d5c12-3618-40d2-aca5-f960fdb05af5', 1, 'Eyes') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('588bf1b3-61c0-4a3e-a4da-4c8aed42daa8', '687d5c12-3618-40d2-aca5-f960fdb05af5', 2, 'Ears') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('c2b5a1fa-05e3-4dd9-ad69-93049a7a7626', '687d5c12-3618-40d2-aca5-f960fdb05af5', 3, 'Nose') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('687d5c12-3618-40d2-aca5-f960fdb05af5', array['4b8ba620-0b6d-415c-acf7-a233dc3c3ada']::uuid[], 'We see with our eyes.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('687d5c12-3618-40d2-aca5-f960fdb05af5', 'te', 'చూడటానికి మనం శరీరంలోని ఏ భాగాన్ని ఉపయోగిస్తాం?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('62e0584f-4c77-4fab-a68c-bc2d6aa509f5', 'te', 'చేతులు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('4b8ba620-0b6d-415c-acf7-a233dc3c3ada', 'te', 'కళ్ళు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('588bf1b3-61c0-4a3e-a4da-4c8aed42daa8', 'te', 'చెవులు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('c2b5a1fa-05e3-4dd9-ad69-93049a7a7626', 'te', 'ముక్కు') on conflict do nothing;
-- k031: How many fingers are there on one hand?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('b2b1c222-b835-43a1-aefd-7c7ac3276ff1', (select id from categories where slug = 'kids'), 'single', 'How many fingers are there on one hand?', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('74bb6768-1310-4c3a-aed5-1c76f77f3564', 'b2b1c222-b835-43a1-aefd-7c7ac3276ff1', 0, 'Six') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6937d3ca-f7a3-4c1e-a356-d7f5f62ec27b', 'b2b1c222-b835-43a1-aefd-7c7ac3276ff1', 1, 'Ten') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('5b219d32-3ba9-4f52-aaec-5d92ced9a02e', 'b2b1c222-b835-43a1-aefd-7c7ac3276ff1', 2, 'Five') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('c4ae482d-01e7-4b3c-a27b-b332ca1d0223', 'b2b1c222-b835-43a1-aefd-7c7ac3276ff1', 3, 'Four') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('b2b1c222-b835-43a1-aefd-7c7ac3276ff1', array['5b219d32-3ba9-4f52-aaec-5d92ced9a02e']::uuid[], 'One hand has five fingers.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('b2b1c222-b835-43a1-aefd-7c7ac3276ff1', 'te', 'ఒక చేతికి ఎన్ని వేళ్ళు ఉంటాయి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('74bb6768-1310-4c3a-aed5-1c76f77f3564', 'te', 'ఆరు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6937d3ca-f7a3-4c1e-a356-d7f5f62ec27b', 'te', 'పది') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('5b219d32-3ba9-4f52-aaec-5d92ced9a02e', 'te', 'ఐదు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('c4ae482d-01e7-4b3c-a27b-b332ca1d0223', 'te', 'నాలుగు') on conflict do nothing;
-- k032: Which organ pumps blood in our body?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', (select id from categories where slug = 'kids'), 'single', 'Which organ pumps blood in our body?', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('5e256b7c-abac-4a49-a7cf-71b322f1a119', 'e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', 0, 'Lungs') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ad6dc12e-388b-4998-ab7c-03d9147125a3', 'e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', 1, 'Stomach') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('c3a44386-7495-4df3-a928-1e0fab154362', 'e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', 2, 'Brain') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('71f27fac-fa96-47c1-a835-dcc645e0aaf3', 'e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', 3, 'Heart') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', array['71f27fac-fa96-47c1-a835-dcc645e0aaf3']::uuid[], 'The heart pumps blood all day.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('e7a1317f-4b1b-4e1b-a55f-3e66e3bd3a2a', 'te', 'మన శరీరంలో రక్తాన్ని పంప్ చేసే అవయవం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('5e256b7c-abac-4a49-a7cf-71b322f1a119', 'te', 'ఊపిరితిత్తులు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ad6dc12e-388b-4998-ab7c-03d9147125a3', 'te', 'కడుపు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('c3a44386-7495-4df3-a928-1e0fab154362', 'te', 'మెదడు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('71f27fac-fa96-47c1-a835-dcc645e0aaf3', 'te', 'గుండె') on conflict do nothing;
-- k033: We should brush our teeth at least…
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('3d76b884-39d2-4909-a5a2-7496c3c09797', (select id from categories where slug = 'kids'), 'single', 'We should brush our teeth at least…', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('f99e47ec-04df-4a6d-a1ab-55010915e764', '3d76b884-39d2-4909-a5a2-7496c3c09797', 0, 'Twice a day') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('34c46bdb-81c9-4230-a971-e4f62cd95541', '3d76b884-39d2-4909-a5a2-7496c3c09797', 1, 'Once a week') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d8feeddf-617f-47d3-ac58-108bdb06a657', '3d76b884-39d2-4909-a5a2-7496c3c09797', 2, 'Once a month') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ce021a8b-e1e4-4251-aea5-b3738ef4cfbd', '3d76b884-39d2-4909-a5a2-7496c3c09797', 3, 'Never') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('3d76b884-39d2-4909-a5a2-7496c3c09797', array['f99e47ec-04df-4a6d-a1ab-55010915e764']::uuid[], 'Brush in the morning and before bed.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('3d76b884-39d2-4909-a5a2-7496c3c09797', 'te', 'మనం కనీసం ఎన్నిసార్లు పళ్ళు తోముకోవాలి?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('f99e47ec-04df-4a6d-a1ab-55010915e764', 'te', 'రోజుకు రెండుసార్లు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('34c46bdb-81c9-4230-a971-e4f62cd95541', 'te', 'వారానికి ఒకసారి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d8feeddf-617f-47d3-ac58-108bdb06a657', 'te', 'నెలకు ఒకసారి') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ce021a8b-e1e4-4251-aea5-b3738ef4cfbd', 'te', 'ఎప్పుడూ వద్దు') on conflict do nothing;
-- k034: Which food is good for strong bones?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', (select id from categories where slug = 'kids'), 'single', 'Which food is good for strong bones?', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9bf86d4a-c5e0-4a05-a3d8-83ac2636ad95', 'e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', 0, 'Cola') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('aec54555-2df6-4684-a0cf-30c21bc759b0', 'e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', 1, 'Milk') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('db7da2f0-076a-4c47-af8e-b02b37b3534c', 'e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', 2, 'Chips') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('0ae2162d-100e-416c-ac17-94c45839eebd', 'e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', 3, 'Candy') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', array['aec54555-2df6-4684-a0cf-30c21bc759b0']::uuid[], 'Milk has calcium, which makes bones strong.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('e68c4fc2-c73c-4ce9-a762-a13eb03c8cff', 'te', 'బలమైన ఎముకలకు ఏ ఆహారం మంచిది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9bf86d4a-c5e0-4a05-a3d8-83ac2636ad95', 'te', 'కూల్ డ్రింక్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('aec54555-2df6-4684-a0cf-30c21bc759b0', 'te', 'పాలు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('db7da2f0-076a-4c47-af8e-b02b37b3534c', 'te', 'చిప్స్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('0ae2162d-100e-416c-ac17-94c45839eebd', 'te', 'మిఠాయి') on conflict do nothing;
-- k035: We hear with our…
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('ad923266-20a1-455e-a9f9-fe2130818ef3', (select id from categories where slug = 'kids'), 'single', 'We hear with our…', '{}'::jsonb, (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general', (select id from subcategories where id = '884e4df6-daf2-4820-a232-ac7bb8ab5271'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('ccfca320-5a8c-457b-aef0-a7efec7981a4', 'ad923266-20a1-455e-a9f9-fe2130818ef3', 0, 'Nose') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('1907cd64-9fd2-4da4-aae3-da232ebd2a1b', 'ad923266-20a1-455e-a9f9-fe2130818ef3', 1, 'Tongue') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('d7b08a7f-2e34-439a-a9b0-dd56cc155d7b', 'ad923266-20a1-455e-a9f9-fe2130818ef3', 2, 'Ears') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('b59589c9-807e-4f33-a4a3-d6a8b24265db', 'ad923266-20a1-455e-a9f9-fe2130818ef3', 3, 'Eyes') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('ad923266-20a1-455e-a9f9-fe2130818ef3', array['d7b08a7f-2e34-439a-a9b0-dd56cc155d7b']::uuid[], 'We hear with our ears.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('ad923266-20a1-455e-a9f9-fe2130818ef3', 'te', 'మనం దేనితో వింటాం?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('ccfca320-5a8c-457b-aef0-a7efec7981a4', 'te', 'ముక్కు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('1907cd64-9fd2-4da4-aae3-da232ebd2a1b', 'te', 'నాలుక') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('d7b08a7f-2e34-439a-a9b0-dd56cc155d7b', 'te', 'చెవులు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('b59589c9-807e-4f33-a4a3-d6a8b24265db', 'te', 'కళ్ళు') on conflict do nothing;
-- k036: What colour do you get when you mix blue and yellow?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('1eb03475-92a4-4a64-a2a6-47367d23fdda', (select id from categories where slug = 'kids'), 'single', 'What colour do you get when you mix blue and yellow?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('e60a2baf-f5b6-45eb-a1db-f05fcb38978f', '1eb03475-92a4-4a64-a2a6-47367d23fdda', 0, 'Purple') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('292ee005-a805-4b16-a658-341e5ca48038', '1eb03475-92a4-4a64-a2a6-47367d23fdda', 1, 'Orange') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('b22a6c86-af9e-4e55-adb6-e478f14f1c74', '1eb03475-92a4-4a64-a2a6-47367d23fdda', 2, 'Pink') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('dec04a91-9003-4a2b-a2b4-8603380af362', '1eb03475-92a4-4a64-a2a6-47367d23fdda', 3, 'Green') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('1eb03475-92a4-4a64-a2a6-47367d23fdda', array['dec04a91-9003-4a2b-a2b4-8603380af362']::uuid[], 'Blue and yellow make green.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('1eb03475-92a4-4a64-a2a6-47367d23fdda', 'te', 'నీలం, పసుపు కలిపితే ఏ రంగు వస్తుంది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('e60a2baf-f5b6-45eb-a1db-f05fcb38978f', 'te', 'ఊదా') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('292ee005-a805-4b16-a658-341e5ca48038', 'te', 'నారింజ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('b22a6c86-af9e-4e55-adb6-e478f14f1c74', 'te', 'గులాబీ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('dec04a91-9003-4a2b-a2b4-8603380af362', 'te', 'ఆకుపచ్చ') on conflict do nothing;
-- k037: What colour is a ripe banana?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', (select id from categories where slug = 'kids'), 'single', 'What colour is a ripe banana?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('6d359f05-c800-475e-a6fc-cf1463cd40cb', 'da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', 0, 'Yellow') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('1215fb46-c7fb-494d-a089-462632ff2658', 'da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', 1, 'Blue') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('b391c4fc-b902-428a-af5e-22dca9cf5524', 'da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', 2, 'Red') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('8224c1b5-26de-4f2b-a3f1-f4a3add505ef', 'da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', 3, 'Black') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', array['6d359f05-c800-475e-a6fc-cf1463cd40cb']::uuid[], 'Ripe bananas are yellow.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('da3b8814-4cbe-4a85-aac4-a3ae2f7c3396', 'te', 'పండిన అరటిపండు ఏ రంగులో ఉంటుంది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('6d359f05-c800-475e-a6fc-cf1463cd40cb', 'te', 'పసుపు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('1215fb46-c7fb-494d-a089-462632ff2658', 'te', 'నీలం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('b391c4fc-b902-428a-af5e-22dca9cf5524', 'te', 'ఎరుపు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('8224c1b5-26de-4f2b-a3f1-f4a3add505ef', 'te', 'నలుపు') on conflict do nothing;
-- k038: Which traffic light colour means stop?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('4e60d5c9-7692-4c38-aff2-aebacc41e422', (select id from categories where slug = 'kids'), 'single', 'Which traffic light colour means stop?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('42424d31-6714-403e-a253-cee32044e465', '4e60d5c9-7692-4c38-aff2-aebacc41e422', 0, 'Blue') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('1fac7253-cd9f-4083-a0a9-e2ea54752368', '4e60d5c9-7692-4c38-aff2-aebacc41e422', 1, 'Red') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('df816e3e-8343-4bc9-a1a5-3f1978d013bb', '4e60d5c9-7692-4c38-aff2-aebacc41e422', 2, 'Green') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('294e61a3-c627-4539-a816-65509a5d40a5', '4e60d5c9-7692-4c38-aff2-aebacc41e422', 3, 'Yellow') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('4e60d5c9-7692-4c38-aff2-aebacc41e422', array['1fac7253-cd9f-4083-a0a9-e2ea54752368']::uuid[], 'Red means stop, green means go.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('4e60d5c9-7692-4c38-aff2-aebacc41e422', 'te', 'ట్రాఫిక్ లైట్‌లో ఏ రంగు అంటే ఆగమని అర్థం?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('42424d31-6714-403e-a253-cee32044e465', 'te', 'నీలం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('1fac7253-cd9f-4083-a0a9-e2ea54752368', 'te', 'ఎరుపు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('df816e3e-8343-4bc9-a1a5-3f1978d013bb', 'te', 'ఆకుపచ్చ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('294e61a3-c627-4539-a816-65509a5d40a5', 'te', 'పసుపు') on conflict do nothing;
-- k039: What do we use to write on a blackboard?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('a92f131f-1674-46da-a8b7-26f38201d816', (select id from categories where slug = 'kids'), 'single', 'What do we use to write on a blackboard?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('5525b134-5f79-4a18-ab59-bd76b4f32fe8', 'a92f131f-1674-46da-a8b7-26f38201d816', 0, 'Brush') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('7b79a1cf-74f5-409d-a0e4-1de01b45f230', 'a92f131f-1674-46da-a8b7-26f38201d816', 1, 'Pen') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('e75a4b22-94df-4080-a53c-929b565bd4e1', 'a92f131f-1674-46da-a8b7-26f38201d816', 2, 'Chalk') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('3b86b27d-e62a-4129-add7-61fae2d5f8a0', 'a92f131f-1674-46da-a8b7-26f38201d816', 3, 'Crayon') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('a92f131f-1674-46da-a8b7-26f38201d816', array['e75a4b22-94df-4080-a53c-929b565bd4e1']::uuid[], 'We write on a blackboard with chalk.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('a92f131f-1674-46da-a8b7-26f38201d816', 'te', 'నల్లబల్లపై రాయడానికి మనం ఏమి ఉపయోగిస్తాం?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('5525b134-5f79-4a18-ab59-bd76b4f32fe8', 'te', 'బ్రష్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('7b79a1cf-74f5-409d-a0e4-1de01b45f230', 'te', 'పెన్') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('e75a4b22-94df-4080-a53c-929b565bd4e1', 'te', 'సుద్ద') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('3b86b27d-e62a-4129-add7-61fae2d5f8a0', 'te', 'క్రేయాన్') on conflict do nothing;
-- k040: Which vehicle flies in the sky?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('d6720567-a423-41c5-a980-c339a6347d87', (select id from categories where slug = 'kids'), 'single', 'Which vehicle flies in the sky?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('a6ea682e-78e9-4e6b-a0c0-34c950f9abb5', 'd6720567-a423-41c5-a980-c339a6347d87', 0, 'Bus') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9b094a1f-3bc9-41fa-a9d6-24846eb4ce36', 'd6720567-a423-41c5-a980-c339a6347d87', 1, 'Train') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('87f7f4cb-61b6-4b96-aa37-b4eab7f71bda', 'd6720567-a423-41c5-a980-c339a6347d87', 2, 'Boat') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9059c6d7-466c-41c0-a401-21d86afbaaeb', 'd6720567-a423-41c5-a980-c339a6347d87', 3, 'Aeroplane') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('d6720567-a423-41c5-a980-c339a6347d87', array['9059c6d7-466c-41c0-a401-21d86afbaaeb']::uuid[], 'Aeroplanes fly in the sky.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('d6720567-a423-41c5-a980-c339a6347d87', 'te', 'ఆకాశంలో ఎగిరే వాహనం ఏది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('a6ea682e-78e9-4e6b-a0c0-34c950f9abb5', 'te', 'బస్సు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9b094a1f-3bc9-41fa-a9d6-24846eb4ce36', 'te', 'రైలు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('87f7f4cb-61b6-4b96-aa37-b4eab7f71bda', 'te', 'పడవ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9059c6d7-466c-41c0-a401-21d86afbaaeb', 'te', 'విమానం') on conflict do nothing;
-- k041: What colour is grass?
insert into questions (id, category_id, type, text, extras, draft_subcategory_id, draft_level, pub_subcategory_id, pub_level) values ('514b1eba-75d6-4d7f-a996-514a8c92cacb', (select id from categories where slug = 'kids'), 'single', 'What colour is grass?', '{}'::jsonb, (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general', (select id from subcategories where id = 'ed1c0b21-5268-4afa-a245-7e7dc74e9de5'), 'general') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('df6d729e-95be-461a-a134-15225bfc232f', '514b1eba-75d6-4d7f-a996-514a8c92cacb', 0, 'Green') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('12f17a17-cc39-450d-ab41-436beabbea5c', '514b1eba-75d6-4d7f-a996-514a8c92cacb', 1, 'Blue') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('9e951e48-1d79-414c-a8bc-8cadbe397500', '514b1eba-75d6-4d7f-a996-514a8c92cacb', 2, 'White') on conflict (id) do nothing;
insert into question_options (id, question_id, position, text) values ('73a0a543-c111-40bc-a7e8-5017310ee1a6', '514b1eba-75d6-4d7f-a996-514a8c92cacb', 3, 'Pink') on conflict (id) do nothing;
insert into question_keys (question_id, correct_option_ids, explanation) values ('514b1eba-75d6-4d7f-a996-514a8c92cacb', array['df6d729e-95be-461a-a134-15225bfc232f']::uuid[], 'Grass is green.') on conflict (question_id) do nothing;
insert into question_translations (question_id, lang, text, extras) values ('514b1eba-75d6-4d7f-a996-514a8c92cacb', 'te', 'గడ్డి ఏ రంగులో ఉంటుంది?', '{}'::jsonb) on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('df6d729e-95be-461a-a134-15225bfc232f', 'te', 'ఆకుపచ్చ') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('12f17a17-cc39-450d-ab41-436beabbea5c', 'te', 'నీలం') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('9e951e48-1d79-414c-a8bc-8cadbe397500', 'te', 'తెలుపు') on conflict do nothing;
insert into option_translations (option_id, lang, text) values ('73a0a543-c111-40bc-a7e8-5017310ee1a6', 'te', 'గులాబీ') on conflict do nothing;

commit;

-- Put the Kids questions into the Kids quiz (only those not in any quiz yet).
update public.questions q set quiz_pools = array['kids']
  from public.categories c
 where c.id = q.category_id and c.slug = 'kids' and q.quiz_pools = '{}';

notify pgrst, 'reload schema';
