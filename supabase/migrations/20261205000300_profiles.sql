-- ============================================================================
-- 03 · Profiles
-- The student's own data (name, stream) and their saved subject selection.
-- auth.users belongs to Supabase; we never add columns to it.
-- ============================================================================

-- One-to-one with auth.users: the profile's id IS the user's id.
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),   -- asked after first login
  stream_code  text references public.streams (code) on update cascade on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- The student's saved subject selection (one saved set per user for now).
-- Many-to-many between users and subjects. Recommendations are separate.
create table public.user_subjects (
  user_id    uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

create index user_subjects_subject_id_idx on public.user_subjects (subject_id);

-- ── New user setup ──────────────────────────────────────────────────────────
-- Fires when Supabase Auth creates a user: gives them a profile and the
-- 'member' role. security definer because the new user can't insert these.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_roles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.profiles      enable row level security;
alter table public.user_subjects enable row level security;

create policy "Users read their own profile; admins read all"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or public.has_role('admin'));

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Column lock: students may only change these two columns, never id or dates.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, stream_code) on public.profiles to authenticated;

create policy "Users manage their own saved subjects"
  on public.user_subjects for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
