-- Everything Sound Academy: the mailing list.
-- Run once in Supabase: SQL Editor → New query → paste all of this → Run. Safe to run again.
--
-- Every account has a newsletter choice: yes, no, or not asked yet (empty). New accounts choose at
-- sign-up; older accounts are asked once in their profile. Only the teacher can read the list of
-- emails, through mailing_list() below; nobody can read another person's email from the website.

alter table public.profiles add column if not exists newsletter boolean;           -- null = not asked yet
alter table public.profiles add column if not exists newsletter_at timestamptz;    -- when they chose

-- Sign-up: as before (the class code picks the course), plus the newsletter tick-box.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, private as $$
declare
  c text;
  n boolean;
begin
  select course_id into c from private.course_codes where code = coalesce(new.raw_user_meta_data ->> 'class_code', '');
  if c is null then
    raise exception 'Invalid class code';
  end if;
  n := case new.raw_user_meta_data ->> 'newsletter' when 'true' then true when 'false' then false else null end;
  insert into public.profiles (id, full_name, newsletter, newsletter_at)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), n, case when n is null then null else now() end);
  insert into public.enrolments (user_id, course_id, source) values (new.id, c, 'code') on conflict do nothing;
  return new;
end;
$$;

-- Anyone signed in changes their own choice (yes or no). The time is set here, not by the browser.
create or replace function public.set_newsletter(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  update public.profiles set newsletter = coalesce(p_on, false), newsletter_at = now() where id = auth.uid();
end;
$$;
revoke execute on function public.set_newsletter(boolean) from public, anon;
grant execute on function public.set_newsletter(boolean) to authenticated;

-- The teacher's list: everyone who registered, with their choice and their courses.
create or replace function public.mailing_list()
returns table (email text, full_name text, role text, newsletter boolean, newsletter_at timestamptz,
               confirmed boolean, joined timestamptz, courses text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can see the mailing list'; end if;
  return query
    select u.email::text, p.full_name, p.role, p.newsletter, p.newsletter_at,
           u.email_confirmed_at is not null, p.created_at,
           coalesce((select string_agg(e.course_id, ' ' order by e.course_id) from public.enrolments e where e.user_id = p.id), '')
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at;
end;
$$;
revoke execute on function public.mailing_list() from public, anon;
grant execute on function public.mailing_list() to authenticated;
