// The Zen Master: the last challenge of the course. Four gates of questions, no mistakes allowed.
// One wrong answer closes the gate: begin it again with new questions. Pass all four for 100 XP
// and the Zen Theory Master badge. The questions come from the course's own quick-fire types (quiz.js).

import { COURSE, courseLessons, lessonProgress } from './course.js?v=202612221003';
import { QuizView, stopNotes } from './quiz.js?v=202612221003';
import { Player } from './audio.js?v=202612221003';
import { h, store, toast } from './util.js?v=202612221003';
import { awardZen, myProfile, myProgress, myXpEvents, renderAccountWidget } from './auth.js?v=202612221003';
import { summarise } from './game.js?v=202612221003';
import { markRings, ringsSvg } from './rings.js?v=202612221003';
import { LINES } from './zen-lines.js?v=202612221003';
import { WORDS, hush, preload, ready, setVoiceOn, speak, voiceOn, voiceReady } from './zen-voice.js?v=202612221003';
import { mountSoundButton } from './sound.js?v=202612221003';
import {} from './visits.js?v=202612221003'; // counts the visit, without cookies

mountSoundButton();

const $ = (s) => document.querySelector(s);
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const SEVENTHS5 = ['major triad + major 7th', 'major triad + minor 7th', 'minor triad + minor 7th', 'diminished triad + minor 7th', 'diminished triad + diminished 7th'];

const GATES = [
  { name: 'Sound', line: 'zen-gate-1', mix: [
    { type: 'hear-interval', options: { set: ALL } },
    { type: 'hear-interval', options: { set: ALL, together: true } },
    { type: 'chord-quality', options: { ear: true } },
    { type: 'chord-quality', options: { ear: true, kind: 'seventh', qualities: SEVENTHS5 } },
    { type: 'hear-cadence' },
  ] },
  { name: 'Names', line: 'zen-gate-2', mix: [
    { type: 'scale-spelling' },
    { type: 'enharmonic', options: { tricky: true } },
    { type: 'name-interval', options: { set: ALL } },
    { type: 'build-chord', options: { kind: 'seventh', qualities: SEVENTHS5 } },
    { type: 'find-fundamental' },
  ] },
  { name: 'Harmony', line: 'zen-gate-3', mix: [
    { type: 'diatonic-chord', options: { mode: 'minor' } },
    { type: 'build-diatonic' },
    { type: 'relative-key' },
    { type: 'common-chord' },
    { type: 'modulation-fifth' },
  ] },
  { name: 'Gravity', line: 'zen-gate-4', mix: [
    { type: 'gravity-path' },
    { type: 'tendency-tone' },
    { type: 'chord-pull' },
    { type: 'name-inversion' },
    { type: 'hear-meter' },
  ] },
];

// Few words. Heavy ones. The words live in zen-lines.js; here they are referred to by their file name.
const ids = (prefix) => LINES.map(([id]) => id).filter((id) => id.startsWith(prefix));
const WRONG = ids('zen-wrong-');
const PASSED = ids('zen-pass-');
const INTRO = 'zen-intro';
const LOCKED = 'zen-locked';
const WON = 'zen-won';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// ---------- The Master ----------

$('#zen-master').innerHTML = ringsSvg();

const voiceBox = $('#zen-voice');
voiceBox.checked = voiceOn();
voiceBox.addEventListener('change', () => setVoiceOn(voiceBox.checked));

// Download his lines for this page in the background (about 1.6 MB), the first words first.
// The lesson lines (zen-lesson-, zen-module-, zen-course) are said in the lessons, and zen-duet- in the TikTok scenes.
const HERE = LINES.map(([id]) => id).filter((id) => !/^zen-(lesson|module|course|duet)/.test(id));
const FIRST = [INTRO, LOCKED, 'zen-gate-1'];
preload([...FIRST, ...HERE.filter((id) => !FIRST.includes(id))]);

/** The Master speaks line `id` (see zen-lines.js): words in the bubble and, if allowed, his voice. */
function say(id) {
  const text = WORDS.get(id) || id;
  const el = $('#zen-words');
  el.textContent = text;
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  const master = $('#zen-master');
  master.classList.add('speaking');
  const stop = () => master.classList.remove('speaking');
  hush();
  if (!voiceBox.checked) { setTimeout(stop, 400 + text.length * 45); return; }
  speak(id, stop);
}

// ---------- The gates ----------

const player = new Player();
let quiz = null;
let gate = 0; // the gate being attempted (0..3); passed gates are kept until the page is closed
let teacher = false;

function drawGates(state = '') {
  markRings($('#zen-master'), GATES.map((g, i) => (i < gate || state === 'won' ? 'passed' : i === gate ? (state === 'failed' ? 'failed' : 'current') : '')));
  $('#zen-gates').replaceChildren(...GATES.map((g, i) => h('li', {
    class: `zen-gate${i < gate || state === 'won' ? ' passed' : ''}${i === gate && state !== 'won' ? ' current' : ''}${i === gate && state === 'failed' ? ' failed' : ''}`,
  }, h('span', { class: 'zen-gate-n' }, i < gate || state === 'won' ? '✓' : String(i + 1)), h('span', {}, g.name))));
}

function actions(...btns) {
  $('#zen-actions').replaceChildren(...btns);
}

function closeQuiz() {
  quiz?.destroy();
  quiz = null;
  $('#zen-quiz').hidden = true;
}

function enterGate() {
  closeQuiz();
  const g = GATES[gate];
  drawGates();
  say(g.line);
  actions(h('span', { class: 'muted small' }, `Gate ${gate + 1} of 4 · ${g.name} · five questions, no mistakes`));
  const box = $('#zen-quiz');
  box.hidden = false;
  quiz = new QuizView(box, {
    quiz: { mix: shuffle(g.mix), pass: g.mix.length },
    player,
    autostart: true,
    onAnswer: (ok) => {
      if (ok) return true;
      // One mistake: the gate closes. The answer stays on screen to learn from.
      stopNotes();
      say(pick(WRONG));
      drawGates('failed');
      actions(h('button', { type: 'button', class: 'btn primary', onclick: enterGate }, `Begin gate ${gate + 1} again`),
        h('span', { class: 'muted small' }, 'New questions every time.'));
      return false;
    },
    onResult: (correct, total) => {
      if (correct < total) return;
      gate++;
      if (gate >= GATES.length) { won(); return; }
      closeQuiz();
      drawGates();
      say(pick(PASSED));
      actions(h('button', { type: 'button', class: 'btn primary', onclick: enterGate }, `Enter gate ${gate + 1}: ${GATES[gate].name}`));
    },
  });
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function won() {
  closeQuiz();
  drawGates('won');
  say(WON);
  store.set('es.zen.done', new Date().toISOString());
  actions(h('div', { class: 'zen-won' },
    h('span', { class: 'zen-won-icon', 'aria-hidden': 'true' }, '🧘'),
    h('div', {}, h('strong', {}, 'Zen Theory Master'),
      h('div', { class: 'muted small' }, teacher ? 'Four gates, no mistakes. (Teachers don’t collect XP.)' : 'Four gates, no mistakes. The badge is yours.'))),
  h('button', { type: 'button', class: 'btn', onclick: () => { gate = 0; start(); } }, 'Face the Master again'));
  if (!teacher) {
    const gained = await awardZen();
    if (!gained && !(await myProfile())) toast('Sign in to keep the badge and the XP.');
  }
}

function start() {
  drawGates();
  say(INTRO);
  actions(h('button', { type: 'button', class: 'btn primary', onclick: enterGate }, gate ? `Enter gate ${gate + 1}: ${GATES[gate].name}` : 'Enter the first gate'),
    h('span', { class: 'muted small' }, 'Turn your sound on: some questions are played.'));
}

// ---------- Who may enter: everyone who finished every lesson (the teacher always) ----------

function lessonsLeft() {
  return courseLessons().filter((l) => lessonProgress(l).done < l.exercises.length);
}

async function mergeRemoteProgress() {
  const remote = await myProgress().catch(() => null);
  if (!remote) return;
  const rank = { tried: 1, passed: 2, submitted: 3 };
  for (const [lessonId, ex] of Object.entries(remote)) {
    const all = store.get(`es.status.${lessonId}`, {});
    for (const [k, v] of Object.entries(ex)) if ((rank[v] || 0) > (rank[all[k]] || 0)) all[k] = v;
    store.set(`es.status.${lessonId}`, all);
  }
}

(async () => {
  renderAccountWidget($('#account-widget'));
  const p = await myProfile().catch(() => null);
  await voiceReady; // know which lines are recorded before the Master's first words
  teacher = p?.role === 'teacher';
  await mergeRemoteProgress();
  const ev = p && !teacher ? await myXpEvents().catch(() => null) : null;
  const already = ev ? summarise(ev).count['zen-master'] >= 1 : false;
  const left = teacher ? [] : lessonsLeft();
  if (left.length) {
    drawGates();
    await ready(LOCKED);
    say(LOCKED);
    actions(h('div', {},
      h('p', { class: 'muted' }, `${left.length} lesson${left.length === 1 ? '' : 's'} of ${courseLessons().length} still to finish:`),
      h('ul', { class: 'small' }, left.map((l) => h('li', {}, h('a', { href: `lesson.html?lesson=${encodeURIComponent(l.id)}` }, l.title)))),
      h('a', { class: 'btn primary', href: 'index.html' }, `Back to ${COURSE.title}`)));
    return;
  }
  await ready(INTRO);
  start();
  if (already) $('#zen-actions').append(h('span', { class: 'muted small' }, ' You are already a Zen Theory Master. The Master does not mind being beaten twice.'));
  if (teacher) $('#zen-actions').append(h('span', { class: 'muted small' }, ' As the teacher you can always enter; students need every lesson finished.'));
})();
