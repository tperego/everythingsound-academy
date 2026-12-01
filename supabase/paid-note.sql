-- Everything Sound Academy: tell the teacher when a student comes back from Stripe's checkout.
-- Run once in Supabase (the Music Theory project): SQL Editor → New query → paste all of this → Run.
-- Run it after chat.sql and membership.sql. Safe to run again.
--
-- Free accounts can't use the chat (membership.sql, can_chat), so the Membership page can't send the
-- teacher a message itself. Instead it calls notify_paid(): this writes one private message to the
-- teacher, in that student's private chat, with their name and email. The text is fixed here, so a
-- student can't use it to send anything else; and it sends at most one every 3 days.
-- The Students page shows these as "Paid: start membership" (js/auth.js paidWaiting, PAID_NOTE in js/plans.js).

create or replace function public.notify_paid() returns boolean
language plpgsql security definer set search_path = public, private as $$
declare
  uid uuid := auth.uid();
  who text;
  mail text;
begin
  if uid is null or private.plan_of(uid) <> 'free' then return false; end if;
  if exists (
    select 1 from public.messages
    where channel = 'dm:' || uid::text and author_id = uid and not deleted
      and body like 'Payment made:%' and created_at > now() - interval '3 days'
  ) then return false; end if;
  select coalesce(nullif(full_name, ''), 'A student') into who from public.profiles where id = uid;
  select email into mail from auth.users where id = uid;
  -- The price matches js/plans.js. The author, name and time are filled in by stamp_message (chat.sql).
  insert into public.messages (channel, body)
  values ('dm:' || uid::text, format(
    'Payment made: %s just paid for a membership through Stripe (£29 a month). Account email: %s. Check the payment in Stripe, then tap Start membership on their page in Students.',
    left(who, 120), coalesce(mail, 'unknown')));
  return true;
end;
$$;
revoke execute on function public.notify_paid() from public, anon;
grant execute on function public.notify_paid() to authenticated;

-- The Membership page asks this to show a free student "Payment received, waiting to be switched on"
-- (and to hide the join button so they don't pay twice). Tapping Start membership deletes the note,
-- so this turns false then; it also stops after 14 days.
create or replace function public.paid_pending() returns boolean
language sql stable security definer set search_path = public, private as $$
  select auth.uid() is not null and private.plan_of(auth.uid()) = 'free' and exists (
    select 1 from public.messages
    where channel = 'dm:' || auth.uid()::text and author_id = auth.uid() and not deleted
      and body like 'Payment made:%' and created_at > now() - interval '14 days');
$$;
revoke execute on function public.paid_pending() from public, anon;
grant execute on function public.paid_pending() to authenticated;
