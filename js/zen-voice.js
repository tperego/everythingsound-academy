// The Zen Master's figure and voice, shared by the Zen page and the lessons.
// Recorded lines are audio/zen/<id>.mp3 (made by tools/zen-voices.py); manifest.json lists those that exist.
// A line without a recording is spoken by the browser's own voice.

import { LINES } from './zen-lines.js?v=202612220950';
import { store } from './util.js?v=202612220950';

export const WORDS = new Map(LINES);

export { MASTER_SVG } from './rings.js?v=202612220950';

/** Whether the Master speaks aloud (one setting for the whole site). */
export const voiceOn = () => store.get('es.zen.voice', true);
export function setVoiceOn(on) {
  store.set('es.zen.voice', !!on);
  if (!on) hush();
}

const VOICE_RATE = 1; // below 1 plays the recordings slower and lower, e.g. 0.9
let recorded = new Set();
const loaded = new Map(); // id -> object URL of a recording already downloaded, so it plays at once
const downloading = new Map(); // id -> promise of its download
const buffers = new Map(); // id -> decoded sound, played through the page's sound engine (starts instantly)
// The same sound engine as the exercises (Tone.js), so the voice doesn't wait for a second audio player to wake up.
const engine = () => window.Tone?.getContext?.().rawContext || null;

/** Resolves once the list of recorded lines is known. */
export const voiceReady = fetch('audio/zen/manifest.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : []))
  .then((list) => { recorded = new Set(list); })
  .catch(() => {});

/** Download these lines in the background, in this order (only those with a recording). */
export async function preload(ids) {
  await voiceReady;
  for (const id of ids) {
    if (!recorded.has(id) || downloading.has(id)) continue;
    const job = fetch(`audio/zen/${id}.mp3`).then((r) => (r.ok ? r.blob() : null))
      .then(async (b) => {
        if (!b) return;
        loaded.set(id, URL.createObjectURL(b));
        const c = engine();
        if (c) buffers.set(id, await c.decodeAudioData(await b.arrayBuffer()).catch(() => null));
      })
      .catch(() => { /* it will stream from the site when needed */ });
    downloading.set(id, job);
    await job;
  }
}

/** Wait (up to `ms`) for a line's recording to finish downloading, so it starts at once. */
export async function ready(id, ms = 1500) {
  await voiceReady;
  if (!recorded.has(id) || loaded.has(id)) return;
  const until = Date.now() + ms;
  while (!downloading.has(id) && Date.now() < until) await new Promise((r) => setTimeout(r, 50));
  await Promise.race([downloading.get(id), new Promise((r) => setTimeout(r, Math.max(0, until - Date.now())))]);
}

function lowVoice() {
  const vs = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en/i.test(v.lang));
  return vs.find((v) => /daniel|fred|alex|male|google uk english male|arthur|aaron|ralph/i.test(v.name)) || vs[0] || null;
}

function speakSynth(text, stop, rate = 1) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { setTimeout(stop, 400 + text.length * 45); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.pitch = 0.1;
  u.rate = 0.72 * rate;
  const v = lowVoice();
  if (v) u.voice = v;
  u.onend = stop;
  u.onerror = stop;
  speechSynthesis.speak(u);
  setTimeout(stop, 600 + text.length * 90); // in case the browser never says it ended
}

let playing = null;
export function hush() {
  if (playing) { try { playing.pause(); } catch { /* already stopped */ } playing = null; }
  window.speechSynthesis?.cancel();
}

/** Say line `id` aloud (recording, or the browser's voice); `stop` is called when he has finished.
 *  rate: 1 is as recorded; 1.2 is 20% faster at the same pitch. */
export function speak(id, stop = () => {}, { rate = 1 } = {}) {
  const text = WORDS.get(id) || id;
  hush();
  const c = engine();
  // Faster than recorded: the audio player keeps his pitch (the sound engine would raise it).
  const buf = rate === 1 ? buffers.get(id) : null;
  const viaElement = () => {
    if (!recorded.has(id)) { speakSynth(text, stop, rate); return; }
    const a = new Audio(loaded.get(id) || `audio/zen/${id}.mp3`);
    a.preservesPitch = rate !== 1; // at his own speed, a slower VOICE_RATE also sounds lower
    a.playbackRate = rate !== 1 ? rate : VOICE_RATE;
    a.onended = stop;
    a.onerror = () => speakSynth(text, stop, rate);
    playing = a;
    // A browser may refuse to play before the first tap; then the words stay on screen.
    a.play().catch(() => stop());
  };
  if (buf && c) {
    const go = () => {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = VOICE_RATE; // below 1: slower and lower
      src.connect(c.destination);
      src.onended = stop;
      src.start();
      playing = { pause: () => src.stop() };
    };
    if (c.state === 'running') { go(); return; }
    // Not switched on yet: a click is allowed to switch it on. Without one the browser keeps it off
    // (and may never answer), so wait at most 300 ms.
    Promise.race([c.resume(), new Promise((r) => setTimeout(r, 300))]).then(() => (c.state === 'running' ? go() : viaElement())).catch(viaElement);
    return;
  }
  viaElement();
}
