-- 0017: the picture for the sample picture question.
-- The sample question "Identify the planet shown in the illustration." was saved without its picture,
-- so students saw the question with nothing to look at. This adds the picture (a ringed planet, Saturn).
-- Safe: it only fills a picture that is empty. It changes nothing else and deletes nothing.

update public.questions
   set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('image_url', 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0ODAgMzAwIj48cmVjdCB3aWR0aD0iNDgwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iIzBkMTIzMyIvPjxnIGZpbGw9IiNmZmYiIG9wYWNpdHk9Ii44Ij48Y2lyY2xlIGN4PSI0MCIgY3k9IjQwIiByPSIxLjYiLz48Y2lyY2xlIGN4PSIxMjAiIGN5PSIyNTAiIHI9IjEuMiIvPjxjaXJjbGUgY3g9IjQzMCIgY3k9IjYwIiByPSIxLjgiLz48Y2lyY2xlIGN4PSIzODAiIGN5PSIyNjAiIHI9IjEuMyIvPjxjaXJjbGUgY3g9IjcwIiBjeT0iMTgwIiByPSIxIi8+PGNpcmNsZSBjeD0iMzAwIiBjeT0iMzAiIHI9IjEuMiIvPjxjaXJjbGUgY3g9IjQ1MCIgY3k9IjE5MCIgcj0iMSIvPjwvZz48ZyB0cmFuc2Zvcm09InJvdGF0ZSgtMTggMjQwIDE1MCkiPjxlbGxpcHNlIGN4PSIyNDAiIGN5PSIxNTAiIHJ4PSIxOTAiIHJ5PSI0NCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjYzliMjdhIiBzdHJva2Utd2lkdGg9IjE0IiBvcGFjaXR5PSIuNTUiLz48Y2lyY2xlIGN4PSIyNDAiIGN5PSIxNTAiIHI9Ijg2IiBmaWxsPSIjZTNjOThkIi8+PHBhdGggZD0iTTE1OCAxMjhoMTY0TTE1NCAxNTBoMTcyTTE2MCAxNzJoMTYwIiBzdHJva2U9IiNjZmFlNmEiIHN0cm9rZS13aWR0aD0iMTAiIG9wYWNpdHk9Ii41NSIvPjxwYXRoIGQ9Ik01MCAxNTBhMTkwIDQ0IDAgMCAwIDM4MCAwIiBmaWxsPSJub25lIiBzdHJva2U9IiNlOGQ3YTgiIHN0cm9rZS13aWR0aD0iMTQiLz48L2c+PC9zdmc+')
 where id = 'e75d3ccc-d692-4023-acd6-598d35273318'
   and coalesce(extras->>'image_url', '') = '';

-- Check: picture questions that still have no picture (should be 0 rows).
select id, text from public.questions
 where type = 'image' and coalesce(extras->>'image_url', '') = '';
