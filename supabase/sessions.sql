-- Everything Sound Academy: live sessions and booking.
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run. Safe to run again.
-- Run it after membership.sql.
--
-- The teacher adds sessions (group or private) with a date, length, seats and a meeting link.
-- Members and class students book them on the Membership page, up to their monthly allowance:
--   2 group sessions and 1 private session in each calendar month (UK time) — keep the same as js/plans.js.
-- Cancelling 24 hours or more before gives the session back. Free accounts can see sessions but not book.
-- The meeting link is only shown to the people booked on that session (and the teacher).
-- Everything goes through the functions below; the website can't read or write the tables directly.

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('group', 'private')),
  title text not null default '',
  starts_at timestamptz not null,
  minutes int not null default 60 check (minutes between 10 and 240),
  seats int not null default 8 check (seats between 1 and 100),
  link text not null default '',
  notes text not null default '',
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sessions_starts_idx on public.sessions (starts_at);

create table if not exists public.bookings (
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  booked_at timestamptz not null default now(),
  cancelled_at timestamptz,
  primary key (session_id, user_id)
);
create index if not exists bookings_user_idx on public.bookings (user_id);

alter table public.sessions enable row level security;
alter table public.bookings enable row level security;
revoke all on public.sessions from anon, authenticated;
revoke all on public.bookings from anon, authenticated;

-- The month a session counts in (UK time), and how many of that kind someone has booked in it.
create or replace function private.session_month(t timestamptz) returns date
language sql immutable as $$ select date_trunc('month', t at time zone 'Europe/London')::date; $$;

create or replace function private.session_limit(p_kind text) returns int
language sql immutable as $$ select case p_kind when 'group' then 2 when 'private' then 1 else 0 end; $$;

create or replace function private.booked_in_month(uid uuid, p_kind text, p_month date) returns int
language sql stable security definer set search_path = public, private as $$
  select count(*)::int from public.bookings b join public.sessions s on s.id = b.session_id
  where b.user_id = uid and b.cancelled_at is null and not s.cancelled
    and s.kind = p_kind and private.session_month(s.starts_at) = p_month;
$$;

-- Upcoming sessions (and those that started in the last 3 hours), with what this account can do.
create or replace function public.upcoming_sessions()
returns table (id uuid, kind text, title text, starts_at timestamptz, minutes int, seats int, taken int,
               mine boolean, can_book boolean, month_used int, month_limit int, link text, notes text, attendees text[])
language plpgsql stable security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  t boolean := public.is_teacher();
  p text;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  p := private.plan_of(uid);
  return query
    select s.id, s.kind, s.title, s.starts_at, s.minutes, s.seats,
      (select count(*)::int from public.bookings b where b.session_id = s.id and b.cancelled_at is null),
      exists (select 1 from public.bookings b where b.session_id = s.id and b.user_id = uid and b.cancelled_at is null),
      p in ('member', 'class'),
      private.booked_in_month(uid, s.kind, private.session_month(s.starts_at)),
      private.session_limit(s.kind),
      case when t or exists (select 1 from public.bookings b where b.session_id = s.id and b.user_id = uid and b.cancelled_at is null) then s.link else '' end,
      s.notes,
      case when t then array(select coalesce(nullif(pr.full_name, ''), 'Student') from public.bookings b join public.profiles pr on pr.id = b.user_id
                             where b.session_id = s.id and b.cancelled_at is null order by b.booked_at) end
    from public.sessions s
    where not s.cancelled and s.starts_at > now() - interval '3 hours'
    order by s.starts_at;
end;
$$;
revoke execute on function public.upcoming_sessions() from public, anon;
grant execute on function public.upcoming_sessions() to authenticated;

-- Book a seat. One at a time per session, so two people can't take the last seat together.
create or replace function public.book_session(p_session uuid) returns text
language plpgsql security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  s public.sessions%rowtype;
  taken int;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if private.plan_of(uid) not in ('member', 'class') then raise exception 'Booking is for members'; end if;
  select * into s from public.sessions where id = p_session for update;
  if not found or s.cancelled then raise exception 'Session not found'; end if;
  if s.starts_at <= now() then raise exception 'Session already started'; end if;
  if exists (select 1 from public.bookings where session_id = s.id and user_id = uid and cancelled_at is null) then return 'booked'; end if;
  select count(*) into taken from public.bookings where session_id = s.id and cancelled_at is null;
  if taken >= s.seats then raise exception 'Session full'; end if;
  if private.booked_in_month(uid, s.kind, private.session_month(s.starts_at)) >= private.session_limit(s.kind) then
    raise exception 'Monthly allowance used (%)', s.kind;
  end if;
  insert into public.bookings (session_id, user_id) values (s.id, uid)
    on conflict (session_id, user_id) do update set cancelled_at = null, booked_at = now();
  return 'booked';
end;
$$;
revoke execute on function public.book_session(uuid) from public, anon;
grant execute on function public.book_session(uuid) to authenticated;

-- Cancel a booking: 24 hours or more before the start gives the session back.
create or replace function public.cancel_booking(p_session uuid) returns text
language plpgsql security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  st timestamptz;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select starts_at into st from public.sessions where id = p_session;
  if st is null then raise exception 'Session not found'; end if;
  if st < now() + interval '24 hours' then raise exception 'Too late to cancel'; end if;
  update public.bookings set cancelled_at = now() where session_id = p_session and user_id = uid and cancelled_at is null;
  return 'cancelled';
end;
$$;
revoke execute on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- Teacher: add a session (p_id null) or change one.
create or replace function public.save_session(p_id uuid, p_kind text, p_title text, p_starts timestamptz,
  p_minutes int, p_seats int, p_link text, p_notes text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
begin
  if not public.is_teacher() then raise exception 'Only the teacher can add sessions'; end if;
  if coalesce(p_link, '') <> '' and p_link !~* '^https://' then raise exception 'The meeting link must start with https://'; end if;
  if p_id is null then
    insert into public.sessions (kind, title, starts_at, minutes, seats, link, notes)
    values (p_kind, left(coalesce(p_title, ''), 120), p_starts, p_minutes, p_seats, coalesce(p_link, ''), left(coalesce(p_notes, ''), 500))
    returning id into rid;
  else
    update public.sessions set kind = p_kind, title = left(coalesce(p_title, ''), 120), starts_at = p_starts, minutes = p_minutes,
      seats = p_seats, link = coalesce(p_link, ''), notes = left(coalesce(p_notes, ''), 500)
    where id = p_id returning id into rid;
  end if;
  return rid;
end;
$$;
revoke execute on function public.save_session(uuid, text, text, timestamptz, int, int, text, text) from public, anon;
grant execute on function public.save_session(uuid, text, text, timestamptz, int, int, text, text) to authenticated;

-- Teacher: cancel a session. Its bookings no longer count, so everyone gets that session back.
create or replace function public.cancel_session(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can cancel sessions'; end if;
  update public.sessions set cancelled = true where id = p_session;
end;
$$;
revoke execute on function public.cancel_session(uuid) from public, anon;
grant execute on function public.cancel_session(uuid) to authenticated;
