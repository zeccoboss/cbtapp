-- ============================================================================
-- 20261205000800_start_exam_min_subjects.sql
-- start_exam_session now enforces the exam's minimum number of subjects
-- (exam_types.min_subjects, added in 000700). Same signature as before, so
-- create or replace keeps the existing execute grants.
-- ============================================================================

create or replace function public.start_exam_session(
  p_subject_ids           uuid[],
  p_exam_type_code        text default null,   -- null = free practice
  p_duration_minutes      integer default null,
  p_questions_per_subject integer default 20   -- free practice only
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user       uuid := auth.uid();
  v_session_id uuid;
  v_attempt_id uuid;
  v_subject_id uuid;
  v_position   integer := 0;
  v_count      integer;
  v_min        integer;   -- NEW
  v_max        integer;
  v_duration   integer;
begin
  if v_user is null then
    raise exception 'You need to be logged in to start an exam';
  end if;

  if p_subject_ids is null or cardinality(p_subject_ids) = 0 then
    raise exception 'Pick at least one subject';
  end if;

  if cardinality(array(select distinct unnest(p_subject_ids))) <> cardinality(p_subject_ids) then
    raise exception 'A subject was picked twice';
  end if;

  if exists (
    select 1 from unnest(p_subject_ids) as picked(id)
    where not exists (select 1 from public.subjects s where s.id = picked.id)
  ) then
    raise exception 'Unknown subject';
  end if;

  if p_exam_type_code is not null then
    select min_subjects, max_subjects, default_duration_minutes   -- NEW: min_subjects
      into v_min, v_max, v_duration
      from public.exam_types
     where code = p_exam_type_code and is_active;

    if not found then
      raise exception 'That exam type is not available';
    end if;

    -- NEW: range check replaces the old "at most" check
    if cardinality(p_subject_ids) not between v_min and v_max then
      if v_min = v_max then
        raise exception 'This exam needs exactly % subjects', v_min;
      else
        raise exception 'This exam needs between % and % subjects', v_min, v_max;
      end if;
    end if;

    if exists (
      select 1 from public.exam_type_subjects
      where exam_type_code = p_exam_type_code
        and is_compulsory
        and subject_id <> all (p_subject_ids)
    ) then
      raise exception 'A compulsory subject for this exam is missing';
    end if;

    if exists (
      select 1 from unnest(p_subject_ids) as picked(id)
      where not exists (
        select 1 from public.exam_type_subjects ets
        where ets.exam_type_code = p_exam_type_code and ets.subject_id = picked.id
      )
    ) then
      raise exception 'One of the subjects is not offered for this exam';
    end if;
  end if;

  v_duration := coalesce(p_duration_minutes, v_duration, 30);

  insert into public.exam_sessions (user_id, exam_type_code, duration_minutes)
  values (v_user, p_exam_type_code, v_duration)
  returning id into v_session_id;

  foreach v_subject_id in array p_subject_ids loop
    v_position := v_position + 1;

    if p_exam_type_code is not null then
      select question_count into v_count
        from public.exam_type_subjects
       where exam_type_code = p_exam_type_code and subject_id = v_subject_id;
    else
      v_count := least(greatest(coalesce(p_questions_per_subject, 20), 1), 100);
    end if;

    insert into public.subject_attempts (session_id, subject_id, position)
    values (v_session_id, v_subject_id, v_position)
    returning id into v_attempt_id;

    insert into public.attempt_questions (attempt_id, question_id, position)
    select v_attempt_id, picked.id, row_number() over (order by picked.shuffle)
      from (
        select q.id, random() as shuffle
          from public.questions q
         where q.subject_id = v_subject_id and q.is_active
         order by shuffle
         limit v_count
      ) as picked;

    if not found then
      raise exception 'There are no questions for one of the subjects yet';
    end if;
  end loop;

  return v_session_id;
end;
$$;