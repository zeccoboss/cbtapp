-- ============================================================================
-- 02 · Catalog
-- The fixed "menu" of the app: academic streams, subjects, exam types,
-- which subjects each exam offers, and which subjects each stream suggests.
-- Everyone can read it; only admins change it.
-- ============================================================================

-- Academic streams (student tracks). NOT exam types.
create table public.streams (
  code text primary key check (code ~ '^[a-z_]+$'),   -- 'science'
  name text not null unique                           -- 'Science'
);

create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9_]+$'),  -- 'physics' (was courseCode in the JSON)
  name       text not null unique,                                -- 'Physics'
  created_at timestamptz not null default now()
);

-- Formal exams. Free practice is NOT a row here: a session with no exam type.
create table public.exam_types (
  code                     text primary key check (code ~ '^[a-z_]+$'),  -- 'jamb'
  name                     text not null unique,                         -- 'JAMB UTME'
  max_subjects             smallint not null check (max_subjects > 0),
  default_duration_minutes smallint not null check (default_duration_minutes > 0),
  is_active                boolean not null default true                 -- false = "Coming soon"
);

-- Many-to-many: which subjects an exam offers, and its rules for each.
create table public.exam_type_subjects (
  exam_type_code text not null references public.exam_types (code) on update cascade on delete cascade,
  subject_id     uuid not null references public.subjects (id) on delete cascade,
  question_count smallint not null check (question_count > 0),
  is_compulsory  boolean not null default false,       -- e.g. English in JAMB
  primary key (exam_type_code, subject_id)
);

-- Many-to-many: subjects suggested for a stream. Suggestions only, never rules.
create table public.subject_recommendations (
  stream_code text not null references public.streams (code) on update cascade on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  position    smallint not null default 0,             -- display order
  primary key (stream_code, subject_id)
);

-- The primary keys above start with exam_type_code / stream_code, so lookups
-- by those are indexed already. Lookups by subject need their own index.
create index exam_type_subjects_subject_id_idx on public.exam_type_subjects (subject_id);
create index subject_recommendations_subject_id_idx on public.subject_recommendations (subject_id);

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.streams                 enable row level security;
alter table public.subjects                enable row level security;
alter table public.exam_types              enable row level security;
alter table public.exam_type_subjects      enable row level security;
alter table public.subject_recommendations enable row level security;

create policy "Anyone reads streams"         on public.streams                 for select to anon, authenticated using (true);
create policy "Anyone reads subjects"        on public.subjects                for select to anon, authenticated using (true);
create policy "Anyone reads exam types"      on public.exam_types              for select to anon, authenticated using (true);
create policy "Anyone reads exam subjects"   on public.exam_type_subjects      for select to anon, authenticated using (true);
create policy "Anyone reads recommendations" on public.subject_recommendations for select to anon, authenticated using (true);

create policy "Admins manage streams"         on public.streams                 for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins manage subjects"        on public.subjects                for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins manage exam types"      on public.exam_types              for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins manage exam subjects"   on public.exam_type_subjects      for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins manage recommendations" on public.subject_recommendations for all to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
