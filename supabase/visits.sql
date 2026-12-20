-- Everything Sound Academy: count visits, pages and clicks on both sites, without cookies.
-- Run once in Supabase (the Music Theory project): SQL Editor → New query → paste all of this → Run.
-- Run it after schema.sql. Safe to run again: it keeps the numbers already counted.
--
-- What is kept: one row per day, site, thing and source, with a total. No names, no IP addresses, no
-- device numbers, nothing about one person, so it counts visits, not people.
-- The teacher reads the totals on visits.html (js/visits-page.js). The sites send them from js/visits.js
-- and from the script at the end of the landing page.

create table if not exists public.site_counts (
  day date not null default (now() at time zone 'Europe/London')::date,
  site text not null,    -- landing, theory
  kind text not null,    -- visit (arrived from outside), view (opened a page), click (pressed a button)
  item text not null,    -- the page or the button
  source text not null,  -- where the visit came from
  n integer not null default 0,
  primary key (day, site, kind, item, source)
);
alter table public.site_counts enable row level security;
-- No policies: nobody reads or writes the table directly, only through the two functions below.
revoke all on public.site_counts from anon, authenticated;

-- One unnamed text parameter, so a browser can send it with navigator.sendBeacon as the page closes.
-- The text is JSON: {"site":"landing","kind":"click","item":"hero-lesson","source":"tiktok"}.
-- Anything unexpected is ignored, and a day can hold at most 600 different rows.
create or replace function public.count_site(text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  p jsonb;
  today date := (now() at time zone 'Europe/London')::date;
begin
  if $1 is null or length($1) > 300 then return; end if;
  begin
    p := $1::jsonb;
  exception when others then return;
  end;
  if not coalesce(
    p->>'site' in ('landing', 'theory')
    and p->>'kind' in ('visit', 'view', 'click')
    and p->>'item' ~ '^[a-z0-9-]{1,40}$'
    and p->>'source' in ('tiktok', 'youtube', 'instagram', 'search', 'university', 'other', 'direct', 'inside'), false)
  then return; end if;
  if (select count(*) from public.site_counts where day = today) >= 600 and not exists (
    select 1 from public.site_counts where day = today and site = p->>'site' and kind = p->>'kind'
      and item = p->>'item' and source = p->>'source')
  then return; end if;
  insert into public.site_counts as c (day, site, kind, item, source, n)
  values (today, p->>'site', p->>'kind', p->>'item', p->>'source', 1)
  on conflict (day, site, kind, item, source) do update set n = c.n + 1;
end;
$$;
revoke execute on function public.count_site(text) from public;
grant execute on function public.count_site(text) to anon, authenticated;

-- The teacher's page: every total of the last p_days days.
create or replace function public.site_report(p_days integer default 28)
returns table (day date, site text, kind text, item text, source text, n integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can see the visits'; end if;
  return query
    select c.day, c.site, c.kind, c.item, c.source, c.n from public.site_counts c
    where c.day > (now() at time zone 'Europe/London')::date - least(greatest(coalesce(p_days, 28), 1), 400)
    order by c.day;
end;
$$;
revoke execute on function public.site_report(integer) from public, anon;
grant execute on function public.site_report(integer) to authenticated;
