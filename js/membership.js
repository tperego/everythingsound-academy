// Membership page: the free plan and the monthly membership, this account's plan and what's left this month.
// Payments and bookings happen on Stripe and Cal.com (links in js/plans.js); the teacher turns a
// membership on or off from the Students page until a Stripe webhook does it automatically.

import { currentUser, myPlan, myProfile, renderAccountWidget } from './auth.js?v=202611262304';
import { LINKS, PLANS, PLAN_LABEL, feedbackText } from './plans.js?v=202611262304';
import { h } from './util.js?v=202611262304';

const $ = (s) => document.querySelector(s);

function joinUrl(userId) {
  if (!LINKS.join) return '';
  const u = new URL(LINKS.join);
  if (userId) u.searchParams.set('client_reference_id', userId); // so the payment can be matched to this account
  return u.href;
}

function bookButtons() {
  return h('div', { class: 'row wrap' },
    LINKS.bookGroup ? h('a', { class: 'btn primary', href: LINKS.bookGroup, target: '_blank', rel: 'noopener' }, 'Book a group session') : h('span', { class: 'muted small' }, 'Group session booking opens soon.'),
    LINKS.bookPrivate ? h('a', { class: 'btn', href: LINKS.bookPrivate, target: '_blank', rel: 'noopener' }, 'Book my private session') : '',
    LINKS.manage ? h('a', { class: 'btn ghost', href: LINKS.manage, target: '_blank', rel: 'noopener' }, 'Manage or cancel') : '');
}

function card(id, plan, current, action) {
  const p = PLANS[id];
  return h('section', { class: `card plan-card${id === 'member' ? ' featured' : ''}${current ? ' current' : ''}` },
    h('div', { class: 'plan-top' },
      h('h2', {}, p.name),
      current ? h('span', { class: 'badge ok' }, 'Your plan') : ''),
    h('p', { class: 'plan-price' }, h('strong', {}, p.price), p.per ? h('span', { class: 'muted' }, ` ${p.per}`) : ''),
    h('ul', { class: 'plan-perks' }, p.perks.map((t) => h('li', {}, t))),
    action);
}

async function render() {
  renderAccountWidget($('#account-widget'));
  const [user, profile, plan] = await Promise.all([currentUser(), myProfile().catch(() => null), myPlan().catch(() => null)]);
  const kind = plan?.plan || (profile?.role === 'teacher' ? 'teacher' : user ? 'free' : null);
  const perks = kind === 'member' || kind === 'class' || kind === 'teacher';

  // This account's plan.
  const mine = $('#my-plan');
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
          plan?.member_since ? ` Member since ${new Date(plan.member_since).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}.` : '')),
      perks ? bookButtons() : ''));
  }

  // The two plans side by side.
  const join = joinUrl(user?.id);
  const memberAction = kind === 'member' || kind === 'class' || kind === 'teacher'
    ? h('p', { class: 'muted small' }, kind === 'teacher' ? 'This is what students see.' : 'You have these perks.')
    : join
      ? h('a', { class: 'btn primary', href: user ? join : 'account.html?next=membership.html' }, user ? `Become a member · ${PLANS.member.price} ${PLANS.member.per}` : 'Create an account first')
      : h('div', {}, h('button', { type: 'button', class: 'btn primary', disabled: true }, 'Opening soon'),
        h('p', { class: 'muted small' }, 'Tick “Email me about new lessons…” in your profile and you’ll hear first.'));
  const freeAction = user ? '' : h('a', { class: 'btn', href: 'account.html?next=membership.html' }, 'Create a free account');
  $('#plan-cards').replaceChildren(
    card('free', plan, kind === 'free', freeAction),
    card('member', plan, kind === 'member' || kind === 'class', memberAction));

  // The teacher sees what still needs setting up.
  if (kind === 'teacher') {
    const missing = Object.entries({ join: 'Stripe Payment Link (join)', manage: 'Stripe customer portal (cancel)', bookGroup: 'Cal.com group sessions', bookPrivate: 'Cal.com private session' })
      .filter(([k]) => !LINKS[k]).map(([, v]) => v);
    if (missing.length) {
      $('#plan-cards').after(h('section', { class: 'card warn-card' },
        h('strong', {}, 'Teacher: still to set up'),
        h('p', { class: 'small' }, `Not linked yet: ${missing.join(', ')}. Send the links to Claude to add them to js/plans.js. Until then, students see “Opening soon”.`),
        h('p', { class: 'small' }, 'When someone subscribes or cancels, turn their membership on or off on the Students page.')));
    }
  }
}

render();
