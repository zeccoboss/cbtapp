-- ============================================================================
-- 05 · Exam sessions (Architecture C: session → subject attempts → questions)
--
--   exam_sessions      one sitting (timer, exam type or free practice)
--   subject_attempts   one row per subject tab in that sitting (+ its score)
--   attempt_questions  one row per question served (+ the student's answer)
--
-- Students never insert these rows directly or mark their own answers:
-- start_exam_session() and submit_exam_session() do that on the server.
-- ============================================================================

create type public.session_status as enum ('in_progress', 'submitted');

create table public.exam_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  exam_type_code   text references public.exam_types (code) on update cascade,  -- null = free practice
  status           public.session_status not null default 'in_progress',
  duration_minutes smallint not null check (duration_minutes between 5 and 240),
  started_at       timestamptz not null default now(),
  submitted_at     timestamptz,
  -- submitted_at is filled exactly when the status is 'submitted'
  check ((status = 'submitted') = (submitted_at is not null))
);

-- "My history, newest first"
create index exam_sessions_user_started_idx on public.exam_sessions (user_id, started_at desc);

create table public.subject_attempts (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.exam_sessions (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  position   smallint not null,     -- tab order on the exam screen
  score      integer,               -- filled at submit
  max_score  integer,               -- filled at submit
  unique (session_id, subject_id),
  unique (session_id, position)
);

create index subject_attempts_subject_id_idx on public.subject_attempts (subject_id);

-- Served questions AND answers in one table, updated in place as the student answers.
create table public.attempt_questions (
  attempt_id         uuid not null references public.subject_attempts (id) on delete cascade,
  question_id        uuid not null references public.questions (id) on delete restrict,
  position           smallint not null,          -- question number within the subject
  selected_option_id uuid,                       -- null = not answered
  is_flagged         boolean not null default false,
  answered_at        timestamptz,
  is_correct         boolean,                    -- set once at submit, then frozen
  primary key (attempt_id, question_id),
  unique (attempt_id, position),
  -- The chosen option must belong to this question (skipped while it is null).
  foreign key (question_id, selected_option_id)
    references public.question_options (question_id, id)
);

-- Used by the answer-key review policy below.
create index attempt_questions_question_id_idx on public.attempt_questions (question_id);

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.exam_sessions     enable row level security;
alter table public.subject_attempts  enable row level security;
alter table public.attempt_questions enable row level security;

create policy "Users read their own sessions; admins read all"
  on public.exam_sessions for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role('admin'));

create policy "Users read their own subject attempts; admins read all"
  on public.subject_attempts for select to authenticated
  using (
    public.has_role('admin')
    or exists (
      select 1 from public.exam_sessions s
      where s.id = subject_attempts.session_id
        and s.user_id = (select auth.uid())
    )
  );

create policy "Users read their own answers; admins read all"
  on public.attempt_questions for select to authenticated
  using (
    public.has_role('admin')
    or exists (
      select 1
      from public.subject_attempts sa
      join public.exam_sessions s on s.id = sa.session_id
      where sa.id = attempt_questions.attempt_id
        and s.user_id = (select auth.uid())
    )
  );

-- Answering: only your own rows, only while the session is still in progress.
create policy "Users answer while their session is in progress"
  on public.attempt_questions for update to authenticated
  using (
    exists (
      select 1
      from public.subject_attempts sa
      join public.exam_sessions s on s.id = sa.session_id
      where sa.id = attempt_questions.attempt_id
        and s.user_id = (select auth.uid())
        and s.status = 'in_progress'
    )
  )
  with check (
    exists (
      select 1
      from public.subject_attempts sa
      join public.exam_sessions s on s.id = sa.session_id
      where sa.id = attempt_questions.attempt_id
        and s.user_id = (select auth.uid())
        and s.status = 'in_progress'
    )
  );

-- Column lock: students can only change their answer, flag and timestamp.
-- is_correct, position and question_id stay out of reach.
revoke update on public.attempt_questions from anon, authenticated;
grant update (selected_option_id, is_flagged, answered_at) on public.attempt_questions to authenticated;

-- Answer keys become readable for a question once the student has a
-- SUBMITTED session that contained it. Before submitting: nothing.
create policy "Users read keys for questions in their submitted sessions"
  on public.answer_keys for select to authenticated
  using (
    exists (
      select 1
      from public.attempt_questions aq
      join public.subject_attempts sa on sa.id = aq.attempt_id
      join public.exam_sessions s on s.id = sa.session_id
      where aq.question_id = answer_keys.question_id
        and s.user_id = (select auth.uid())
        and s.status = 'submitted'
    )
  );

-- ── start_exam_session ──────────────────────────────────────────────────────
-- Creates the session, one attempt per subject, and picks random active
-- questions for each, all in one transaction. Returns the new session id.
-- Called from the app with supabase.rpc('start_exam_session', {...}).
create function public.start_exam_session(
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
    select max_subjects, default_duration_minutes
      into v_max, v_duration
      from public.exam_types
     where code = p_exam_type_code and is_active;

    if not found then
      raise exception 'That exam type is not available';
    end if;

    if cardinality(p_subject_ids) > v_max then
      raise exception 'This exam allows at most % subjects', v_max;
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

-- ── submit_exam_session ─────────────────────────────────────────────────────
-- Marks every answer against the answer key, stores the scores and closes
-- the session. Safe to call twice (offline retries): the second call does nothing.
create function public.submit_exam_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner  uuid;
  v_status public.session_status;
begin
  select user_id, status into v_owner, v_status
    from public.exam_sessions
   where id = p_session_id
   for update;                      -- lock the row so two submits can't race

  if not found or v_owner is distinct from auth.uid() then
    raise exception 'Exam session not found';
  end if;

  if v_status = 'submitted' then
    return;
  end if;

  update public.attempt_questions aq
     set is_correct = coalesce(
           aq.selected_option_id = (
             select ak.correct_option_id
               from public.answer_keys ak
              where ak.question_id = aq.question_id
           ),
           false
         )
    from public.subject_attempts sa
   where sa.id = aq.attempt_id
     and sa.session_id = p_session_id;

  update public.subject_attempts sa
     set score = totals.score,
         max_score = totals.max_score
    from (
      select aq.attempt_id,
             sum(case when aq.is_correct then q.marks else 0 end)::integer as score,
             sum(q.marks)::integer as max_score
        from public.attempt_questions aq
        join public.questions q on q.id = aq.question_id
        join public.subject_attempts sa2 on sa2.id = aq.attempt_id
       where sa2.session_id = p_session_id
       group by aq.attempt_id
    ) as totals
   where sa.id = totals.attempt_id;

  update public.exam_sessions
     set status = 'submitted',
         submitted_at = now()
   where id = p_session_id;
end;
$$;

-- Postgres lets everyone run new functions by default. Only signed-in users should.
revoke execute on function public.start_exam_session(uuid[], text, integer, integer) from public, anon;
revoke execute on function public.submit_exam_session(uuid) from public, anon;
grant execute on function public.start_exam_session(uuid[], text, integer, integer) to authenticated;
grant execute on function public.submit_exam_session(uuid) to authenticated;
