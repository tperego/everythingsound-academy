// The three sounds students choose from (Strings, Piano roll, Spiral), made here with Web Audio, no files.
// The choice is kept on this device and used by every lesson, game and the Sandbox (js/audio.js).
// mountSoundButton() puts the "Sound" button in the page's top bar.

import { h, store } from './util.js?v=202612221003';

// gain evens them out, so changing sound doesn't change the loudness.
export const SOUNDS = [
  { id: 'strings', name: 'Strings', about: 'Plucked and warm', gain: 0.85 },
  { id: 'piano-roll', name: 'Piano roll', about: 'A bright synth', gain: 0.9 },
  { id: 'spiral', name: 'Spiral', about: 'A soft bell', gain: 0.52 },
];
const KEY = 'es.sound';

export function currentSound() {
  const id = store.get(KEY, 'spiral');
  return SOUNDS.some((s) => s.id === id) ? id : 'spiral';
}

// ---------- The sounds ----------

const plucked = new Map(); // MIDI note -> a plucked string, worked out once per page

/** A plucked string (Karplus-Strong): a short burst of noise that keeps going round, a little softer each time. */
function stringBuffer(ctx, freq) {
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  if (plucked.has(midi)) return plucked.get(midi);
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * 2.6);
  const buf = ctx.createBuffer(1, n, sr);
  const y = buf.getChannelData(0);
  const period = sr / freq - 0.5;
  const p = Math.floor(period);
  const frac = period - p;
  let smooth = 0;
  for (let i = 0; i <= p + 1; i++) { smooth += 0.45 * ((Math.random() * 2 - 1) - smooth); y[i] = smooth; }
  const keep = 0.997 ** (220 / freq);
  for (let i = p + 2; i < n; i++) {
    const now = y[i - p] * (1 - frac) + y[i - p - 1] * frac;
    const before = i - p - 2 >= 0 ? y[i - p - 1] * (1 - frac) + y[i - p - 2] * frac : 0;
    y[i] = keep * 0.5 * (now + before);
  }
  let peak = 1e-6;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i]));
  for (let i = 0; i < n; i++) y[i] *= (0.8 / peak) * Math.min(1, (n - i) / 4000);
  plucked.set(midi, buf);
  return buf;
}

function playTone(ctx, to, sound, freq, t, vol, dur) {
  const g = ctx.createGain();
  g.connect(to);
  if (sound === 'strings') {
    const s = ctx.createBufferSource();
    s.buffer = stringBuffer(ctx, freq);
    g.gain.value = vol;
    s.connect(g);
    s.start(t);
    return;
  }
  const o = ctx.createOscillator();
  o.frequency.value = freq;
  if (sound === 'piano-roll') {
    const end = t + Math.max(0.12, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(freq * 9, 12000), t);
    lp.frequency.exponentialRampToValueAtTime(freq * 2, t + 0.35);
    o.type = 'sawtooth';
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.008);
    g.gain.setTargetAtTime(vol * 0.24, t + 0.02, 0.18);
    g.gain.setTargetAtTime(0, end, 0.05);
    o.connect(lp);
    lp.connect(g);
    o.start(t);
    o.stop(end + 0.35);
    return;
  }
  // Spiral: a bell, one pure tone and a quick high overtone.
  const long = Math.max(2.2, dur + 0.6);
  const o2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  o2.frequency.value = freq * 2.76;
  g2.gain.setValueAtTime(vol * 0.25, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  g2.connect(to);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * 0.8, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t + long);
  o.connect(g);
  o2.connect(g2);
  o.start(t);
  o2.start(t);
  o.stop(t + long + 0.1);
  o2.stop(t + 0.7);
}

// ---------- Where they play ----------

let desk = null; // { ctx, out }: one per page, shared by every part
function engine() {
  if (desk) return desk;
  if (window.Tone) {
    // The same audio engine as the timing (Tone.js), so notes land exactly on the beat.
    const ctx = Tone.getContext().rawContext;
    const out = ctx.createDynamicsCompressor();
    Tone.connect(out, Tone.getDestination());
    desk = { ctx, out };
  } else {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    desk = { ctx, out };
  }
  return desk;
}

/** One part (chords, bass or melody) in the chosen sound. It answers to the same calls as a Tone.js synth. */
export class Voice {
  constructor(level = 0.6) {
    const { ctx, out } = engine();
    this.ctx = ctx;
    this.out = out;
    this.level = level;
    this.open();
  }

  open() {
    this.bus = this.ctx.createGain();
    this.bus.connect(this.out);
  }

  triggerAttackRelease(freqs, dur = 0.3, time = undefined, vel = 0.7) {
    const t = Math.max(time ?? 0, this.ctx.currentTime);
    const sound = SOUNDS.find((s) => s.id === currentSound());
    for (const f of [].concat(freqs)) playTone(this.ctx, this.bus, sound.id, f, t, this.level * vel * sound.gain, dur);
  }

  /** Quickly fades whatever is sounding, including notes that haven't started yet. */
  releaseAll() {
    const old = this.bus;
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 300);
    this.open();
  }

  triggerRelease() { this.releaseAll(); }
}

// ---------- Choosing ----------

let taster = null;
async function taste() {
  const { ctx } = engine();
  if (ctx.state !== 'running') await (window.Tone ? Tone.start() : ctx.resume());
  taster = taster || new Voice(0.6);
  taster.releaseAll();
  [60, 64, 67, 72].forEach((m, i) => taster.triggerAttackRelease(440 * 2 ** ((m - 69) / 12), 0.3, ctx.currentTime + 0.03 + i * 0.16, 0.75));
}

function choose(id) {
  store.set(KEY, id);
  document.querySelectorAll('[data-sound]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sound === id)));
  taste().catch(() => {});
}

/** Three buttons: press one to hear it and keep it. */
export function soundPicker() {
  return h('div', { class: 'sound-picker', role: 'group', 'aria-label': 'Sound' }, SOUNDS.map((s) => h('button', {
    type: 'button', 'data-sound': s.id, 'aria-pressed': String(s.id === currentSound()), onclick: () => choose(s.id),
  }, h('strong', {}, s.name), h('span', {}, s.about))));
}

function openChooser() {
  const dlg = h('dialog', { class: 'dialog sound-dialog', 'aria-label': 'Choose your sound' },
    h('h2', {}, 'Choose your sound'),
    h('p', { class: 'muted' }, 'Used in every lesson, game and the Sandbox. Press one to hear it.'),
    soundPicker(),
    h('div', { class: 'row-end' }, h('button', { type: 'button', class: 'btn primary', onclick: () => dlg.close() }, 'Done')));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

export function mountSoundButton() {
  const bar = document.querySelector('.topbar');
  if (!bar || bar.querySelector('.sound-btn')) return;
  const btn = h('button', { type: 'button', class: 'btn small sound-btn', 'aria-label': 'Sound: choose how the notes sound', onclick: openChooser });
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg><span>Sound</span>';
  bar.insertBefore(btn, bar.querySelector('#account-widget'));
}
