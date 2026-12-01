// Prompter (prompter.html): your cues while the scenes play in record2.html (same browser, another window).
// The scenes page sends what happens (BroadcastChannel 'es-scenes'); this page shows what to say, the right
// answers, and what comes next, and sends back play / pause / next. Keep this window out of the screen recording.

import { SCENES as WEEKS_1_3 } from './scene-list.js?v=202612011507';
import { SCENES as WEEKS_4_10 } from './scene-list-2.js?v=202612011507';
import { SCENES as SPECIALS } from './scene-specials.js?v=202612011507';
import { SCENES as EXTRAS } from './scene-classics.js?v=202612011507';
import { SCENES as ZEN } from './scene-zen.js?v=202612011507';
import { LINES } from './zen-lines.js?v=202612011507';

const $ = (s) => document.querySelector(s);
const SCENES = [...WEEKS_1_3, ...WEEKS_4_10, ...SPECIALS, ...EXTRAS, ...ZEN];
const WORDS = new Map(LINES.map(([id, words]) => [id, words]));
const channel = new BroadcastChannel('es-scenes');
const send = (cmd, extra = {}) => channel.postMessage({ cmd, ...extra });

const label = (s) => (s.group ? `${s.group} · ${s.n}${s.label ? ` (${s.label})` : ''}` : `Day ${s.day} · ${s.slot}`);

// ---------- Each scene's steps, worked out by running it against a silent stand-in stage ----------

const scripts = new Map();
const deep = () => new Proxy(function () {}, {
  get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : deep()),
  apply: () => deep(),
});
const box = () => { const d = document.createElement('div'); d.innerHTML = '<span></span>'.repeat(16); return d; };

async function scriptOf(sc) {
  if (scripts.has(sc.id)) return scripts.get(sc.id);
  const steps = [];
  const el = box();
  const S = new Proxy({}, {
    get: (t, k) => {
      if (k === 'then') return undefined;
      if (k === 'beatsEl') return el;
      if (k === 'ask') return async ({ choices, answer, reveal = '', think = 3 }) => { steps.push({ kind: 'ask', choices, answer, reveal, secs: think, text: String(answer) }); };
      if (k === 'cap' || k === 'tag') return (x) => { if (x) steps.push({ kind: k, text: String(x) }); return deep(); };
      if (k === 'clip') return async (x, secs = 3.5) => { steps.push({ kind: 'clip', text: String(x), secs }); };
      if (k === 'you') return async (x, secs = 3) => { steps.push({ kind: 'you', text: String(x), secs }); };
      if (k === 'zen') return async (id) => { steps.push({ kind: 'zen', text: WORDS.get(id) || id }); };
      if (k === 'beats' || k === 'kbBox') return () => Promise.resolve(box());
      return () => Promise.resolve(deep());
    },
  });
  try {
    await Promise.race([sc.run(S), new Promise((r) => setTimeout(r, 400))]);
  } catch { /* a stand-in can't do everything; the steps so far are enough */ }
  // The hook already sits at the top of the scene, so a caption that repeats it is not a step.
  const list = steps.filter((x) => !(x.kind === 'cap' && x.text.trim() === sc.hook.trim()));
  scripts.set(sc.id, list);
  return list;
}

const stepHtml = (x) => {
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  if (x.kind === 'you') return `<b>You:</b> ${esc(x.text)}`;
  if (x.kind === 'zen') return `<b>Master:</b> ${esc(x.text)}`;
  if (x.kind === 'ask') return `<b>Question</b> (${esc(x.choices.join(' / '))}) · ✓ ${esc(x.answer)}`;
  if (x.kind === 'clip') return `<b>Your clip:</b> ${esc(x.text)}`;
  return `On screen: ${esc(x.text)}`;
};

// ---------- State ----------

let state = null; // the scenes page's last state
let scene = null; // the scene shown here
let steps = [];
let at = -1; // the step playing now
let countTimer = null;

async function showScene(sc) {
  scene = sc;
  steps = await scriptOf(sc);
  at = -1;
  $('#where').textContent = `Scene ${SCENES.indexOf(sc) + 1} of ${SCENES.length} · ${label(sc)}`;
  $('#hook').textContent = sc.hook;
  $('#film').textContent = sc.film ? `Film: ${sc.film}` : sc.note || '';
  $('#jump').value = sc.id;
  drawScript();
  drawNext();
}

function drawScript() {
  $('#script').replaceChildren(...steps.map((x, i) => {
    const li = document.createElement('li');
    li.className = `${x.kind}${i < at ? ' done' : i === at ? ' now' : ''}`;
    li.innerHTML = stepHtml(x);
    return li;
  }));
  $('#script').querySelector('.now')?.scrollIntoView({ block: 'nearest' });
}

/** Your next moment in this scene: a line to say, or a question to answer. */
function drawNext() {
  const mine = steps.slice(at + 1).find((x) => x.kind === 'you' || x.kind === 'ask' || x.kind === 'clip');
  const i = SCENES.indexOf(scene);
  if (mine) $('#next').innerHTML = stepHtml(mine);
  else if (SCENES[i + 1]) $('#next').textContent = `Nothing more in this scene. Then: ${SCENES[i + 1].hook}`;
  else $('#next').textContent = 'Nothing more. This is the last scene.';
}

function now(kind, labelText, text, sub = '', secs = 0) {
  $('#now').className = `pr-now ${kind}`;
  $('#now-label').textContent = labelText;
  $('#now-text').textContent = text;
  $('#now-sub').textContent = sub;
  clearInterval(countTimer);
  const c = $('#count');
  c.hidden = !secs;
  if (secs) {
    let left = secs;
    c.textContent = left;
    countTimer = setInterval(() => { left--; if (left <= 0) { clearInterval(countTimer); c.hidden = true; } else c.textContent = left; }, 1000);
  }
}

function idle() {
  if (!state) return;
  if (state.paused) now('paused', 'Paused', 'Ready when you are.', 'Play starts this scene again from the top: cut here in CapCut.');
  else if (!state.running) now('', 'Ready', 'Press Play (or Space) when you are recording.', scene ? `Up now: ${scene.hook}` : '');
}

function drawButtons() {
  const playing = !!state?.running;
  $('#play').textContent = playing ? '❚❚ Pause' : state?.paused ? '▶ Play again' : '▶ Play';
  $('#play').classList.toggle('is-pause', playing);
  $('#prev').disabled = $('#next-btn').disabled = playing;
  $('#auto').checked = !!state?.autoPlay;
  $('#hold').checked = !!state?.holdEach;
  $('#hold').disabled = !state?.autoPlay;
}

// ---------- Messages from the scenes page ----------

channel.addEventListener('message', async ({ data }) => {
  if (data.type === 'state') {
    $('#alert').hidden = true;
    clearTimeout(noPage);
    state = data;
    const sc = SCENES.find((s) => s.id === data.id);
    if (sc && sc !== scene) await showScene(sc);
    drawButtons();
    if (!data.running) { clearInterval(countTimer); $('#count').hidden = true; idle(); }
  } else if (data.type === 'needs-click') {
    $('#alert').textContent = 'Click Go once on the scenes page, so the browser lets it play sound. After that, use the buttons here.';
    $('#alert').hidden = false;
  } else if (data.type === 'countin') {
    const sc = SCENES.find((x) => x.id === data.id);
    if (sc && sc !== scene) await showScene(sc);
    clearInterval(countTimer);
    $('#count').hidden = true;
    $('#now').className = 'pr-now you counting';
    $('#now-label').textContent = 'Get ready';
    $('#now-text').textContent = String(data.secs);
    $('#now-sub').textContent = sc?.hook || '';
  } else if (data.type === 'scene') {
    const sc = SCENES.find((s) => s.id === data.id);
    if (sc) await showScene(sc);
    now('', 'Rolling', sc?.hook || '', 'Go.');
  } else if (data.type === 'step') {
    // Find this step in the script (from where we are), so the list and "next for you" follow along.
    const i = steps.findIndex((x, k) => k > at && x.kind === data.kind && (data.kind === 'ask' ? x.answer === data.answer : x.text === data.text));
    if (i >= 0) at = i;
    drawScript();
    drawNext();
    if (data.kind === 'you') now('you', 'Your turn: say it', data.text, '', data.secs);
    else if (data.kind === 'ask') {
      // In the "you lose" duets your (wrong) line comes straight after the question: show it here too.
      const then = steps[at + 1]?.kind === 'you' ? `Then you say: ${steps[at + 1].text}` : data.reveal;
      now('ask', `Question · ${data.choices.join(' / ')}`, `✓ ${data.answer}`, then, data.secs);
    }
    else if (data.kind === 'zen') now('zen', 'The Master says', data.text, 'Listen, then react.');
    else if (data.kind === 'clip') now('you', 'Your clip goes here', data.text, 'Added later in CapCut.', Math.round(data.secs));
    else now('', 'On screen', data.text);
  } else if (data.type === 'end') {
    at = steps.length;
    drawScript();
    const i = SCENES.indexOf(scene);
    now('', 'Scene done', 'End card on screen.', SCENES[i + 1] ? `Next: ${SCENES[i + 1].hook}` : '');
    $('#next').textContent = SCENES[i + 1] ? `Next scene: ${SCENES[i + 1].hook}` : 'That was the last scene.';
  }
});

// ---------- Controls ----------

const toggle = () => send(state?.running ? 'pause' : 'play');
$('#play').addEventListener('click', toggle);
$('#restart').addEventListener('click', () => send('restart'));
$('#prev').addEventListener('click', () => send('prev'));
$('#next-btn').addEventListener('click', () => send('next'));
$('#auto').addEventListener('change', (e) => send('auto', { on: e.target.checked }));
$('#hold').addEventListener('change', (e) => send('hold', { on: e.target.checked }));
$('#jump').addEventListener('change', (e) => send('goto', { id: e.target.value }));
document.addEventListener('keydown', (e) => {
  if (e.target.closest('select, input')) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'ArrowLeft' && !state?.running) send('prev');
  else if (e.key === 'ArrowRight' && !state?.running) send('next');
  else if (e.key === 'r' || e.key === 'R') send('restart');
});

const groups = [...new Set(SCENES.map((s) => s.group || `Week ${s.week}`))];
$('#jump').replaceChildren(...groups.map((g) => {
  const og = document.createElement('optgroup');
  og.label = g;
  og.append(...SCENES.filter((s) => (s.group || `Week ${s.week}`) === g).map((s) => new Option(`${label(s)} · ${s.hook}`, s.id)));
  return og;
}));

send('hello');
const noPage = setTimeout(() => {
  $('#alert').textContent = 'The scenes page isn’t open. Open record2.html in this browser (or use its “Open prompter” button), then this page connects by itself.';
  $('#alert').hidden = false;
  $('#where').textContent = 'Not connected';
}, 1500);
// The scenes page may open after this one: ask again until it answers.
const retry = setInterval(() => { if (state) clearInterval(retry); else send('hello'); }, 2000);
