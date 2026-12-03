-- ============================================================================
-- 01 · Roles
-- Who is allowed to do what. Kept in its own table (option B) so students
-- never have write access to the row that decides their permissions.
-- ============================================================================

-- Declaration order matters: Postgres compares enum values in this order,
-- so 'admin' > 'moderator' > 'member'. has_role() below relies on that.
create type public.app_role as enum ('member', 'moderator', 'admin');

-- Shared helper: keeps updated_at current on any table that has it.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- One row per user (one-to-one with auth.users).
create table public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'member',
  updated_at timestamptz not null default now()
);

create trigger user_roles_set_updated_at
  before update on public.user_roles
  for each row execute function public.set_updated_at();

-- "Does the signed-in user have at least this role?"
-- security definer: runs with the owner's rights, so it can read user_roles
-- without tripping over user_roles' own RLS policies (no recursion).
create function public.has_role(min_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role >= min_role
  );
$$;

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.user_roles enable row level security;

create policy "Users read their own role; admins read all"
  on public.user_roles for select
  to authenticated
  using (user_id = (select auth.uid()) or public.has_role('admin'));

-- No insert policy: rows are created by the new-user trigger (03_profiles).
-- Only admins may change a role. Students have no update path at all.
create policy "Admins change roles"
  on public.user_roles for update
  to authenticated
  using (public.has_role('admin'))
  with check (public.has_role('admin'));
