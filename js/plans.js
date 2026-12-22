// The Academy's plans in one place. Keep the feedback numbers the same as supabase/membership.sql.
// Links stay empty until the payment page exists; the site then shows "Opening soon".
// Sessions are booked inside the Academy (supabase/sessions.sql): 2 group and 1 private a month.

export const PLANS = {
  free: {
    name: 'Free',
    tagline: 'The whole Music Theory course, at your own pace.',
    price: '£0',
    feedback: 10, // pieces of work sent to the teacher, in total
    perks: [
      'Every Music Theory lesson, game and quiz',
      'The Sandbox: compose, save your pieces, export MIDI',
      'XP, levels, badges and the Zen Master',
      '10 pieces of feedback from Dr Tommaso',
    ],
  },
  member: {
    name: 'Member',
    tagline: 'Learn live with Dr Tommaso, every month.',
    price: '£29',
    per: 'a month',
    feedback: 30, // a month
    groupSessions: 2, // a month
    privateMinutes: 30, // a month, on your own or shared with a friend
    perks: [
      'Everything in Free',
      '2 live group sessions a month',
      'A 30-minute private session a month, on your own or with a friend',
      '30 pieces of feedback a month',
      'The Recording and Signal Flow course',
      'Course chat and messages with Dr Tommaso',
    ],
  },
};

/** The two plans line by line, for the table on the Membership page: [what, free, member]. '' means not included. */
export const COMPARE = [
  ['Every Music Theory lesson, game and quiz', 'Included', 'Included'],
  ['The Sandbox: compose, save your pieces, export MIDI', 'Included', 'Included'],
  ['XP, levels, badges and the Zen Master', 'Included', 'Included'],
  ['Feedback from Dr Tommaso', `${PLANS.free.feedback} pieces in total`, `${PLANS.member.feedback} pieces a month`],
  ['Live group sessions', '', `${PLANS.member.groupSessions} a month`],
  ['Private session, on your own or with a friend', '', `${PLANS.member.privateMinutes} minutes a month`],
  ['The Recording and Signal Flow course', 'First module', 'Included'],
  ['Course chat and messages with Dr Tommaso', '', 'Included'],
];

// How members pay. 'invoice': a student taps "Ask to join", which sends Dr Tommaso a private message with
// their email; he emails them an invoice from his bank each month and starts or ends the membership on the
// Students page. 'link': the button opens LINKS.join (a payment page, e.g. Stripe) and LINKS.manage cancels.
export const PAY_BY = 'link';

export const LINKS = {
  join: 'https://buy.stripe.com/7sY9AMd3D0WgaNl6ivbo400',           // Stripe Payment Link: £29 a month
  manage: 'https://billing.stripe.com/p/login/7sY9AMd3D0WgaNl6ivbo400', // Stripe customer portal: change card or cancel
};

/** The start of the private message a student sends to ask for a membership (PAY_BY 'invoice'). */
export const JOIN_ASK = 'Membership request:';

/** The start of the private message sent for a student who comes back from Stripe's checkout (PAY_BY 'link'):
 *  the teacher sees it as an unread message and as "Paid: start membership" on the Students page. */
export const PAID_NOTE = 'Payment made:';

/** 'member' and 'class' get the member perks; 'teacher' has no limits. */
export const hasMemberPerks = (plan) => plan === 'member' || plan === 'class' || plan === 'teacher';

/** "3 of 10 left" style text for a my_plan() row. */
export function feedbackText(p) {
  if (!p || p.feedback_limit == null) return 'No limit';
  const left = Math.max(0, p.feedback_limit - p.feedback_used);
  return `${left} of ${p.feedback_limit} left${p.per_month ? ' this month' : ''}`;
}

export const PLAN_LABEL = { free: 'Free', member: 'Member', class: 'Class student', teacher: 'Teacher' };
