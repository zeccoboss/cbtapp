-- ============================================================================
-- 0011_admin_users.sql
-- Users and roles, for admins only.
--
-- WHY FUNCTIONS
--   1. Emails live in auth.users, which the browser can never read. Only a
--      security definer function can join them with profiles and roles.
--   2. Changing a role is the most powerful action in the app, so the safety
--      rules sit in the database where they can't be skipped from the console.
--
-- SAFETY RULES for admin_set_user_role
--   - Admins only (moderators cannot promote anyone, including themselves).
--   - You cannot change your OWN role. This also means the last admin can never
--     demote themselves: demoting someone else always leaves you as an admin.
--   - The role must be one of member, moderator, admin.
--
-- Safe to run twice (create or replace). No table changes.
-- ============================================================================


-- ── Who may call these ──────────────────────────────────────────────────────
create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
      from public.user_roles ur
     where ur.user_id = auth.uid()
       and ur.role::text = 'admin'
  ) then
    raise exception 'Only admins can manage users.';
  end if;
end;
$$;


-- ── 1. List users (search, role filter, paging) ─────────────────────────────
-- A user with no user_roles row is shown as a member (that is what the app does too).
create or replace function public.admin_list_users(
  p_search text    default null,
  p_role   text    default 'all',      -- 'all' | 'member' | 'moderator' | 'admin'
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  user_id        uuid,
  email          text,
  display_name   text,
  role           text,
  exams_started  bigint,
  joined_at      timestamptz,
  total_count    bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.assert_admin();

  return query
  select u.id,
         u.email::text,
         p.display_name::text,
         coalesce(ur.role::text, 'member'),
         (select count(*) from public.exam_sessions es where es.user_id = u.id),
         u.created_at::timestamptz,
         count(*) over ()
    from auth.users u
    left join public.profiles   p  on p.id = u.id
    left join public.user_roles ur on ur.user_id = u.id
   where (coalesce(p_role, 'all') = 'all' or coalesce(ur.role::text, 'member') = p_role)
     and (   coalesce(btrim(p_search), '') = ''
          or u.email        ilike '%' || btrim(p_search) || '%'
          or p.display_name ilike '%' || btrim(p_search) || '%')
   order by u.created_at desc, u.id
   limit  least(greatest(coalesce(p_limit, 20), 1), 100)
   offset greatest(coalesce(p_offset, 0), 0);
end;
$$;


-- ── 2. Change a user's role ─────────────────────────────────────────────────
create or replace function public.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows bigint;
begin
  perform public.assert_admin();

  if p_role is null or p_role not in ('member', 'moderator', 'admin') then
    raise exception 'Pick a role: member, moderator or admin.';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'You can''t change your own role. Ask another admin.';
  end if;

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'We couldn''t find that user.';
  end if;

  -- format(%L) writes the role as a plain quoted literal, which Postgres converts
  -- to whatever enum type user_roles.role uses. (p_role is already checked above.)
  execute format('update public.user_roles set role = %L where user_id = %L', p_role, p_user_id);
  get diagnostics v_rows = row_count;

  -- The signup trigger normally creates the row; this covers an account without one.
  if v_rows = 0 then
    execute format('insert into public.user_roles (user_id, role) values (%L, %L)', p_user_id, p_role);
  end if;
end;
$$;


-- ── Who may run them ────────────────────────────────────────────────────────
revoke all on function public.assert_admin()                           from public, anon;
revoke all on function public.admin_list_users(text, text, integer, integer) from public, anon;
revoke all on function public.admin_set_user_role(uuid, text)          from public, anon;

grant execute on function public.admin_list_users(text, text, integer, integer) to authenticated;
grant execute on function public.admin_set_user_role(uuid, text)       to authenticated;
