-- Strict exam rules: a specified exam needs a minimum number of subjects,
-- not just a maximum. Free practice (no exam type) is unaffected.

alter table public.exam_types
  add column min_subjects smallint not null default 1
  check (min_subjects >= 1);

alter table public.exam_types
  add constraint exam_types_min_lte_max check (min_subjects <= max_subjects);

update public.exam_types set min_subjects = 4 where code = 'jamb';  -- exactly 4
update public.exam_types set min_subjects = 8 where code = 'waec';  -- 8 to 9