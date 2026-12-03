-- ============================================================================
-- 20261205000600_grants.sql
-- Table privileges: WHICH ACTIONS each role may attempt on each table.
--
-- Two locks on every table, and a request must pass both:
--   1. GRANT  (this file)  → may this role select/insert/update/delete here at all?
--   2. RLS    (policies)   → if yes, WHICH ROWS?
--
-- Older Supabase projects granted everything to anon/authenticated by default
-- and left all the work to RLS. Newer projects don't, so we grant explicitly,
-- and only what the app actually does. Writes that go through security definer
-- functions (signup trigger, start/submit exam) need no grant here.
-- ============================================================================

-- ── Roles ───────────────────────────────────────────────────────────────────
-- read own role (sidebar, guards); admins change roles (RLS checks admin)
grant select, update on public.user_roles to authenticated;

-- ── Catalog ─────────────────────────────────────────────────────────────────
-- everyone reads (even logged out); admins manage (RLS checks admin)
grant select on
  public.streams, public.subjects, public.exam_types,
  public.exam_type_subjects, public.subject_recommendations
to anon, authenticated;

grant insert, update, delete on
  public.streams, public.subjects, public.exam_types,
  public.exam_type_subjects, public.subject_recommendations
to authenticated;

-- ── Profiles ────────────────────────────────────────────────────────────────
-- read only here; UPDATE is already granted per column in 000300
-- (display_name, stream_code). Insert happens in the signup trigger.
grant select on public.profiles to authenticated;

-- saved subjects: saveSubjects() adds (upsert) and removes rows
grant select, insert, delete on public.user_subjects to authenticated;

-- ── Question bank ───────────────────────────────────────────────────────────
-- members read questions/options; moderators manage all three (RLS decides).
-- answer_keys select is hidden by RLS until the student's session is submitted.
grant select, insert, update, delete on
  public.questions, public.question_options, public.answer_keys
to authenticated;

-- ── Exams ───────────────────────────────────────────────────────────────────
-- created and marked by start_exam_session / submit_exam_session (security
-- definer), so students only read. attempt_questions UPDATE is already granted
-- per column in 000500 (selected_option_id, is_flagged, answered_at).
grant select on
  public.exam_sessions, public.subject_attempts, public.attempt_questions
to authenticated;
