-- ============================================================================
-- Seed data: the catalog plus a few SAMPLE questions so the exam flow can be
-- demoed. Exam durations and question counts are placeholders to confirm
-- against current JAMB/WAEC rules before launch.
-- Run once, after all migrations.
-- ============================================================================

insert into public.streams (code, name) values
  ('science',    'Science'),
  ('arts',       'Arts'),
  ('commercial', 'Commercial');

insert into public.subjects (slug, name) values
  ('english',     'Use of English'),
  ('mathematics', 'Mathematics'),
  ('physics',     'Physics'),
  ('chemistry',   'Chemistry'),
  ('biology',     'Biology'),
  ('economics',   'Economics'),
  ('government',  'Government'),
  ('literature',  'Literature in English'),
  ('crs',         'Christian Religious Studies'),
  ('commerce',    'Commerce'),
  ('accounting',  'Financial Accounting'),
  ('geography',   'Geography');

insert into public.exam_types (code, name, max_subjects, default_duration_minutes, is_active) values
  ('jamb', 'JAMB UTME', 4, 120, true),
  ('waec', 'WAEC WASSCE', 9, 60, true),
  ('neco', 'NECO SSCE', 9, 60, false);   -- shows as "Coming soon"

-- JAMB: every subject offered; English is compulsory with more questions.
insert into public.exam_type_subjects (exam_type_code, subject_id, question_count, is_compulsory)
select 'jamb', s.id,
       case when s.slug = 'english' then 60 else 40 end,
       s.slug = 'english'
  from public.subjects s;

-- WAEC: every subject offered, practice length of 50 questions each.
insert into public.exam_type_subjects (exam_type_code, subject_id, question_count, is_compulsory)
select 'waec', s.id, 50, s.slug in ('english', 'mathematics')
  from public.subjects s;

-- Stream suggestions (illustrative; students can change them freely).
insert into public.subject_recommendations (stream_code, subject_id, position)
select r.stream_code, s.id, r.position
  from (values
    ('science',    'english',     1), ('science',    'mathematics', 2),
    ('science',    'physics',     3), ('science',    'chemistry',   4),
    ('science',    'biology',     5),
    ('arts',       'english',     1), ('arts',       'literature',  2),
    ('arts',       'government',  3), ('arts',       'crs',         4),
    ('commercial', 'english',     1), ('commercial', 'mathematics', 2),
    ('commercial', 'economics',   3), ('commercial', 'commerce',    4),
    ('commercial', 'accounting',  5)
  ) as r(stream_code, slug, position)
  join public.subjects s on s.slug = r.slug;

-- ── Sample questions (one per subject used in the demo) ─────────────────────
-- Pattern for adding a question: question → its options → its answer key.
do $$
declare
  v_question uuid;
  v_correct  uuid;
begin
  -- Physics, with a formula option
  insert into public.questions (subject_id, topic, difficulty, body)
  select id, 'Motion', 'easy',
         'A car starts from rest and accelerates uniformly at 2 m/s² for 5 s. What distance does it cover?'
    from public.subjects where slug = 'physics'
  returning id into v_question;

  insert into public.question_options (question_id, label, content, content_format) values
    (v_question, 'A', '10 m', 'text'),
    (v_question, 'B', '25 m', 'text'),
    (v_question, 'C', '50 m', 'text'),
    (v_question, 'D', 's = \tfrac{1}{2}at^2 = 5\,\text{m}', 'latex');

  select id into v_correct from public.question_options where question_id = v_question and label = 'B';
  insert into public.answer_keys (question_id, correct_option_id, explanation)
  values (v_question, v_correct, 'From rest, s = ½at² = ½ × 2 × 5² = 25 m.');

  -- Mathematics
  insert into public.questions (subject_id, topic, difficulty, body)
  select id, 'Algebra', 'easy', 'Solve for x: 3x − 7 = 11'
    from public.subjects where slug = 'mathematics'
  returning id into v_question;

  insert into public.question_options (question_id, label, content) values
    (v_question, 'A', '4'),
    (v_question, 'B', '6'),
    (v_question, 'C', '18'),
    (v_question, 'D', '−6');

  select id into v_correct from public.question_options where question_id = v_question and label = 'B';
  insert into public.answer_keys (question_id, correct_option_id, explanation)
  values (v_question, v_correct, 'Add 7 to both sides: 3x = 18, then divide by 3: x = 6.');

  -- Use of English
  insert into public.questions (subject_id, topic, difficulty, body)
  select id, 'Vocabulary', 'medium',
         'Choose the word nearest in meaning to the underlined word: The manager was <u>adamant</u> about the deadline.'
    from public.subjects where slug = 'english'
  returning id into v_question;

  insert into public.question_options (question_id, label, content) values
    (v_question, 'A', 'unsure'),
    (v_question, 'B', 'relaxed'),
    (v_question, 'C', 'unyielding'),
    (v_question, 'D', 'angry');

  select id into v_correct from public.question_options where question_id = v_question and label = 'C';
  insert into public.answer_keys (question_id, correct_option_id, explanation)
  values (v_question, v_correct, '"Adamant" means refusing to change one''s mind, so "unyielding".');
end;
$$;
