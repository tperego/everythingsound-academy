// Membership page: the free plan and the monthly membership, this account's plan, and live sessions.
// Members and class students book sessions here, up to their monthly allowance (supabase/sessions.sql);
// the teacher adds sessions and sees who booked. Payment happens outside the site (js/plans.js);
// the teacher turns a membership on or off from the Students page.

import { bookSession, cancelBooking, cancelSession, chatFetch, chatSend, currentUser, dmChannel, myPlan, myProfile, notifyPaid, paidPending, renderAccountWidget, saveSession, upcomingSessions } from './auth.js?v=202612220935';
import { COMPARE, JOIN_ASK, LINKS, PAY_BY, PLANS, PLAN_LABEL, feedbackText } from './plans.js?v=202612220935';
import { h, toast } from './util.js?v=202612220935';
import { mountSoundButton } from './sound.js?v=202612220935';
import {} from './visits.js?v=202612220935'; // counts the visit, without cookies

mountSoundButton();

const $ = (s) => document.querySelector(s);
const PAID_KEY = 'esa-paid-at'; // when this device came back from Stripe's checkout
const KIND = { group: 'Group session', private: 'Private session' };
const fmtWhen = (t) => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const monthKey = (t) => new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Europe/London' });
const safeLink = (u) => (/^https:\/\//i.test(u || '') ? u : '');

function joinUrl(userId) {
  if (!LINKS.join) return '';
  const u = new URL(LINKS.join);
  if (userId) u.searchParams.set('client_reference_id', userId); // so the payment can be matched to this account
  return u.href;
}

// ---------- Paying by invoice (PAY_BY 'invoice' in plans.js) ----------

const byInvoice = PAY_BY === 'invoice';
const fmtDay = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });

/** When this student last asked to join (their private chat with the teacher), or null. */
async function askedAt(userId) {
  try {
    const msgs = await chatFetch(dmChannel(userId), 50);
    return [...msgs].reverse().find((m) => m.author_id === userId && !m.deleted && m.body.startsWith(JOIN_ASK))?.created_at || null;
  } catch { return null; }
}

/** "Ask to join": sends the teacher a private message with this student's name and email, for the invoice. */
function askBox(user, profile, asked) {
  if (asked) {
    return h('div', {},
      h('button', { type: 'button', class: 'btn primary', disabled: true }, 'Request sent ✓'),
      h('p', { class: 'muted small' }, `You asked on ${fmtDay(asked)}. Dr Tommaso will email your invoice to ${user.email}. Check your spam folder too.`));
  }
  const name = profile?.full_name || user.user_metadata?.full_name || 'A student';
  const btn = h('button', { type: 'button', class: 'btn primary', onclick: async () => {
    btn.disabled = true;
    try {
      await chatSend(dmChannel(user.id), `${JOIN_ASK} ${name} would like to become a member (${PLANS.member.price} ${PLANS.member.per}). Please send the invoice to ${user.email}.`);
      toast('Request sent. Dr Tommaso will email you an invoice.');
      await render();
    } catch (err) {
      btn.disabled = false;
      toast(`Couldn’t send the request: ${err.message}`);
    }
  } }, `Ask to join · ${PLANS.member.price} ${PLANS.member.per}`);
  return h('div', {}, btn,
    h('p', { class: 'muted small' }, 'Dr Tommaso emails you an invoice with a link to pay online. Your membership starts once it’s paid, and a new invoice comes each month. Stop any time.'));
}

/** Back from Stripe: tell the teacher with a private message (unread in Chat, "Paid" on Students).
 *  Free accounts can't use the chat, so the database writes it (supabase/paid-note.sql, at most every 3 days). */
async function tellTeacherPaid() {
  try { await notifyPaid(); } catch (err) { console.warn('Couldn’t tell the teacher about the payment:', err.message); }
}

// ---------- Calendar file ----------

function icsFor(s) {
  const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = new Date(s.starts_at);
  const end = new Date(start.getTime() + s.minutes * 60000);
  const esc = (t) => String(t || '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const title = `${s.title || KIND[s.kind]} · Everything Sound Academy`;
  const text = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Everything Sound Academy//Sessions//EN', 'BEGIN:VEVENT',
    `UID:${s.id}@everythingsoundacademy.com`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc([s.notes, safeLink(s.link)].filter(Boolean).join('\n'))}`,
    safeLink(s.link) ? `URL:${safeLink(s.link)}` : '', 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), download: 'session.ics' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- Sessions ----------

async function act(fn, ok) {
  try { await fn(); toast(ok); await drawSessions(); } catch (err) { toast(err.message); }
}

function sessionRow(s, teacher) {
  const left = Math.max(0, s.seats - s.taken);
  const soon = new Date(s.starts_at).getTime() - Date.now() < 24 * 3600 * 1000;
  const started = new Date(s.starts_at).getTime() <= Date.now();
  const link = safeLink(s.link);
  let action;
  if (teacher) {
    action = h('div', { class: 'row wrap' },
      link ? h('a', { class: 'btn small', href: link, target: '_blank', rel: 'noopener' }, 'Open the link') : h('span', { class: 'muted small' }, 'No link yet'),
      h('button', { type: 'button', class: 'btn small', onclick: () => editSession(s) }, 'Edit'),
      h('button', { type: 'button', class: 'btn small ghost', onclick: () => { if (confirm(`Cancel this session? ${s.taken ? `${s.taken} booked student${s.taken === 1 ? '' : 's'} get it back to book another.` : ''}`)) act(() => cancelSession(s.id), 'Session cancelled.'); } }, 'Cancel session'));
  } else if (s.mine) {
    action = h('div', { class: 'row wrap' },
      h('span', { class: 'badge ok' }, '✓ Booked'),
      link ? h('a', { class: 'btn small primary', href: link, target: '_blank', rel: 'noopener' }, 'Join') : h('span', { class: 'muted small' }, 'The link appears here before it starts'),
      h('button', { type: 'button', class: 'btn small', onclick: () => icsFor(s) }, 'Add to calendar'),
      !soon ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => { if (confirm('Cancel your booking? You can book another session instead.')) act(() => cancelBooking(s.id), 'Booking cancelled.'); } }, 'Cancel') : '');
  } else if (!s.can_book) {
    action = h('a', { class: 'btn small', href: '#plan-cards' }, 'For members');
  } else if (started) {
    action = h('span', { class: 'muted small' }, 'Started');
  } else if (!left) {
    action = h('span', { class: 'muted small' }, 'Full');
  } else if (s.month_used >= s.month_limit) {
    action = h('span', { class: 'muted small' }, `You’ve booked your ${s.kind === 'group' ? '2 group sessions' : 'private session'} for ${monthKey(s.starts_at).split(' ')[0]}`);
  } else {
    action = h('button', { type: 'button', class: 'btn small primary', onclick: () => act(() => bookSession(s.id), 'Booked! It’s in your list.') }, 'Book');
  }
  return h('li', { class: `session${s.mine ? ' mine' : ''}` },
    h('div', { class: 'session-when' }, h('strong', {}, fmtWhen(s.starts_at)), h('span', { class: 'muted small' }, `${s.minutes} min`)),
    h('div', { class: 'session-what' },
      h('span', {}, h('span', { class: `plan-pill ${s.kind === 'group' ? 'class' : 'member'}` }, KIND[s.kind])),
      h('strong', {}, s.title || KIND[s.kind]),
      s.notes ? h('span', { class: 'muted small' }, s.notes) : '',
      h('span', { class: 'muted small' }, teacher
        ? `${s.taken} of ${s.seats} booked${s.attendees?.length ? `: ${s.attendees.join(', ')}` : ''}`
        : s.kind === 'group' ? `${left} of ${s.seats} seats left` : s.mine ? 'Booked for you' : left ? 'Free slot' : 'Taken')),
    h('div', { class: 'session-act' }, action));
}

async function drawSessions() {
  const box = $('#sessions');
  const [list, profile] = await Promise.all([upcomingSessions(), myProfile().catch(() => null)]);
  if (!list) { box.hidden = true; return; }
  const teacher = profile?.role === 'teacher';
  box.hidden = false;
  // Group by month, with this account's allowance for each month.
  const months = new Map();
  for (const s of list) {
    const m = monthKey(s.starts_at);
    if (!months.has(m)) months.set(m, []);
    months.get(m).push(s);
  }
  const body = list.length ? [...months].map(([m, ss]) => {
    const g = ss.find((s) => s.kind === 'group');
    const p = ss.find((s) => s.kind === 'private');
    const allowance = !teacher && ss[0].can_book
      ? [g ? `group ${g.month_used} of ${g.month_limit}` : '', p ? `private ${p.month_used} of ${p.month_limit}` : ''].filter(Boolean).join(' · ')
      : '';
    return h('div', { class: 'session-month' },
      h('h3', {}, m, allowance ? h('span', { class: 'muted small' }, ` · you’ve booked ${allowance}`) : ''),
      h('ul', { class: 'session-list' }, ss.map((s) => sessionRow(s, teacher))));
  }) : [h('p', { class: 'muted' }, teacher ? 'No sessions yet. Add the first one below.' : 'No sessions are scheduled yet. New dates appear here.')];
  box.replaceChildren(
    h('h2', {}, 'Live sessions'),
    h('p', { class: 'muted small' }, teacher
      ? 'Students see these and book them. Members and class students can book 2 group sessions and 1 private session each month; free accounts see them but can’t book.'
      : 'Members book 2 group sessions and a 30-minute private session each month. Cancel 24 hours or more before and you get the session back. Times are in your time zone.'),
    ...body,
    teacher ? sessionForm() : '');
}

// ---------- Teacher: add or edit a session ----------

const localInput = (t) => {
  const d = new Date(t);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

let editing = null;
function editSession(s) {
  editing = s;
  drawSessions().then(() => $('#session-form')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
}

function sessionForm() {
  const s = editing;
  const field = (label, input) => h('label', { class: 'field' }, label, input);
  const kind = h('select', { name: 'kind' }, h('option', { value: 'group' }, 'Group session'), h('option', { value: 'private' }, 'Private session'));
  kind.value = s?.kind || 'group';
  const minutes = h('input', { type: 'number', name: 'minutes', min: 10, max: 240, step: 5, value: s?.minutes || 60 });
  const seats = h('input', { type: 'number', name: 'seats', min: 1, max: 100, value: s?.seats || 8 });
  kind.addEventListener('change', () => {
    if (kind.value === 'private') { minutes.value = 30; seats.value = 1; } else { minutes.value = 60; seats.value = 8; }
  });
  return h('form', {
    class: 'card session-form', id: 'session-form',
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      const starts = new Date(f.starts.value);
      if (Number.isNaN(starts.getTime())) { toast('Choose a date and time.'); return; }
      const btn = f.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        await saveSession({ id: s?.id, kind: f.kind.value, title: f.title.value.trim(), starts: starts.toISOString(), minutes: Number(f.minutes.value), seats: Number(f.seats.value), link: f.link.value.trim(), notes: f.notes.value.trim() });
        toast(s ? 'Session saved.' : 'Session added.');
        editing = null;
        await drawSessions();
      } catch (err) { toast(err.message); btn.disabled = false; }
    },
  },
    h('h3', {}, s ? 'Edit the session' : 'Add a session'),
    h('div', { class: 'session-form-grid' },
      field('Type', kind),
      field('Title', h('input', { type: 'text', name: 'title', maxlength: 120, placeholder: 'e.g. Cadences and harmonic gravity', value: s?.title || '' })),
      field('Starts', h('input', { type: 'datetime-local', name: 'starts', required: true, value: s ? localInput(s.starts_at) : '' })),
      field('Minutes', minutes),
      field('Seats', seats),
      field('Meeting link (Google Meet, Zoom…)', h('input', { type: 'url', name: 'link', placeholder: 'https://meet.google.com/…', value: s?.link || '' }))),
    field('Notes for students (optional)', h('input', { type: 'text', name: 'notes', maxlength: 500, placeholder: 'What to prepare, what we’ll cover', value: s?.notes || '' })),
    h('p', { class: 'muted small' }, 'Only students booked on the session (and you) can see the link. For private sessions, add one per free slot: 1 seat, 30 minutes.'),
    h('div', { class: 'row wrap' },
      h('button', { type: 'submit', class: 'btn primary' }, s ? 'Save changes' : 'Add the session'),
      s ? h('button', { type: 'button', class: 'btn ghost', onclick: () => { editing = null; drawSessions(); } }, 'Stop editing') : ''));
}

// ---------- Plans ----------

/** Free and Member side by side, line by line. free and member: { current, action }. */
function compareTable(free, member) {
  const head = (id, current) => h('div', { class: `cmp-head cmp-${id}`, role: 'columnheader' },
    h('strong', {}, PLANS[id].name),
    h('span', {}, `${PLANS[id].price}${PLANS[id].per ? ` ${PLANS[id].per}` : ''}`),
    current ? h('span', { class: 'badge ok' }, 'Your plan') : '');
  const cell = (id, text) => h('div', { class: `cmp-cell cmp-${id}${text ? '' : ' cmp-no'}`, role: 'cell' }, text || 'Not included');
  return h('section', { class: 'compare', role: 'table', 'aria-label': 'What each plan includes' },
    h('div', { class: 'cmp-row', role: 'row' }, h('div', { class: 'cmp-what', role: 'columnheader' }, h('span', { class: 'sr-only' }, 'What you get')), head('free', free.current), head('member', member.current)),
    COMPARE.map(([what, a, b]) => h('div', { class: 'cmp-row', role: 'row' }, h('div', { class: 'cmp-what', role: 'rowheader' }, what), cell('free', a), cell('member', b))),
    h('div', { class: 'cmp-row cmp-foot', role: 'row' }, h('div', { class: 'cmp-what muted', role: 'cell' }, 'Cancel any time.'),
      h('div', { class: 'cmp-act', role: 'cell' }, free.action), h('div', { class: 'cmp-act', role: 'cell' }, member.action)));
}

async function render() {
  renderAccountWidget($('#account-widget'));
  const [user, profile, plan] = await Promise.all([currentUser(), myProfile().catch(() => null), myPlan().catch(() => null)]);
  const kind = plan?.plan || (profile?.role === 'teacher' ? 'teacher' : user ? 'free' : null);

  // Paid through Stripe but not switched on yet: the database knows (paid_pending); this device also
  // remembers a return from checkout for 14 days, in case that check isn't available.
  const backFromStripe = new URLSearchParams(location.search).has('paid');
  let pending = false;
  if (kind === 'free') {
    if (backFromStripe) { try { localStorage.setItem(PAID_KEY, String(Date.now())); } catch {} }
    let at = 0;
    try { at = Number(localStorage.getItem(PAID_KEY)) || 0; } catch {}
    const db = await paidPending().catch(() => null);
    // Straight back from checkout, the note to the teacher may not be written yet, so trust the redirect.
    pending = backFromStripe || (db ?? (Date.now() - at < 14 * 86400000));
  } else if (kind) {
    try { localStorage.removeItem(PAID_KEY); } catch {}
  }

  // This account's plan.
  const mine = $('#my-plan');
  // Members and class students see their perks in "Your plan"; the price cards are for everyone else.
  const isMember = kind === 'member' || kind === 'class';
  $('#plan-cards').hidden = isMember;
  if (!user) {
    mine.replaceChildren(h('div', { class: 'row wrap' }, h('a', { class: 'btn primary', href: 'account.html?next=membership.html' }, 'Create a free account'),
      h('a', { class: 'btn', href: 'account.html?next=membership.html' }, 'Sign in')));
  } else {
    mine.replaceChildren(h('div', { class: 'card my-plan' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Your plan'),
        h('h2', {}, PLAN_LABEL[kind] || 'Free'),
        h('p', { class: 'muted small' }, kind === 'teacher' ? 'No limits.' : `Feedback from Dr Tommaso: ${feedbackText(plan)}.`,
          kind === 'class' ? ' You joined with a class code, so the member perks are included.' : '',
          plan?.member_since ? ` Member since ${new Date(plan.member_since).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''),
        pending ? h('p', { class: 'paid-note' }, '✓ Payment received. Dr Tommaso will switch on your membership soon.') : '',
        isMember ? h('ul', { class: 'plan-perks' }, PLANS.member.perks.filter((t) => t !== 'Everything in Free').map((t) => h('li', {}, t))) : ''),
      kind !== 'member' ? ''
        : byInvoice ? h('a', { class: 'btn ghost', href: `chat.html?dm=me&about=${encodeURIComponent('I’d like to cancel my membership.')}` }, 'Cancel: message Dr Tommaso')
          : LINKS.manage ? h('a', { class: 'btn ghost', href: LINKS.manage, target: '_blank', rel: 'noopener' }, 'Manage or cancel') : ''));
  }

  // Back from Stripe's checkout (the Payment Link redirects to membership.html?paid=1). The membership is
  // switched on by the teacher, so until then say the payment arrived and what happens next.
  if (user && backFromStripe && kind !== 'teacher') {
    mine.prepend(kind === 'member'
      ? h('section', { class: 'card paid-card' }, h('strong', {}, 'Welcome, you’re a member!'),
        h('p', { class: 'small' }, 'Book your live sessions below, and send your work for feedback from any lesson.'))
      : h('section', { class: 'card paid-card' }, h('strong', {}, 'Thank you! Your payment went through.'),
        h('p', { class: 'small' }, 'Dr Tommaso will switch on your membership soon, and you’ll see “Member” here. Stripe has emailed you a receipt.')));
    if (kind === 'free') tellTeacherPaid();
  }

  // The two plans side by side.
  const join = joinUrl(user?.id);
  const asked = byInvoice && user && kind === 'free' ? await askedAt(user.id) : null;
  const memberAction = kind === 'member' || kind === 'class' || kind === 'teacher'
    ? h('p', { class: 'muted small' }, kind === 'teacher' ? 'This is what students see.' : 'You have these perks.')
    : pending
      ? h('p', { class: 'paid-note' }, '✓ Paid. Waiting for Dr Tommaso to switch it on.')
    : byInvoice
      ? (user ? askBox(user, profile, asked) : h('a', { class: 'btn primary', href: 'account.html?next=membership.html' }, 'Create an account first'))
    : join
      ? h('a', { class: 'btn primary', href: user ? join : 'account.html?next=membership.html' }, user ? `Become a member · ${PLANS.member.price} ${PLANS.member.per}` : 'Create an account first')
      : h('div', {}, h('button', { type: 'button', class: 'btn primary', disabled: true }, 'Opening soon'),
        h('p', { class: 'muted small' }, 'Tick “Email me about new lessons…” in your profile and you’ll hear first.'));
  const freeAction = user ? '' : h('a', { class: 'btn', href: 'account.html?next=membership.html' }, 'Create a free account');
  $('#plan-cards').replaceChildren(compareTable(
    { current: kind === 'free', action: freeAction },
    { current: kind === 'member' || kind === 'class', action: memberAction }));

  // The teacher sees what still needs setting up.
  if (kind === 'teacher' && byInvoice) {
    $('#plan-cards').after(h('section', { class: 'card warn-card' },
      h('strong', {}, 'Teacher: members pay by invoice'),
      h('p', { class: 'small' }, 'When a student taps “Ask to join”, you get a private message in Chat with their name and email. Send them an invoice from your bank; when it’s paid, tap Start membership on their page in Students.'),
      h('p', { class: 'small' }, 'Send the next invoice each month. If someone asks to cancel (they message you from here) or stops paying, tap End membership.'),
      h('a', { class: 'btn small', href: 'chat.html' }, 'Open Chat')));
  } else if (kind === 'teacher' && LINKS.join && LINKS.manage) {
    $('#plan-cards').after(h('section', { class: 'card warn-card' },
      h('strong', {}, 'Teacher: members pay through Stripe'),
      h('p', { class: 'small' }, 'When a student comes back from Stripe’s checkout, you get a message in Chat and a green 💳 on the Students button. Check the payment in Stripe (Payments or Customers), then tap Start membership on their page in Students.'),
      h('p', { class: 'small' }, 'When someone cancels, Stripe shows their subscription as “Cancels on” a date (Customers or Subscriptions): tap End membership once that date has passed.')));
  } else if (kind === 'teacher' && (!LINKS.join || !LINKS.manage)) {
    const missing = [!LINKS.join && 'how to pay (a Stripe Payment Link or standing order details)', !LINKS.manage && 'how to cancel (Stripe’s customer portal)'].filter(Boolean);
    $('#plan-cards').after(h('section', { class: 'card warn-card' },
      h('strong', {}, 'Teacher: still to set up'),
      h('p', { class: 'small' }, `Not on the page yet: ${missing.join('; ')}. Until then, students see “Opening soon”.`),
      h('p', { class: 'small' }, 'When someone starts or stops paying, turn their membership on or off on the Students page.')));
  }

  if (user) await drawSessions();
  if (location.hash === '#sessions' && !$('#sessions').hidden) $('#sessions').scrollIntoView({ block: 'start' });
}

render();
