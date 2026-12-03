-- ============================================================================
-- 04 · Questions
-- Questions belong to a subject (not to an exam type). Options are their own
-- rows so they can hold formulas and images. The correct answer lives in a
-- separate table that students cannot read until they have submitted.
-- ============================================================================

-- How a piece of text should be rendered. 'latex' covers formulas.
create type public.content_format as enum ('text', 'latex');
create type public.difficulty as enum ('easy', 'medium', 'hard');

create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null references public.subjects (id) on delete restrict,
  topic       text,
  difficulty  public.difficulty not null default 'medium',
  body        text not null,
  body_format public.content_format not null default 'text',
  image_url   text,
  marks       smallint not null default 1 check (marks > 0),
  is_active   boolean not null default true,  -- retire instead of delete once used
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger questions_set_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

-- Serving questions: "active questions for this subject". Partial index.
create index questions_active_subject_idx on public.questions (subject_id) where is_active;

-- One-to-many: a question has several options.
create table public.question_options (
  id             uuid primary key default gen_random_uuid(),
  question_id    uuid not null references public.questions (id) on delete cascade,
  label          char(1) not null check (label in ('A', 'B', 'C', 'D', 'E')),
  content        text not null,
  content_format public.content_format not null default 'text',
  image_url      text,
  unique (question_id, label),   -- no two "A"s on one question
  unique (question_id, id)       -- lets other tables prove "this option belongs to this question"
);

-- One-to-one with questions: the correct option and its explanation.
create table public.answer_keys (
  question_id       uuid primary key references public.questions (id) on delete cascade,
  correct_option_id uuid not null,
  explanation       text,
  -- Composite foreign key: the correct option must be an option OF THIS question.
  foreign key (question_id, correct_option_id)
    references public.question_options (question_id, id)
);

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.questions        enable row level security;
alter table public.question_options enable row level security;
alter table public.answer_keys      enable row level security;

-- Question text is not secret (the answer key is), and old sessions must still
-- show retired questions in their review, so signed-in users read all of them.
create policy "Signed-in users read questions"
  on public.questions for select to authenticated using (true);

create policy "Signed-in users read options"
  on public.question_options for select to authenticated using (true);

create policy "Moderators manage questions"
  on public.questions for all to authenticated
  using (public.has_role('moderator')) with check (public.has_role('moderator'));

create policy "Moderators manage options"
  on public.question_options for all to authenticated
  using (public.has_role('moderator')) with check (public.has_role('moderator'));

create policy "Moderators manage answer keys"
  on public.answer_keys for all to authenticated
  using (public.has_role('moderator')) with check (public.has_role('moderator'));

-- The student read policy for answer_keys is in 05_exam_sessions, because it
-- depends on tables created there.
