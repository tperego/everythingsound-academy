// Teacher: every student's level, badges, streak, lesson progress and submissions.
// The database only lets the teacher account read other students' rows (supabase/schema.sql, game.sql).

import { chatDelete, classData, classPlans, mailingList, myProfile, paidWaiting, renderAccountWidget, setMembership } from './auth.js?v=202612220935';
import { courseLessons } from './course.js?v=202612220935';
import { earnedBadges, journeyCard, summarise } from './game.js?v=202612220935';
import { findExercise } from './lessons.js?v=202612220935';
import { PLAN_LABEL } from './plans.js?v=202612220935';
import { h, store, toast } from './util.js?v=202612220935';
import { mountSoundButton } from './sound.js?v=202612220935';

mountSoundButton();

const listEl = document.getElementById('student-list');
const detailEl = document.getElementById('detail');
const DONE = new Set(['passed', 'submitted']);
const STATUS_TEXT = { tried: 'tried', passed: 'checks passed', submitted: 'sent to you' };

let rows = []; // one per student, see build()
let plans = new Map(); // student id -> {plan, feedback_used, feedback_limit, member_since} (supabase/membership.sql)
let paid = new Map(); // student id -> their "Payment made" message: paid through Stripe, membership not switched on yet
let currentId = new URLSearchParams(location.search).get('id');
let sortBy = store.get('es.students.sort', 'active');
let filter = '';
let mailing = new URLSearchParams(location.search).has('mailing');

const fmtDay = (d) => (d ? new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '');

/** One summary per student from the whole class's rows. */
function build({ students, events, progress, subs }) {
  const by = (list, key) => {
    const m = new Map();
    for (const r of list) (m.get(r[key]) || m.set(r[key], []).get(r[key])).push(r);
    return m;
  };
  const ev = by(events, 'user_id');
  const pr = by(progress, 'user_id');
  const sb = by(subs, 'student_id');
  const lessons = courseLessons();
  return students.map((p) => {
    const evs = (ev.get(p.id) || []).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    const status = {};
    for (const r of pr.get(p.id) || []) (status[r.lesson_id] ||= {})[r.exercise_id] = r.status;
    const s = summarise(evs);
    const lessonsDone = lessons.filter((l) => l.exercises.length && l.exercises.every((e) => DONE.has(status[l.id]?.[e.id]))).length;
    const practice = [...evs.filter((e) => e.kind !== 'marked').map((e) => e.created_at), ...(pr.get(p.id) || []).map((r) => r.updated_at)].filter(Boolean).sort();
    const mine = sb.get(p.id) || [];
    return {
      id: p.id,
      name: p.full_name || 'Student (no name yet)',
      joined: p.created_at,
      listed: p.show_on_leaderboard,
      events: evs,
      summary: s,
      badges: earnedBadges(s).length,
      status,
      lessonsDone,
      lessonsTotal: lessons.length,
      lastActive: practice[practice.length - 1] || null,
      subs: mine,
      waiting: mine.filter((x) => x.status !== 'marked').length,
    };
  });
}

// ---------- The list on the left ----------

function sorted() {
  const f = filter.trim().toLowerCase();
  const list = rows.filter((r) => !f || r.name.toLowerCase().includes(f));
  const byName = (a, b) => a.name.localeCompare(b.name);
  if (sortBy === 'xp') return list.sort((a, b) => b.summary.xp - a.summary.xp || byName(a, b));
  if (sortBy === 'active') return list.sort((a, b) => String(b.lastActive || '').localeCompare(String(a.lastActive || '')) || byName(a, b));
  return list.sort(byName);
}

function renderList() {
  const tab = (id, label) => h('button', {
    type: 'button', class: sortBy === id ? 'on' : '', 'aria-pressed': String(sortBy === id),
    onclick: () => { sortBy = id; store.set('es.students.sort', id); renderList(); },
  }, label);
  const search = h('input', {
    type: 'search', class: 'student-search', placeholder: 'Find a student', value: filter, 'aria-label': 'Find a student',
    oninput: (e) => { filter = e.target.value; drawItems(); },
  });
  const items = h('ul', { class: 'sub-list' });
  const drawItems = () => {
    const list = sorted();
    items.replaceChildren(...(list.length ? list.map((r) => h('li', {},
      h('button', { type: 'button', class: `sub-item${r.id === currentId ? ' on' : ''}`, onclick: () => select(r.id) },
        h('span', { class: 'lvl-badge small-lvl', title: `Level ${r.summary.level.n}` }, String(r.summary.level.n)),
        h('span', { class: 'sub-text' },
          h('strong', {}, r.name, planPill(r.id)),
          h('span', { class: 'muted small' }, [
            `${r.summary.xp} XP`,
            `${r.lessonsDone}/${r.lessonsTotal} lessons`,
            `🏅 ${r.badges}`,
            r.summary.current ? `🔥 ${r.summary.current}` : '',
          ].filter(Boolean).join(' · ')),
          h('span', { class: 'muted small' }, r.lastActive ? `Active ${fmtDay(r.lastActive)}` : 'Not started yet',
            r.waiting ? h('b', { class: 'waiting' }, ` · ${r.waiting} to mark`) : ''),
          h('span', { class: 'mini-prog', role: 'img', 'aria-label': `${r.lessonsDone} of ${r.lessonsTotal} lessons finished` },
            courseLessons().map((l) => h('i', { class: l.exercises.every((e) => DONE.has(r.status[l.id]?.[e.id])) ? 'y' : r.status[l.id] ? 'some' : '' }))),
          paid.has(r.id) ? h('span', { class: 'small paid-note' }, '💳 Paid: start membership') : '')))) : [h('li', { class: 'muted small' }, filter ? 'No student with that name.' : 'No students yet.')]));
  };
  drawItems();
  // New members who paid through Stripe and are waiting to be switched on.
  const waitingPaid = rows.filter((r) => paid.has(r.id));
  const paidAlert = waitingPaid.length ? h('section', { class: 'card paid-alert' },
    h('strong', {}, `💳 ${waitingPaid.length} new member${waitingPaid.length === 1 ? '' : 's'} to switch on`),
    h('p', { class: 'muted small' }, 'They came back from Stripe’s checkout. Check the payment in Stripe, then tap Start membership.'),
    h('div', { class: 'row wrap' }, waitingPaid.map((r) => h('button', { type: 'button', class: 'btn small primary', onclick: () => select(r.id) }, r.name)))) : '';
  listEl.replaceChildren(
    paidAlert,
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Course' }, h('button', { type: 'button', class: 'on', 'aria-pressed': 'true' }, 'Music Theory'),
      h('a', { class: 'btn small ghost', href: `https://recording.everythingsoundacademy.com/students.html${currentId ? `?id=${encodeURIComponent(currentId)}` : ''}` }, 'Recording')),
    h('h3', { class: 'inbox-title' }, `${rows.length} student${rows.length === 1 ? '' : 's'}`),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Sort students' }, tab('active', 'Recent'), tab('xp', 'XP'), tab('name', 'A–Z')),
    rows.length > 6 ? search : '',
    items,
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn small', onclick: load }, '↻ Refresh'),
      h('button', { type: 'button', class: `btn small${mailing ? ' primary' : ''}`, onclick: showMailing }, '📧 Mailing list'),
      h('a', { class: 'btn small ghost', href: 'visits.html' }, '📈 Visits and clicks'),
      h('a', { class: 'btn small ghost', href: 'membership.html#sessions' }, '📅 Sessions and membership')));
  if (filter) {
    search.focus();
    search.setSelectionRange(filter.length, filter.length);
  }
}

function planPill(id) {
  const p = plans.get(id)?.plan;
  return p && p !== 'free' ? h('span', { class: `plan-pill ${p}` }, PLAN_LABEL[p]) : '';
}

/** The membership box on a student's page: their plan, feedback used, and a switch for the teacher. */
function membershipBox(r) {
  const p = plans.get(r.id);
  if (!p) return '';
  const used = p.feedback_limit == null ? '' : `Feedback: ${Math.min(p.feedback_used, p.feedback_limit)} of ${p.feedback_limit}${p.plan === 'free' ? ' used in total' : ' used this month'}.`;
  const change = async (on) => {
    if (!on && !confirm(`End ${r.name}’s membership? They go back to the free plan and lose the Recording course (unless they joined it with a class code).`)) return;
    try {
      await setMembership(r.id, on);
      // The "Payment made" note has done its job: remove it, so the new member doesn't find it in their chat.
      if (on && paid.has(r.id)) await chatDelete(paid.get(r.id).id).catch(() => {});
      plans = await classPlans();
      paid = await paidWaiting(plans);
      toast(on ? `${r.name} is now a member.` : `${r.name}’s membership has ended.`);
      renderList();
      renderDetail();
    } catch (err) { toast(err.message); }
  };
  return h('section', { class: 'card membership-card' },
    h('div', {},
      h('p', { class: 'eyebrow' }, 'Plan'),
      h('h2', {}, PLAN_LABEL[p.plan] || p.plan),
      h('p', { class: 'muted small' }, used,
        p.member_since ? ` Member since ${fmtDay(p.member_since)}.` : '',
        p.plan === 'class' ? ' Joined with a class code: member perks included.' : ''),
      paid.has(r.id) ? h('p', { class: 'small paid-note' }, `💳 Paid through Stripe on ${fmtDay(paid.get(r.id).created_at)}. Check the payment in Stripe, then start the membership.`) : ''),
    p.plan === 'member'
      ? h('button', { type: 'button', class: 'btn', onclick: () => change(false) }, 'End membership')
      : h('button', { type: 'button', class: 'btn primary', onclick: () => change(true) }, 'Start membership'));
}

function select(id) {
  mailing = false;
  currentId = id;
  const url = new URL(location.href);
  url.searchParams.set('id', id);
  history.replaceState(null, '', url);
  renderList();
  renderDetail();
  if (matchMedia('(max-width: 860px)').matches) detailEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

// ---------- One student ----------

function progressCard(r) {
  const lessons = courseLessons();
  const exDone = lessons.reduce((a, l) => a + l.exercises.filter((e) => DONE.has(r.status[l.id]?.[e.id])).length, 0);
  const exTotal = lessons.reduce((a, l) => a + l.exercises.length, 0);
  return h('section', { class: 'card' },
    h('h2', {}, 'Lesson progress'),
    h('p', { class: 'muted small' }, `${r.lessonsDone} of ${lessons.length} lessons finished · ${exDone} of ${exTotal} exercises done. Each dot is an exercise: grey not opened, yellow tried, teal checks passed, green sent to you.`),
    h('ol', { class: 'lesson-list compact' }, lessons.map((l, i) => {
      const st = r.status[l.id] || {};
      const done = l.exercises.filter((e) => DONE.has(st[e.id])).length;
      const state = done === l.exercises.length && done ? 'done' : Object.keys(st).length ? 'started' : 'new';
      return h('li', {}, h('div', { class: `lesson-card ${state}` },
        h('span', { class: 'lesson-num' }, String(i + 1)),
        h('span', { class: 'lesson-text' }, h('strong', {}, l.title),
          h('span', { class: 'ex-dots' }, l.exercises.map((e) => h('span', {
            class: `st${st[e.id] ? ` st-${st[e.id]}` : ''}`,
            title: `${e.title}: ${STATUS_TEXT[st[e.id]] || 'not opened'}`,
          })))),
        h('span', { class: `lesson-progress ${state}` }, `${done} / ${l.exercises.length}`)));
    })));
}

function submissionsCard(r) {
  return h('section', { class: 'card' },
    h('h2', {}, 'Submissions'),
    r.subs.length
      ? h('div', { class: 'sub-cards' }, r.subs.map((s) => {
        const { lesson } = findExercise(s.lesson_id, s.exercise_id);
        const scores = Array.isArray(s.scores) ? s.scores : [];
        const total = scores.reduce((a, x) => a + (Number(x.score) || 0), 0);
        const max = scores.reduce((a, x) => a + (Number(x.max) || 0), 0);
        return h('article', { class: `sub-card ${s.status}` },
          h('div', { class: 'sub-card-head' },
            h('div', {},
              h('strong', {}, s.exercise_title || s.exercise_id),
              h('div', { class: 'muted small' }, `${lesson ? lesson.title + ' · ' : ''}sent ${fmtDay(s.created_at)}${s.marked_at ? ` · marked ${fmtDay(s.marked_at)}` : ''}`)),
            s.status === 'marked'
              ? h('span', { class: 'score-pill' }, max ? `${total} / ${max}` : 'Marked')
              : h('span', { class: 'badge' }, 'Waiting for you')),
          s.status === 'marked' && s.comment ? h('blockquote', { class: 'comment' }, s.comment) : '',
          h('a', { class: 'btn small', href: `mark.html?open=${encodeURIComponent(s.id)}` }, s.status === 'marked' ? 'Open in Inbox' : 'Mark it in Inbox'));
      }))
      : h('p', { class: 'muted' }, 'Nothing sent yet.'));
}

function renderDetail() {
  const r = rows.find((x) => x.id === currentId);
  if (!r) return;
  const s = r.summary;
  detailEl.replaceChildren(
    h('section', { class: 'profile-head' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Student'),
        h('h1', {}, r.name),
        h('p', { class: 'muted' }, [
          r.joined ? `Joined ${fmtDay(r.joined)}` : '',
          r.lastActive ? `last practised ${fmtDay(r.lastActive)}` : 'hasn’t practised yet',
          r.listed ? 'on the class leaderboard' : 'hidden from classmates',
        ].filter(Boolean).join(' · '))),
      h('div', { class: 'row wrap' },
        h('a', { class: 'btn primary', href: `chat.html?dm=${encodeURIComponent(r.id)}` }, '💬 Message'))),
    membershipBox(r),
    h('div', { class: 'cols' },
      progressCard(r),
      journeyCard(s, r.events, { title: 'Level, streak and badges', id: 'journey' })),
    submissionsCard(r));
}

// ---------- The mailing list: everyone who registered (both courses), for a newsletter tool ----------

const csvCell = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

function downloadCsv(name, list) {
  const head = ['email', 'name', 'newsletter', 'chose_on', 'email_confirmed', 'joined', 'courses'];
  const lines = list.map((r) => [r.email, r.full_name, r.newsletter === true ? 'yes' : r.newsletter === false ? 'no' : 'not asked',
    r.newsletter_at ? r.newsletter_at.slice(0, 10) : '', r.confirmed ? 'yes' : 'no', r.joined ? r.joined.slice(0, 10) : '', r.courses].map(csvCell).join(','));
  const blob = new Blob([`${head.join(',')}\n${lines.join('\n')}\n`], { type: 'text/csv' });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function showMailing() {
  mailing = true;
  currentId = null;
  const url = new URL(location.href);
  url.searchParams.delete('id');
  url.searchParams.set('mailing', '1');
  history.replaceState(null, '', url);
  renderList();
  detailEl.replaceChildren(h('p', { class: 'muted' }, 'Loading the mailing list…'));
  let list;
  try {
    list = (await mailingList()).filter((r) => r.role !== 'teacher');
  } catch (err) {
    detailEl.replaceChildren(h('section', { class: 'card' }, h('h1', {}, 'Mailing list'), h('p', { class: 'warn' }, err.message)));
    return;
  }
  const yes = list.filter((r) => r.newsletter === true);
  const no = list.filter((r) => r.newsletter === false);
  const unasked = list.filter((r) => r.newsletter == null);
  const day = new Date().toISOString().slice(0, 10);
  const copy = async () => {
    try { await navigator.clipboard.writeText(yes.map((r) => r.email).join(', ')); toast(`${yes.length} email${yes.length === 1 ? '' : 's'} copied.`); } catch { toast('Couldn’t copy. Download the file instead.'); }
  };
  const choice = (r) => (r.newsletter === true ? h('span', { class: 'badge ok' }, 'yes') : r.newsletter === false ? h('span', { class: 'muted small' }, 'no') : h('span', { class: 'muted small' }, 'not asked yet'));
  detailEl.replaceChildren(
    h('section', { class: 'profile-head' },
      h('div', {},
        h('p', { class: 'eyebrow' }, 'Everyone who registered'),
        h('h1', {}, 'Mailing list'),
        h('p', { class: 'muted' }, `${list.length} account${list.length === 1 ? '' : 's'} · ${yes.length} want emails · ${no.length} said no · ${unasked.length} not asked yet`)),
      h('div', { class: 'row wrap' },
        h('button', { type: 'button', class: 'btn primary', onclick: () => downloadCsv(`esa-newsletter-${day}.csv`, yes), disabled: !yes.length }, `⬇ Newsletter list (${yes.length})`),
        h('button', { type: 'button', class: 'btn', onclick: copy, disabled: !yes.length }, 'Copy their emails'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => downloadCsv(`esa-all-accounts-${day}.csv`, list) }, `⬇ All accounts (${list.length})`))),
    h('section', { class: 'card' },
      h('p', { class: 'muted small' }, 'Send newsletters only to the people who said yes: that’s the “Newsletter list”. New students choose with a tick-box when they create their account; students who joined earlier are asked once in their profile. Anyone can change their choice in their profile. The CSV files open in Excel or Numbers and import into Mailchimp, Brevo, Buttondown or any other newsletter tool. They hold email addresses, so keep them private.'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'mail-table' },
        h('thead', {}, h('tr', {}, ['Name', 'Email', 'Newsletter', 'Courses', 'Joined'].map((t) => h('th', {}, t)))),
        h('tbody', {}, list.slice().reverse().map((r) => h('tr', {},
          h('td', {}, r.full_name || '—'),
          h('td', {}, r.email, r.confirmed ? '' : h('span', { class: 'muted small' }, ' (not confirmed)')),
          h('td', {}, choice(r)),
          h('td', { class: 'small' }, (r.courses || '').replace('music-theory', 'Theory').replace('recording', 'Recording').split(' ').join(', ')),
          h('td', { class: 'small' }, fmtDay(r.joined)))))))));
}

// ---------- Start ----------

async function load() {
  const me = await myProfile();
  renderAccountWidget(document.getElementById('account-widget'));
  if (!me || me.role !== 'teacher') {
    listEl.replaceChildren(h('p', { class: 'muted small' }, me
      ? 'This page is only for the teacher account.'
      : 'Sign in with your teacher account to see your students’ progress.'),
    me ? '' : h('a', { class: 'btn small primary', href: 'account.html?next=students.html' }, 'Sign in'));
    return;
  }
  listEl.replaceChildren(h('p', { class: 'muted small' }, 'Loading your students…'));
  try {
    const [data, pl] = await Promise.all([classData(), classPlans()]);
    rows = build(data);
    plans = pl;
    paid = await paidWaiting(plans).catch(() => new Map());
  } catch (err) {
    listEl.replaceChildren(h('p', { class: 'warn' }, `Couldn’t load your students: ${err.message}`));
    return;
  }
  if (!rows.some((r) => r.id === currentId)) currentId = null;
  renderList();
  if (mailing) showMailing();
  else if (currentId) renderDetail();
  else if (rows.length && !matchMedia('(max-width: 860px)').matches) select(sorted()[0].id);
}

load().catch((err) => toast(err.message));
