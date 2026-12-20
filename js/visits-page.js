// Teacher: how many visits both sites get, where they come from and which buttons are pressed.
// The totals come from site_report() in supabase/visits.sql, which answers the teacher's account only.

import { myProfile, renderAccountWidget, sb } from './auth.js?v=202612200744';
import { courseLessons } from './course.js?v=202612200744';
import { h } from './util.js?v=202612200744';

const el = document.getElementById('visits');
const SOURCES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', search: 'Google or other search', university: 'A university website', other: 'Another website', direct: 'Typed, saved or unknown' };
const BUTTONS = {
  'top-log-in': 'Log in (top bar)', 'top-start-free': 'Start free (top bar)', 'first-start-lesson-1': 'Start lesson 1 free (first screen)',
  'last-start-lesson-1': 'Start lesson 1 free (bottom)', 'first-open-sandbox': 'Open the Sandbox (first screen)', 'your-teacher': 'Your teacher',
  'game-play': 'Higher or lower: Play', 'see-the-course': 'See the course', 'hear-zen-master': 'Hear the Zen Master', 'sandbox-section': 'Open the Sandbox (its section)',
  'recording-course': 'See the Recording course', 'to-tiktok': 'TikTok link', 'to-youtube': 'YouTube link',
  'footer-theory-sign-in': 'Theory sign-in (footer)', 'footer-recording-sign-in': 'Recording sign-in (footer)',
};
const PAGES = { course: 'Course page', sandbox: 'Sandbox', membership: 'Membership', account: 'Account and sign-up', zen: 'Zen Master' };

/** Totals from the daily rows: {landing, theory, sources, buttons, pages, days, lessons, starts}, the lists biggest first. */
export function tally(rows) {
  const sum = (keep, key) => {
    const m = new Map();
    for (const r of rows) if (keep(r)) m.set(r[key], (m.get(r[key]) || 0) + r.n);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const total = (list) => list.reduce((t, [, n]) => t + n, 0);
  const pages = sum((r) => r.site === 'theory' && r.kind === 'view', 'item');
  const buttons = sum((r) => r.site === 'landing' && r.kind === 'click', 'item');
  return {
    landing: total(sum((r) => r.site === 'landing' && r.kind === 'visit', 'item')),
    theory: total(sum((r) => r.site === 'theory' && r.kind === 'visit', 'item')),
    sources: sum((r) => r.kind === 'visit', 'source'),
    days: new Map(sum((r) => r.kind === 'visit', 'day')),
    buttons,
    pages,
    lessons: total(pages.filter(([item]) => item.startsWith('lesson-'))),
    starts: total(buttons.filter(([item]) => item.endsWith('start-lesson-1') || item === 'top-start-free' || item === 'see-the-course')),
  };
}

function pageName(item) {
  if (!item.startsWith('lesson-')) return PAGES[item] || item;
  const lesson = courseLessons().find((l) => `lesson-${l.id}` === item);
  return lesson ? `Lesson: ${lesson.title}` : item;
}

function bars(title, note, list, name) {
  const top = list[0]?.[1] || 1;
  return h('section', { class: 'card' }, h('h3', {}, title), h('p', { class: 'muted small' }, note),
    list.length ? list.map(([item, n]) => h('div', { class: 'bar-row' }, h('span', {}, name(item)),
      h('span', {}, h('div', { class: 'bar', style: `width:${(n / top) * 100}%` })), h('span', {}, String(n))))
      : h('p', { class: 'muted' }, 'Nothing yet.'));
}

async function show(period = 28) {
  const { data, error } = await sb().rpc('site_report', { p_days: period });
  if (error) {
    el.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Not switched on yet'),
      h('p', {}, /PGRST202/.test(error.code || '') ? 'Run supabase/visits.sql once in the Supabase SQL editor (the Music Theory project), then reload this page.' : error.message)));
    return;
  }
  const t = tally(data || []);
  const tile = (n, what, note) => h('section', { class: 'card' }, h('strong', {}, String(n)), h('span', {}, what), h('p', { class: 'muted small' }, note));
  const days = Array.from({ length: period }, (_, i) => new Date(Date.now() - (period - 1 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }));
  const most = Math.max(1, ...days.map((d) => t.days.get(d) || 0));
  const say = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  el.replaceChildren(
    h('div', { class: 'row wrap' }, h('h1', {}, 'Visits and clicks'), h('span', { class: 'spacer' }),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Period' }, [7, 28, 90].map((d) => h('button', { type: 'button', class: d === period ? 'on' : '', 'aria-pressed': String(d === period), onclick: () => show(d) }, `${d} days`)))),
    h('div', { class: 'tiles' },
      tile(t.landing, 'visits to the landing page', 'Arrived from somewhere else'),
      tile(t.theory, 'straight to the theory site', 'Without passing the landing page'),
      tile(t.starts, 'pressed a Start button', 'Any button on the landing page that opens the course'),
      tile(t.lessons, 'lessons opened', 'By anyone, students included')),
    h('section', { class: 'card' }, h('h3', {}, 'Visits each day, both sites'),
      h('div', { class: 'days', role: 'img', 'aria-label': `Visits each day for ${period} days; the busiest day had ${t.days.size ? most : 0}` },
        days.map((d) => h('i', { class: t.days.get(d) ? '' : 'none', style: `height:${((t.days.get(d) || 0) / most) * 100}%`, title: `${say(d)}: ${t.days.get(d) || 0}` }))),
      h('p', { class: 'muted small' }, `${say(days[0])} to ${say(days[days.length - 1])}. Busiest day: ${t.days.size ? most : 0}.`)),
    h('div', { class: 'pair' },
      bars('Where they come from', 'Visits to both sites. Apps sometimes hide where a visit came from.', t.sources, (s) => SOURCES[s] || s),
      bars('Where they click', 'Buttons on the landing page, once per visit to the page.', t.buttons, (b) => BUTTONS[b] || b)),
    bars('What they open', 'Pages on the theory site.', t.pages, pageName),
    h('p', { class: 'muted small' }, 'These are visits, not people: without cookies, someone who comes back counts again. Your own visits to the theory site aren’t counted while you’re signed in. To leave out this device on the landing page, open ',
      h('a', { href: 'https://everythingsoundacademy.com/?nocount' }, 'everythingsoundacademy.com/?nocount'), ' once.'));
}

async function start() {
  renderAccountWidget(document.getElementById('account-widget'));
  const me = await myProfile();
  if (me?.role === 'teacher') return show();
  el.replaceChildren(h('section', { class: 'card' }, h('h1', {}, 'Visits and clicks'), h('p', {}, 'Only the teacher can see this page. Sign in with the teacher account.'),
    h('a', { class: 'btn primary', href: 'account.html' }, 'Sign in')));
}
if (el) start();
