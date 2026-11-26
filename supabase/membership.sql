-- Everything Sound Academy: free accounts and the monthly membership.
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run. Safe to run again.
-- Run it after courses.sql (and after mailing.sql if you use it).
--
-- The plans (keep these numbers the same as js/plans.js):
--   free     anyone with an email. All of Music Theory. 10 pieces of feedback from the teacher, in total.
--   member   £29 a month, cancel any time: 2 group sessions and one 30-minute private session a month,
--            the Recording course, and 30 pieces of feedback a month.
--   class    students who joined with a class code: treated like members, and they pay nothing.
--   teacher  no limits.
-- For now the teacher turns a membership on or off from the Students page (after Stripe says someone
-- subscribed or cancelled). Later a Stripe webhook can do the same through the same table.

-- ---------- Anyone can sign up; a class code is optional ----------
do $$
declare k text;
begin
  for k in select conname from pg_constraint where conrelid = 'public.enrolments'::regclass and contype = 'c' loop
    execute format('alter table public.enrolments drop constraint %I', k);
  end loop;
end $$;
alter table public.enrolments add constraint enrolments_source_ok check (source in ('code', 'paid', 'teacher', 'open'));

alter table public.profiles add column if not exists newsletter boolean;
alter table public.profiles add column if not exists newsletter_at timestamptz;

-- No code: the account joins Music Theory as a free account. A code that is wrong still fails,
-- so a student who mistypes it finds out (instead of silently missing their class).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  typed text := trim(coalesce(new.raw_user_meta_data ->> 'class_code', ''));
  c text;
  n boolean;
begin
  if typed <> '' then
    select course_id into c from private.course_codes where code = typed;
    if c is null then raise exception 'Invalid class code'; end if;
  end if;
  n := case new.raw_user_meta_data ->> 'newsletter' when 'true' then true when 'false' then false else null end;
  insert into public.profiles (id, full_name, newsletter, newsletter_at)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), n, case when n is null then null else now() end);
  if c is null then
    insert into public.enrolments (user_id, course_id, source) values (new.id, 'music-theory', 'open') on conflict do nothing;
  else
    insert into public.enrolments (user_id, course_id, source) values (new.id, c, 'code') on conflict do nothing;
    -- Every class student can use Music Theory too.
    insert into public.enrolments (user_id, course_id, source) values (new.id, 'music-theory', 'code') on conflict do nothing;
  end if;
  return new;
end;
$$;

-- ---------- Memberships ----------
create table if not exists public.memberships (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  source text not null default 'teacher' check (source in ('teacher', 'stripe')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  note text not null default '',
  stripe_customer text,
  stripe_subscription text,
  updated_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
drop policy if exists "memberships: read own, teacher reads all" on public.memberships;
create policy "memberships: read own, teacher reads all" on public.memberships
  for select to authenticated using (user_id = auth.uid() or public.is_teacher());
revoke insert, update, delete on public.memberships from anon, authenticated;
grant select on public.memberships to authenticated;

-- Which plan an account is on: 'teacher', 'member', 'class' or 'free'.
create or replace function private.plan_of(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.profiles where id = uid and role = 'teacher') then 'teacher'
    when exists (select 1 from public.memberships where user_id = uid and status = 'active') then 'member'
    when exists (select 1 from public.enrolments where user_id = uid and source in ('code', 'teacher')) then 'class'
    else 'free'
  end;
$$;

-- Feedback limits. Recording work is left out: that course has its own rules.
create or replace function private.feedback_limit(p_plan text) returns int
language sql immutable as $$
  select case p_plan when 'free' then 10 when 'teacher' then null else 30 end;
$$;
create or replace function private.feedback_used(uid uuid, p_plan text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.submissions
  where student_id = uid and course_id <> 'recording'
    and (p_plan = 'free' or created_at >= date_trunc('month', now()));
$$;

-- Before a submission is saved: is there feedback left on this account's plan?
create or replace function private.check_feedback_left() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  p text;
  lim int;
begin
  if new.course_id = 'recording' then return new; end if;
  p := private.plan_of(new.student_id);
  lim := private.feedback_limit(p);
  if lim is not null and private.feedback_used(new.student_id, p) >= lim then
    raise exception 'Feedback limit reached (%)', p;
  end if;
  return new;
end;
$$;
drop trigger if exists check_feedback_left on public.submissions;
create trigger check_feedback_left before insert on public.submissions
  for each row execute function private.check_feedback_left();

-- The signed-in account's plan and how much feedback is left.
create or replace function public.my_plan()
returns table (plan text, feedback_used int, feedback_limit int, per_month boolean, member_since timestamptz)
language sql stable security definer set search_path = public, private as $$
  select p, private.feedback_used(auth.uid(), p), private.feedback_limit(p), p <> 'free',
         (select started_at from public.memberships where user_id = auth.uid() and status = 'active')
  from (select private.plan_of(auth.uid()) as p) x
  where auth.uid() is not null;
$$;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- Teacher: every student's plan and feedback used (for the Students page).
create or replace function public.class_plans()
returns table (user_id uuid, plan text, feedback_used int, feedback_limit int, member_since timestamptz, note text)
language plpgsql stable security definer set search_path = public, private as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can see plans'; end if;
  return query
    select pr.id, x.p, private.feedback_used(pr.id, x.p), private.feedback_limit(x.p), m.started_at, coalesce(m.note, '')
    from public.profiles pr
    cross join lateral (select private.plan_of(pr.id) as p) x
    left join public.memberships m on m.user_id = pr.id and m.status = 'active'
    where pr.role = 'student';
end;
$$;
revoke execute on function public.class_plans() from public, anon;
grant execute on function public.class_plans() to authenticated;

-- Teacher: start or end someone's membership. Starting it also opens the Recording course;
-- ending it closes Recording again, unless they joined Recording with a class code.
create or replace function public.set_membership(p_user uuid, p_active boolean, p_note text default '')
returns text
language plpgsql security definer set search_path = public, private as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can change memberships'; end if;
  if p_active then
    insert into public.memberships (user_id, status, source, started_at, ended_at, note, updated_at)
    values (p_user, 'active', 'teacher', now(), null, left(coalesce(p_note, ''), 200), now())
    on conflict (user_id) do update set status = 'active', started_at = case when public.memberships.status = 'active' then public.memberships.started_at else now() end,
      ended_at = null, note = left(coalesce(p_note, ''), 200), updated_at = now();
    insert into public.enrolments (user_id, course_id, source) values (p_user, 'recording', 'paid') on conflict do nothing;
    insert into public.enrolments (user_id, course_id, source) values (p_user, 'music-theory', 'open') on conflict do nothing;
  else
    update public.memberships set status = 'ended', ended_at = now(), updated_at = now() where user_id = p_user;
    delete from public.enrolments where user_id = p_user and course_id = 'recording' and source = 'paid';
  end if;
  return private.plan_of(p_user);
end;
$$;
revoke execute on function public.set_membership(uuid, boolean, text) from public, anon;
grant execute on function public.set_membership(uuid, boolean, text) to authenticated;

-- ---------- Chat: for class students and members (not every free account) ----------
create or replace function public.can_chat() returns boolean
language sql stable security definer set search_path = public, private as $$
  select auth.uid() is not null and private.plan_of(auth.uid()) in ('teacher', 'member', 'class');
$$;
grant execute on function public.can_chat() to authenticated;

create or replace function public.can_read_channel(ch text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_chat() and case
    when ch like 'course:%' then true
    when ch like 'dm:%' then ch = 'dm:' || auth.uid()::text or public.is_teacher()
    else false
  end;
$$;

create or replace function public.can_post_channel(ch text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_chat() and case
    when ch = 'course:announcements' then public.is_teacher()
    when ch like 'course:%' then true
    when ch like 'dm:%' then ch = 'dm:' || auth.uid()::text or public.is_teacher()
    else false
  end;
$$;
