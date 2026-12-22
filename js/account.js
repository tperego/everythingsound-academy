// Account page: sign in / create account, then "My profile": progress, submissions and the teacher's feedback.

import { RECORDING_URL, courseXpEvents, joinCourse, leaderboard, listPieces, myCourses, myPlan, myProfile, myProgress, mySubmissions, myXpEvents, onPasswordRecovery, renderAccountWidget, requestPasswordReset, resendConfirmation, setLeaderboardOptIn, setNewPassword, setNewsletter, signIn, signOut, signUp, upcomingSessions, updateMyName } from './auth.js?v=202612220950';
import { bar, journeyCard, leaderboardList, summarise } from './game.js?v=202612220950';
import { COURSE, courseLessons } from './course.js?v=202612220950';
import { findExercise } from './lessons.js?v=202612220950';
import { PLAN_LABEL, feedbackText } from './plans.js?v=202612220950';
import { h, store, toast } from './util.js?v=202612220950';
import { spiralSvg } from './rings.js?v=202612220950';
import { mountSoundButton, soundPicker } from './sound.js?v=202612220950';
import {} from './visits.js?v=202612220950'; // counts the visit, without cookies

mountSoundButton();

const NEWS_TEXT = 'Email me about new lessons, courses and events from Everything Sound Academy (you can stop any time)';

const main = document.getElementById('main');
const next = new URLSearchParams(location.search).get('next');
// Arriving from a password-reset or confirmation email: read the link before Supabase tidies the address bar.
const linkHash = new URLSearchParams(location.hash.slice(1));
let recovering = linkHash.get('type') === 'recovery';
const confirmed = linkHash.get('type') === 'signup';
const linkError = linkHash.get('error_description');

function goNext() {
  // Only go back to a page of this site.
  if (next && /^[a-z]+\.html(\?[^#]*)?$/.test(next)) location.href = next;
  else render();
}

async function render() {
  if (recovering) { renderNewPassword(); return; }
  const p = await myProfile();
  renderAccountWidget(document.getElementById('account-widget'));
  if (!p) renderSignIn();
  else renderProfile(p);
}

// ---------- Sign in / create account ----------

function renderSignIn(mode = 'signin') {
  const msg = h('p', { class: 'status', role: 'status' });
  const field = (label, attrs) => h('label', { class: 'field' }, label, h('input', attrs));
  const busy = (form, on) => form.querySelectorAll('button, input').forEach((x) => { x.disabled = on; });

  const signinForm = h('form', {
    class: 'auth-form',
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      busy(f, true);
      msg.textContent = 'Signing in…';
      try {
        await signIn({ email: f.email.value.trim(), password: f.password.value });
        goNext();
      } catch (err) {
        msg.replaceChildren(err.message);
        if (err.unconfirmed) msg.append(' ', resendLink(f.email.value.trim()));
        busy(f, false);
      }
    },
  },
    field('Email', { type: 'email', name: 'email', required: true, autocomplete: 'email' }),
    field('Password', { type: 'password', name: 'password', required: true, autocomplete: 'current-password' }),
    h('button', { type: 'submit', class: 'btn primary' }, 'Sign in'));

  const signupForm = h('form', {
    class: 'auth-form',
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.password.value.length < 8) { msg.textContent = 'The password needs at least 8 characters.'; return; }
      busy(f, true);
      msg.textContent = 'Creating your account…';
      try {
        const email = f.email.value.trim();
        const r = await signUp({ name: f.name.value.trim(), email, password: f.password.value, code: f.code.value.trim(), newsletter: f.newsletter.checked });
        if (r.needsConfirm) {
          f.replaceWith(h('div', { class: 'auth-form' },
            h('p', {}, h('strong', {}, 'Almost there! '), `We’ve sent an email to ${email}. Open the link in it to confirm your account, and you’ll be signed in.`),
            h('p', { class: 'muted small' }, 'Nothing after a few minutes? Check your spam folder, or ', resendLink(email), '.')));
          msg.textContent = '';
          return;
        }
        toast('Welcome! Your account is ready.');
        goNext();
      } catch (err) {
        msg.textContent = err.message;
        busy(f, false);
      }
    },
  },
    field('Your name', { type: 'text', name: 'name', required: true, autocomplete: 'name', maxlength: 120, placeholder: 'First and last name' }),
    field('Email', { type: 'email', name: 'email', required: true, autocomplete: 'email' }),
    field('Password (at least 8 characters)', { type: 'password', name: 'password', required: true, minlength: 8, autocomplete: 'new-password' }),
    field('Class code (only if your teacher gave you one)', { type: 'text', name: 'code', autocomplete: 'off' }),
    h('label', { class: 'check-row' }, h('input', { type: 'checkbox', name: 'newsletter' }), ` ${NEWS_TEXT}`),
    h('button', { type: 'submit', class: 'btn primary' }, 'Create my account'));

  const tab = (id, label) => h('button', { type: 'button', class: mode === id ? 'on' : '', 'aria-pressed': String(mode === id), onclick: () => renderSignIn(id) }, label);
  main.replaceChildren(h('section', { class: 'card auth-card' },
    h('p', { class: 'eyebrow' }, COURSE.academy),
    h('h1', {}, mode === 'signin' ? 'Sign in' : 'Create your account'),
    h('p', { class: 'muted' }, 'With an account, your submissions and your teacher’s feedback are kept in your profile, and your Sandbox pieces are saved online.'),
    h('div', { class: 'seg' }, tab('signin', 'Sign in'), tab('signup', 'Create account')),
    mode === 'signin' ? signinForm : signupForm,
    msg,
    mode === 'signin' ? h('p', { class: 'muted small' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); renderForgot(); } }, 'Forgot your password?')) : ''));
  if (linkError && mode === 'signin') msg.textContent = /expired|invalid/i.test(linkError) ? 'That email link has expired or was already used. Sign in below, or ask for a new link.' : linkError;
}

// "Send it again" link for the confirmation email.
function resendLink(email) {
  const a = h('a', { href: '#', onclick: async (e) => {
    e.preventDefault();
    a.textContent = 'sending…';
    try { await resendConfirmation(email); a.replaceWith('a new confirmation email is on its way'); }
    catch (err) { a.replaceWith(err.message); }
  } }, 'send the confirmation email again');
  return a;
}

// ---------- Forgotten password ----------

function renderForgot() {
  const msg = h('p', { class: 'status', role: 'status' });
  const form = h('form', {
    class: 'auth-form',
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      f.querySelectorAll('button, input').forEach((x) => { x.disabled = true; });
      msg.textContent = 'Sending…';
      try {
        await requestPasswordReset(f.email.value.trim());
        msg.textContent = 'If there is an account with this email, a link to choose a new password is on its way. Check your inbox (and spam). The link works once, for one hour.';
      } catch (err) {
        msg.textContent = err.message;
        f.querySelectorAll('button, input').forEach((x) => { x.disabled = false; });
      }
    },
  },
    h('label', { class: 'field' }, 'Email', h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email' })),
    h('button', { type: 'submit', class: 'btn primary' }, 'Email me a reset link'));
  main.replaceChildren(h('section', { class: 'card auth-card' },
    h('p', { class: 'eyebrow' }, COURSE.academy),
    h('h1', {}, 'Forgot your password?'),
    h('p', { class: 'muted' }, 'Type the email you signed up with. We’ll send you a link to choose a new password.'),
    form, msg,
    h('p', { class: 'muted small' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); renderSignIn(); } }, '← Back to sign in'))));
}

function renderNewPassword() {
  const msg = h('p', { class: 'status', role: 'status' });
  const form = h('form', {
    class: 'auth-form',
    onsubmit: async (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.password.value.length < 8) { msg.textContent = 'The password needs at least 8 characters.'; return; }
      if (f.password.value !== f.again.value) { msg.textContent = 'The two passwords don’t match.'; return; }
      f.querySelectorAll('button, input').forEach((x) => { x.disabled = true; });
      msg.textContent = 'Saving…';
      try {
        await setNewPassword(f.password.value);
        recovering = false;
        history.replaceState(null, '', 'account.html');
        toast('New password saved. You’re signed in.');
        render();
      } catch (err) {
        msg.textContent = err.message;
        f.querySelectorAll('button, input').forEach((x) => { x.disabled = false; });
      }
    },
  },
    h('label', { class: 'field' }, 'New password (at least 8 characters)', h('input', { type: 'password', name: 'password', required: true, minlength: 8, autocomplete: 'new-password' })),
    h('label', { class: 'field' }, 'Type it again', h('input', { type: 'password', name: 'again', required: true, minlength: 8, autocomplete: 'new-password' })),
    h('button', { type: 'submit', class: 'btn primary' }, 'Save my new password'));
  main.replaceChildren(h('section', { class: 'card auth-card' },
    h('p', { class: 'eyebrow' }, COURSE.academy),
    h('h1', {}, 'Choose a new password'),
    form, msg));
}

// ---------- Profile ----------

function fmtDate(s) {
  return s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

async function renderProfile(p) {
  main.replaceChildren(h('p', { class: 'muted' }, 'Loading your work…'));
  let subs = [];
  let progress = null;
  let pieces = null;
  let events = null;
  let board = null;
  let plan = null;
  try {
    [subs, progress, pieces, events, board, plan] = await Promise.all([mySubmissions(), myProgress(), listPieces(), myXpEvents(true), leaderboard().catch(() => null), myPlan(true).catch(() => null)]);
  } catch (err) {
    toast(err.message);
  }
  const teacher = p.role === 'teacher';

  const nameInput = h('input', { type: 'text', value: p.full_name, maxlength: 120, 'aria-label': 'Your name' });
  const head = h('section', { class: 'profile-head' },
    h('div', {},
      h('p', { class: 'eyebrow' }, p.role === 'teacher' ? 'Teacher' : 'Student'),
      h('h1', {}, p.full_name || 'My profile'),
      h('p', { class: 'muted' }, p.email)),
    h('div', { class: 'row wrap' },
      p.role === 'teacher' ? h('a', { class: 'btn primary', href: 'mark.html' }, 'Open the submissions inbox') : '',
      p.role === 'teacher' ? h('a', { class: 'btn', href: 'students.html' }, 'Students’ progress and badges') : '',
      p.role === 'teacher' ? h('a', { class: 'btn', href: 'membership.html#sessions' }, '📅 Sessions and membership') : '',
      p.role === 'teacher' ? h('a', { class: 'btn', href: 'students.html?mailing=1' }, '📧 Mailing list') : '',
      h('button', { type: 'button', class: 'btn ghost', onclick: async () => { await signOut(); toast('Signed out.'); render(); } }, 'Sign out')));

  // Progress per lesson
  const lessons = courseLessons();
  const local = (id) => store.get(`es.status.${id}`, {});
  const progressList = h('ol', { class: 'lesson-list' }, lessons.map((l, i) => {
    const st = { ...local(l.id), ...(progress?.[l.id] || {}) };
    const done = l.exercises.filter((e) => st[e.id] === 'passed' || st[e.id] === 'submitted').length;
    const state = done === l.exercises.length ? 'done' : done || Object.keys(st).length ? 'started' : 'new';
    return h('li', {}, h('a', { class: `lesson-card ${state}`, href: `lesson.html?lesson=${encodeURIComponent(l.id)}` },
      h('span', { class: 'lesson-num' }, String(i + 1)),
      h('span', { class: 'lesson-text' }, h('strong', {}, l.title)),
      h('span', { class: `lesson-progress ${state}` }, `${done} / ${l.exercises.length}`)));
  }));

  // The course as a spiral: finished lessons are filled in, and a click opens a lesson.
  const finished = (l) => {
    const st = { ...local(l.id), ...(progress?.[l.id] || {}) };
    return l.exercises.every((e) => st[e.id] === 'passed' || st[e.id] === 'submitted');
  };
  const nextLesson = lessons.find((l) => !finished(l));
  const doneCount = lessons.filter(finished).length;
  const lessonUrl = (l) => `lesson.html?lesson=${encodeURIComponent(l.id)}`;
  const picture = h('div', { class: 'spiral-box' });
  picture.innerHTML = spiralSvg(lessons.map((l) => ({ href: lessonUrl(l), title: l.title, state: finished(l) ? 'done' : l === nextLesson ? 'next' : '' })), `${doneCount} of ${lessons.length}`);
  const spiralCard = teacher ? '' : h('section', { class: 'card spiral-card' }, picture,
    h('div', {},
      h('p', { class: 'eyebrow' }, 'Your course'),
      h('h2', {}, doneCount === lessons.length ? 'Every lesson finished' : `${doneCount} of ${lessons.length} lessons finished`),
      h('p', { class: 'muted' }, nextLesson ? 'Each circle is a lesson. Press one to open it.' : 'The Zen Master is waiting for you.'),
      nextLesson ? h('a', { class: 'btn primary', href: lessonUrl(nextLesson) }, `Continue: ${nextLesson.title}`) : h('a', { class: 'btn primary', href: 'zen.html' }, 'Face the Master')));

  // Submissions and feedback
  const subList = subs.length
    ? h('div', { class: 'sub-cards' }, subs.map((s) => {
      const { lesson } = findExercise(s.lesson_id, s.exercise_id);
      const scores = Array.isArray(s.scores) ? s.scores : [];
      const total = scores.reduce((a, x) => a + (Number(x.score) || 0), 0);
      const max = scores.reduce((a, x) => a + (Number(x.max) || 0), 0);
      return h('article', { class: `sub-card ${s.status}` },
        h('div', { class: 'sub-card-head' },
          h('div', {},
            h('strong', {}, s.exercise_title || s.exercise_id),
            h('div', { class: 'muted small' }, `${lesson ? lesson.title + ' · ' : ''}sent ${fmtDate(s.created_at)}`)),
          s.status === 'marked'
            ? h('span', { class: 'score-pill' }, max ? `${total} / ${max}` : 'Marked')
            : h('span', { class: 'badge' }, 'Waiting for feedback')),
        s.status === 'marked' && s.comment ? h('blockquote', { class: 'comment' }, s.comment) : '',
        h('a', { class: 'btn small', href: `lesson.html?lesson=${encodeURIComponent(s.lesson_id)}&ex=${encodeURIComponent(s.exercise_id)}&submission=${encodeURIComponent(s.id)}` },
          s.status === 'marked' ? 'See the feedback and my piece' : 'See what I sent'));
    }))
    : h('p', { class: 'muted' }, 'Nothing submitted yet. When you submit an exercise, it appears here, and so does your teacher’s feedback.');

  const nameRow = h('div', { class: 'row wrap' }, nameInput,
    h('button', { type: 'button', class: 'btn small', onclick: async () => {
      try { await updateMyName(nameInput.value.trim()); toast('Name saved.'); render(); } catch (err) { toast(err.message); }
    } }, 'Save name'));

  // Leaderboard: this week or all time. Students choose whether classmates can see them.
  let boardCard = '';
  if (board) {
    let by = 'week_xp';
    const listBox = h('div');
    const draw = () => listBox.replaceChildren(leaderboardList(board, { by, teacher }));
    const tab = (id, label) => h('button', { type: 'button', class: by === id ? 'on' : '', 'aria-pressed': String(by === id), onclick: (e) => {
      by = id;
      e.target.parentNode.querySelectorAll('button').forEach((b) => { const on = b === e.target; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      draw();
    } }, label);
    draw();
    const optIn = teacher ? '' : h('label', { class: 'check-row' },
      h('input', { type: 'checkbox', checked: !!p.show_on_leaderboard, onchange: async (e) => {
        const on = e.target.checked;
        e.target.disabled = true;
        try {
          await setLeaderboardOptIn(on);
          toast(on ? 'You’re on the class leaderboard.' : 'You’re hidden from the class leaderboard.');
          render();
        } catch (err) {
          e.target.checked = !on;
          e.target.disabled = false;
          toast(err.message);
        }
      } }),
      ' Show me on the class leaderboard (classmates see your name and XP)');
    boardCard = h('section', { class: 'card' },
      h('h2', {}, teacher ? 'Class activity' : 'Class leaderboard'),
      h('p', { class: 'muted small' }, teacher
        ? 'Every student’s XP and when they last practised: tap a name to see their progress and badges. Students only see classmates who chose to be on the leaderboard.'
        : 'Only classmates who choose to appear are listed.'),
      h('div', { class: 'seg' }, tab('week_xp', 'This week'), tab('xp', 'All time')),
      listBox,
      optIn);
  }

  // My courses: one account for every Academy course, each with its own XP, levels and badges.
  // Tabs switch between them; the other course is one click away.
  const REC = RECORDING_URL;
  const inRec = teacher || (await myCourses().catch(() => [])).includes('recording');
  const recEvents = inRec && !teacher ? await courseXpEvents('recording').catch(() => null) : null;
  const joinStatus = h('span', { class: 'status', role: 'status' });
  const joinForm = h('form', { class: 'row wrap' },
    h('input', { type: 'text', name: 'code', required: true, autocomplete: 'off', placeholder: 'Recording class code', 'aria-label': 'Recording class code' }),
    h('button', { type: 'submit', class: 'btn primary' }, 'Join Recording'), joinStatus);
  joinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    joinStatus.textContent = 'Checking…';
    try {
      const c = await joinCourse(joinForm.code.value.trim());
      joinStatus.replaceChildren(c === 'recording' ? h('span', {}, 'You’re in! ', h('a', { href: REC }, 'Open Recording →')) : 'You joined another course with that code.');
    } catch (err) { joinStatus.textContent = err.message; }
  });

  const theoryPanel = h('div', { class: 'course-panel' },
    spiralCard,
    !teacher && events ? h('div', { class: 'cols' }, journeyCard(summarise(events), events), boardCard) : '');
  const recPanel = h('div', { class: 'course-panel' }, h('section', { class: 'card' },
    h('h2', {}, 'Recording and Signal Flow'),
    inRec ? recordingSummary(recEvents, teacher) : h('div', {},
      h('p', { class: 'muted' }, 'The Live room module is free. The whole course comes with ', h('a', { href: 'membership.html' }, 'membership'), ', or with a Recording class code from your teacher:'),
      joinForm,
      h('p', { class: 'muted small' }, 'On the Recording site, sign in with this same email and password.')),
    h('div', { class: 'row wrap mt' },
      h('a', { class: 'btn primary', href: REC }, inRec ? 'Go to the Recording course →' : 'See the Recording course →'),
      inRec && !teacher ? h('a', { class: 'btn', href: `${REC}account.html#journey` }, 'All my Recording badges') : '')));
  let which = store.get('es.profile.course', 'music-theory');
  const tabs = h('div', { class: 'seg course-tabs', role: 'tablist', 'aria-label': 'Courses' });
  const showCourse = (id) => {
    which = id;
    store.set('es.profile.course', id);
    theoryPanel.hidden = id !== 'music-theory';
    recPanel.hidden = id !== 'recording';
    tabs.querySelectorAll('button').forEach((b) => { const on = b.dataset.course === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  };
  tabs.append(
    h('button', { type: 'button', role: 'tab', 'data-course': 'music-theory', onclick: () => showCourse('music-theory') }, '🎼 Music Theory'),
    h('button', { type: 'button', role: 'tab', 'data-course': 'recording', onclick: () => showCourse('recording') }, '🎚️ Recording'));
  const coursesCard = h('section', { class: 'card courses-strip', id: 'courses' },
    h('div', { class: 'courses-strip-head' },
      h('div', {}, h('h2', {}, 'My courses'),
        h('p', { class: 'muted small' }, 'One account for every Everything Sound Academy course. Each course keeps its own XP, levels and badges.')),
      tabs));
  showCourse(which);

  // Newsletter: asked once of accounts made before the tick-box existed; changed any time below.
  const hasNews = !teacher && 'newsletter' in p;
  const newsAsk = hasNews && p.newsletter === null ? h('section', { class: 'card news-ask' },
    h('div', {}, h('h2', {}, 'Stay in touch?'),
      h('p', { class: 'muted' }, 'Get an email now and then about new lessons, new courses and events at Everything Sound Academy. No spam, and you can stop any time.')),
    h('div', { class: 'row wrap' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => chooseNews(true) }, 'Yes, email me'),
      h('button', { type: 'button', class: 'btn', onclick: () => chooseNews(false) }, 'No thanks'))) : '';
  async function chooseNews(on) {
    try { await setNewsletter(on); toast(on ? 'Thanks! You’re on the mailing list.' : 'No emails. You can change this in your profile.'); render(); } catch (err) { toast(err.message); }
  }
  const newsRow = hasNews ? h('label', { class: 'check-row' },
    h('input', { type: 'checkbox', checked: !!p.newsletter, onchange: async (e) => {
      const on = e.target.checked;
      e.target.disabled = true;
      try { await setNewsletter(on); toast(on ? 'You’re on the mailing list.' : 'You’re off the mailing list.'); } catch (err) { e.target.checked = !on; toast(err.message); }
      e.target.disabled = false;
    } }), ` ${NEWS_TEXT}`) : '';

  // Membership: this account's plan, the feedback left and the next booked session.
  const next = plan && !teacher && plan.plan !== 'free'
    ? ((await upcomingSessions().catch(() => null)) || []).find((x) => x.mine) : null;
  const membershipCard = plan && !teacher ? h('section', { class: 'card membership-card' },
    h('div', {},
      h('p', { class: 'eyebrow' }, 'Membership'),
      h('h2', {}, PLAN_LABEL[plan.plan] || 'Free'),
      h('p', { class: 'muted small' }, `Feedback from Dr Tommaso: ${feedbackText(plan)}.`,
        plan.plan === 'free' ? ' Members get live group sessions, a private session, 30 pieces of feedback a month and the Recording course.' : ''),
      next ? h('p', { class: 'small' }, h('strong', {}, 'Next session: '),
        `${new Date(next.starts_at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${next.title || (next.kind === 'group' ? 'Group session' : 'Private session')}`) : ''),
    h('a', { class: `btn${plan.plan === 'free' ? ' primary' : ''}`, href: plan.plan === 'free' ? 'membership.html' : 'membership.html#sessions' }, plan.plan === 'free' ? 'See membership' : next ? 'My sessions' : 'Book a session')) : '';

  main.replaceChildren(
    head,
    newsAsk,
    membershipCard,
    coursesCard,
    theoryPanel,
    recPanel,
    h('section', { class: 'card' }, h('h2', {}, 'My feedback'), subList),
    teacher ? boardCard : '',
    h('div', { class: 'cols' },
      h('section', { class: 'card' }, h('h2', {}, 'My progress'), progressList),
      h('section', { class: 'card' },
        h('h2', {}, 'My Sandbox'),
        h('p', { class: 'muted' }, pieces ? `${pieces.length} piece${pieces.length === 1 ? '' : 's'} saved to your account.` : 'Your Sandbox pieces are saved to your account.'),
        h('a', { class: 'btn primary', href: 'sandbox.html' }, 'Open the Sandbox'),
        h('h3', { class: 'mt' }, 'My name'),
        h('p', { class: 'muted small' }, 'This is the name your teacher sees.'),
        nameRow,
        h('h3', { class: 'mt', id: 'sound' }, 'My sound'),
        h('p', { class: 'muted small' }, 'Used in every lesson, game and the Sandbox. Press one to hear it.'),
        soundPicker(),
        hasNews ? h('h3', { class: 'mt' }, 'Emails') : '',
        newsRow)));
  if (location.hash === '#journey') document.getElementById('journey')?.scrollIntoView({ block: 'start' });
}

// Recording's level names (its own site has the badges; this is the summary shown on the Music Theory profile).
const RECORDING_LEVELS = [
  { xp: 0, name: 'Runner' }, { xp: 100, name: 'Cable coiler' }, { xp: 250, name: 'Tape op' }, { xp: 450, name: 'Assistant engineer' },
  { xp: 700, name: 'Second engineer' }, { xp: 1000, name: 'Recording engineer' }, { xp: 1400, name: 'Mix engineer' },
  { xp: 1900, name: 'Chief engineer' }, { xp: 2500, name: 'Producer' }, { xp: 3200, name: 'Studio manager' }, { xp: 4000, name: 'Studio legend' },
];
function recordingSummary(events, teacher) {
  if (teacher) return h('p', { class: 'muted' }, 'You teach this course. Students’ Recording XP and badges are on the Recording site.');
  if (!events) return h('p', { class: 'muted' }, 'Your Recording XP will show here once you start the course.');
  const s = summarise(events, new Date(), RECORDING_LEVELS);
  const l = s.level;
  return h('div', { class: 'journey-top' },
    h('div', { class: 'lvl-big' }, h('span', { class: 'lvl-badge big' }, String(l.n)),
      h('div', {}, h('strong', {}, `Level ${l.n} · ${l.name}`),
        h('div', { class: 'muted small' }, l.next ? `${s.xp} XP · ${l.to - s.xp} more to reach ${l.next}` : `${s.xp} XP · you reached the top level!`),
        bar(l))),
    h('div', { class: 'journey-stats' },
      h('div', { class: 'stat' }, h('strong', {}, `🔥 ${s.current}`), h('span', { class: 'muted small' }, 'day streak')),
      h('div', { class: 'stat' }, h('strong', {}, `${s.best}`), h('span', { class: 'muted small' }, 'best streak')),
      h('div', { class: 'stat' }, h('strong', {}, `⚡ ${s.week}`), h('span', { class: 'muted small' }, 'XP this week'))));
}

onPasswordRecovery(() => { recovering = true; renderNewPassword(); });
render().then(() => { if (confirmed && !linkError) toast('Email confirmed. Welcome to the Academy!'); });
