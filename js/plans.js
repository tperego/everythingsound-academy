// The Academy's plans in one place. Keep the feedback numbers the same as supabase/membership.sql.
// Links stay empty until the matching Stripe or Cal.com page exists; the site then shows "opens soon".

export const PLANS = {
  free: {
    name: 'Free',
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

export const LINKS = {
  join: '',          // Stripe Payment Link for the £29 monthly subscription
  manage: '',        // Stripe customer portal: change card or cancel
  bookGroup: '',     // Cal.com page for the group sessions
  bookPrivate: '',   // Cal.com page for the private session
};

/** 'member' and 'class' get the member perks; 'teacher' has no limits. */
export const hasMemberPerks = (plan) => plan === 'member' || plan === 'class' || plan === 'teacher';

/** "3 of 10 left" style text for a my_plan() row. */
export function feedbackText(p) {
  if (!p || p.feedback_limit == null) return 'No limit';
  const left = Math.max(0, p.feedback_limit - p.feedback_used);
  return `${left} of ${p.feedback_limit} left${p.per_month ? ' this month' : ''}`;
}

export const PLAN_LABEL = { free: 'Free', member: 'Member', class: 'Class student', teacher: 'Teacher' };
