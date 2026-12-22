// Project data model. Times: chord slots are half-bars (2 beats); melody steps are 8th notes.
//
// project = {
//   v: 1, key: 'G', mode: 'major', bpm: 96, bars: 4,
//   chords: [ {deg, seventh, bass?, rel?} | null, ... ]   // length bars*2; null = keep the previous chord
//     rel = {shift, mode}: the chord is degree `deg` of another key, `shift` semitones above the tonic (modulation, V/V…)
//     mod: true = kept from before a key change (rekey), so it is named in its own key ("C: V")
//   melody: [ {start, len, deg, oct, acc?, was?}, ... ]  // start/len in 8th-note steps, deg 1..7, oct -1..1; acc 1 sharp, -1 flat
//     was = {deg, acc?, key, mode}: kept from before a key change, it keeps the name it had in that key
//   mode: 'major', 'minor', 'harmonic-minor', 'dorian', 'major-pentatonic'… (see SCALES in theory.js)
//   octaves: {grid, chords, bass}            // optional (Sandbox): octaves up or down from the usual place. grid = the part of the
//     range shown to draw in. With it, melody notes may use oct -3..3
//   form: [ {start, len, label}, ... ]       // optional (Sandbox): lettered phrases in bars, e.g. {start: 0, len: 4, label: 'A'}
// }

import { KEY_OPTIONS, MODES, bassOptions, bassPc, borrowsLeadingNote, chordInfo, chordKey, chordVoicing, midiForDegree, noteName, pcOf, relFor } from './theory.js?v=202612221003';

export const STEPS_PER_BAR = 8;
export const SLOTS_PER_BAR = 2;
export const BAR_OPTIONS = [4, 8, 12, 16, 24, 32];

/** Melody rows from top to bottom: 3 above the octave down to 5 below the tonic. */
export const MELODY_ROWS = [
  { deg: 3, oct: 1 }, { deg: 2, oct: 1 }, { deg: 1, oct: 1 },
  { deg: 7, oct: 0 }, { deg: 6, oct: 0 }, { deg: 5, oct: 0 }, { deg: 4, oct: 0 },
  { deg: 3, oct: 0 }, { deg: 2, oct: 0 }, { deg: 1, oct: 0 },
  { deg: 7, oct: -1 }, { deg: 6, oct: -1 }, { deg: 5, oct: -1 },
];

// In minor keys the melody also gets the raised 7th (leading note, as in V and vii°) and the raised 6th (melodic minor).
const MINOR_ROWS = MELODY_ROWS.flatMap((r) => (r.deg === 7 || r.deg === 6 ? [{ ...r, acc: 1 }, r] : [r]));

/** The melody grid's rows, top to bottom, for a mode. */
export function melodyRows(mode = 'major') {
  return borrowsLeadingNote(mode) ? MINOR_ROWS : MELODY_ROWS;
}

/** How far each octave setting goes: [lowest, highest]. */
export const OCTAVE_RANGE = { grid: [-2, 2], melody: [-3, 3], chords: [-1, 2], bass: [-1, 2] };

/** A chord's notes and bass where they sound: the usual voicing, moved by the piece's octave settings. */
export function voiceChord(info, octaves) {
  const v = chordVoicing(info);
  return { chord: v.chord.map((m) => m + 12 * (octaves?.chords || 0)), bass: v.bass + 12 * (octaves?.bass || 0) };
}

/** Move the whole melody up (1) or down (-1) an octave, and the grid with it. Null when a note would go out of range. */
export function moveMelody(p, by) {
  const [lo, hi] = OCTAVE_RANGE.melody;
  if (!p.melody.length || p.melody.some((n) => n.oct + by < lo || n.oct + by > hi)) return null;
  const o = p.octaves || {};
  return normalizeProject({ ...p, melody: p.melody.map((n) => ({ ...n, oct: n.oct + by })), octaves: { ...o, grid: (o.grid || 0) + by } });
}

export const sameRow = (r, n) => r.deg === n.deg && r.oct === n.oct && (r.acc || 0) === (n.acc || 0);

/** The row a note sits on: its own (♯7 in minor), or its degree's row with a ♯ or ♭ on the note. */
export function rowIndexOf(deg, oct, acc = 0, mode = 'major') {
  const rows = melodyRows(mode);
  const exact = rows.findIndex((r) => sameRow(r, { deg, oct, acc }));
  return exact >= 0 ? exact : rows.findIndex((r) => sameRow(r, { deg, oct, acc: 0 }));
}

/**
 * Change the scale. Notes keep their degree, so they move into the new scale; a sharp or flat note whose pitch
 * the new scale already has becomes a plain note (C major's ♭7 is C Mixolydian's 7).
 */
export function changeMode(p, mode, key) {
  const from = MODES[p.mode];
  const to = MODES[mode];
  const melody = p.melody.map((n) => {
    if (!n.acc) return n;
    const { acc, ...rest } = n;
    return from[n.deg - 1] + acc === to[n.deg - 1] ? rest : n;
  });
  return normalizeProject({ ...p, mode, key, melody });
}

/**
 * Sandbox: change the key from here on. What's already written keeps sounding the same: each chord stays in
 * the key it was written in (it becomes a chord "from another key", labelled e.g. "C: IV"), bass notes keep
 * their pitch, and melody notes keep their pitch, written with a ♯ or ♭ where the new key needs one.
 * New chords and notes then belong to the new key. Major and minor only (returns null otherwise).
 */
export function rekey(p, key, mode = p.mode) {
  const both = ['major', 'minor'];
  if (!both.includes(p.mode) || !both.includes(mode)) return null;
  const chords = p.chords.map((c) => {
    if (!c) return c;
    const own = chordKey(p.key, p.mode, c);
    const { rel, bass, ...plain } = c;
    const out = { ...plain };
    const r = relFor(key, mode, own.key, own.mode);
    // mod: written in that key before the key change, so it's labelled "C: V" rather than as a secondary dominant.
    if (r) { out.rel = r; out.mod = true; }
    if (bass) {
      const pc = bassPc(p.key, p.mode, bass);
      const b = bassOptions(key, mode).find((o) => o.pc === pc);
      if (b) out.bass = { deg: b.deg, acc: b.acc || 0 };
    }
    return out;
  });
  const flatKey = /b/.test(key) || (mode === 'major' && key === 'F') || (mode === 'minor' && ['D', 'G', 'C', 'F'].includes(key));
  const accs = [0, flatKey ? -1 : 1, flatKey ? 1 : -1];
  const [low, high] = p.octaves ? OCTAVE_RANGE.melody : [-1, 1];
  const onGrid = (deg, oct) => !!p.octaves || MELODY_ROWS.some((r) => r.deg === deg && r.oct === oct);
  // The new key's way of writing this pitch: a plain note if it can, keeping the note's letter (B♭ stays B♭, not A♯).
  const spell = (midi, letter) => {
    const found = [];
    for (const acc of accs) {
      for (let deg = 1; deg <= 7; deg++) {
        for (let oct = low; oct <= high; oct++) {
          if (midiForDegree(key, mode, deg, oct, acc) === midi && onGrid(deg, oct)) found.push({ deg, oct, ...(acc ? { acc } : {}) });
        }
      }
    }
    return found.find((f) => !f.acc) || found.find((f) => noteName(key, mode, f.deg, f.acc || 0)[0] === letter) || found[0] || null;
  };
  const melody = p.melody.map((n) => {
    const midi = midiForDegree(p.key, p.mode, n.deg, n.oct, n.acc || 0);
    const letter = noteName(p.key, p.mode, n.deg, n.acc || 0)[0];
    // Out of the grid's range in the new key: the same note an octave up or down.
    const at = spell(midi, letter) || spell(midi + 12, letter) || spell(midi - 12, letter);
    if (!at) return null;
    // was: the note's degree in the key it was written in, so it keeps its name (2 stays 2) after the change.
    const was = n.was || { deg: n.deg, ...(n.acc ? { acc: n.acc } : {}), key: p.key, mode: p.mode };
    const home = was.key === key && was.mode === mode;
    return { start: n.start, len: n.len, ...at, ...(home ? {} : { was }) };
  }).filter(Boolean);
  return normalizeProject({ ...p, key, mode, chords, melody });
}

/** A key for a new scale: the same tonic when that scale offers it (C# for Db if needed). */
export function keyForMode(key, mode) {
  const opts = KEY_OPTIONS[mode];
  return opts.includes(key) ? key : opts.find((k) => pcOf(k) === pcOf(key)) || opts[0];
}

export function newProject({ key = 'C', mode = 'major', bpm = 90, bars = 4, progression = null, melody = [] } = {}) {
  const p = { v: 1, key, mode, bpm, bars, chords: Array(bars * SLOTS_PER_BAR).fill(null), melody: [] };
  if (progression) {
    // One entry per bar: a degree, {deg, seventh}, or an array of two for two chords in the bar.
    const toChord = (c) => (typeof c === 'number' ? { deg: c, seventh: false } : { deg: c.deg, seventh: !!c.seventh, ...(c.bass ? { bass: c.bass } : {}) });
    progression.forEach((c, bar) => {
      if (c == null || bar >= bars) return;
      const parts = Array.isArray(c) ? c : [c];
      parts.slice(0, SLOTS_PER_BAR).forEach((part, i) => {
        if (part != null) p.chords[bar * SLOTS_PER_BAR + i] = toChord(part);
      });
    });
  }
  p.melody = melody.map((n) => ({ start: n.start, len: n.len, deg: n.deg, oct: n.oct ?? 0, ...(n.acc ? { acc: n.acc } : {}) }));
  return normalizeProject(p);
}

export function cloneProject(p) {
  return JSON.parse(JSON.stringify(p));
}

const clampInt = (v, lo, hi, dflt) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

// A melody note kept from before a key change (rekey): its degree in the key it was written in.
const validWas = (w) => w && typeof w === 'object' && ['major', 'minor'].includes(w.mode) && KEY_OPTIONS[w.mode].includes(w.key)
  && Number.isInteger(w.deg) && w.deg >= 1 && w.deg <= 7 && [undefined, 0, 1, -1].includes(w.acc);

/** Validate and repair a project (projects can arrive from links and files, so never trust them). */
export function normalizeProject(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const mode = Object.hasOwn(MODES, r.mode) ? r.mode : 'major';
  const key = KEY_OPTIONS[mode].includes(r.key) ? r.key : KEY_OPTIONS[mode][0];
  const bars = clampInt(r.bars, 1, 32, 4);
  const bpm = clampInt(r.bpm, 40, 220, 90);
  const slots = bars * SLOTS_PER_BAR;
  const chords = Array.from({ length: slots }, (_, i) => {
    const c = Array.isArray(r.chords) ? r.chords[i] : null;
    if (!c || typeof c !== 'object') return null;
    const deg = clampInt(c.deg, 1, 7, null);
    if (!deg) return null;
    const out = { deg, seventh: !!c.seventh };
    // A chord from another key (see chordKey in theory.js).
    if (c.rel && ['major', 'minor'].includes(c.rel.mode)) {
      const shift = clampInt(c.rel.shift, 0, 11, 0);
      if (shift || c.rel.mode !== mode) {
        out.rel = { shift, mode: c.rel.mode };
        if (c.mod) out.mod = true; // kept from before a key change (rekey)
      }
    }
    const bd = clampInt(c.bass?.deg, 1, 7, null);
    if (bd) out.bass = { deg: bd, acc: clampInt(c.bass.acc, -1, 1, 0) };
    return out;
  });
  // Octave settings (Sandbox) open up the melody's range; without them it is the grid's own octave and a half.
  const octaves = r.octaves && typeof r.octaves === 'object'
    ? Object.fromEntries(['grid', 'chords', 'bass'].map((k) => [k, clampInt(r.octaves[k], ...OCTAVE_RANGE[k], 0)])) : null;
  const [lowOct, highOct] = octaves ? OCTAVE_RANGE.melody : [-1, 1];
  const steps = bars * STEPS_PER_BAR;
  const melody = (Array.isArray(r.melody) ? r.melody : [])
    .map((n) => ({
      start: clampInt(n?.start, 0, steps - 1, -1),
      len: clampInt(n?.len, 1, steps, 1),
      deg: clampInt(n?.deg, 1, 7, 0),
      oct: clampInt(n?.oct, lowOct, highOct, 0),
      ...(n?.acc === 1 || n?.acc === -1 ? { acc: n.acc } : {}),
      ...(validWas(n?.was) ? { was: { deg: n.was.deg, ...(n.was.acc ? { acc: n.was.acc } : {}), key: n.was.key, mode: n.was.mode } } : {}),
    }))
    .filter((n) => n.start >= 0 && n.deg > 0 && (octaves || rowIndexOf(n.deg, n.oct, n.acc, mode) >= 0))
    .map((n) => ({ ...n, len: Math.min(n.len, steps - n.start) }))
    .sort((a, b) => a.start - b.start);
  const out = { v: 1, key, mode, bpm, bars, chords, melody: removeOverlaps(melody), ...(octaves ? { octaves } : {}) };
  const form = [];
  for (const f of (Array.isArray(r.form) ? r.form : [])
    .map((x) => ({ start: clampInt(x?.start, 0, bars - 1, -1), len: clampInt(x?.len, 1, bars, 0), label: x?.label }))
    .filter((x) => x.start >= 0 && x.len > 0 && typeof x.label === 'string' && FORM_LETTER.test(x.label))
    .sort((a, b) => a.start - b.start)) {
    const prev = form[form.length - 1];
    if (prev && prev.start + prev.len > f.start) continue; // overlapping phrases: keep the first
    form.push({ start: f.start, len: Math.min(f.len, bars - f.start), label: f.label });
  }
  if (form.length) out.form = form;
  return out;
}

/** A form letter: A to H, optionally with one or two primes (A′, A″). */
export const FORM_LETTER = /^[A-H][′″]?$/;
const baseOf = (label) => String(label || '').replace(/[′″']/g, '');

/** The lettered phrases, in order: [{label, start, len}] (start and len in bars). */
export function formSections(p) {
  return p.form || [];
}

/** Letter bars from..to (or clear them, label = null): phrases that overlap are cut back or split. */
export function letterBars(form, from, to, label) {
  const out = [];
  for (const f of form || []) {
    const end = f.start + f.len - 1;
    if (end < from || f.start > to) { out.push({ ...f }); continue; }
    if (f.start < from) out.push({ ...f, len: from - f.start });
    if (end > to) out.push({ ...f, start: to + 1, len: end - to });
  }
  if (label) out.push({ start: from, len: to - from + 1, label });
  return out.sort((a, b) => a.start - b.start);
}

/**
 * For each section that repeats a letter (a second A, or A′ after A), the melody of the first section
 * with that letter, moved to where it would go: shown faded as a guide, never added to the piece.
 */
export function ghostNotes(p) {
  const secs = formSections(p);
  const out = [];
  secs.forEach((sec, i) => {
    const src = secs.slice(0, i).find((s) => baseOf(s.label) === baseOf(sec.label));
    if (!src) return;
    const bars = Math.min(src.len, sec.len);
    const from = src.start * STEPS_PER_BAR;
    const to = (src.start + bars) * STEPS_PER_BAR;
    const shift = (sec.start - src.start) * STEPS_PER_BAR;
    for (const n of p.melody) {
      if (n.start < from || n.start >= to) continue;
      out.push({ start: n.start + shift, len: Math.min(n.len, to - n.start), deg: n.deg, oct: n.oct, acc: n.acc || 0, from: src.label });
    }
  });
  return out;
}

/** Keep the melody monophonic: a later note cuts the previous one short. */
export function removeOverlaps(notes) {
  const sorted = [...notes].sort((a, b) => a.start - b.start);
  const out = [];
  for (const n of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.start === n.start) out.pop();
    else if (prev && prev.start + prev.len > n.start) prev.len = n.start - prev.start;
    out.push({ ...n });
  }
  return out;
}

export function setBars(p, bars) {
  const q = cloneProject(p);
  q.bars = bars;
  const slots = bars * SLOTS_PER_BAR;
  q.chords = Array.from({ length: slots }, (_, i) => p.chords[i] ?? null);
  return normalizeProject(q);
}

/** Chord events in beats: [{start, len, chord, slot}] */
export function chordEvents(p) {
  const out = [];
  p.chords.forEach((c, i) => {
    if (!c) return;
    const prev = out[out.length - 1];
    if (prev) prev.len = i * 2 - prev.start;
    out.push({ start: i * 2, len: 0, chord: c, slot: i });
  });
  const last = out[out.length - 1];
  if (last) last.len = p.bars * 4 - last.start;
  return out;
}

export function chordAtBeat(p, beat) {
  let found = null;
  for (const ev of chordEvents(p)) if (ev.start <= beat) found = ev;
  return found && beat < found.start + found.len ? found : null;
}

/** Everything that sounds, as MIDI pitches in beats: shared by playback and MIDI export. */
export function buildEvents(p) {
  const events = [];
  for (const ev of chordEvents(p)) {
    const info = chordInfo(p.key, p.mode, ev.chord);
    const v = voiceChord(info, p.octaves);
    events.push({ track: 'chords', pitches: v.chord, start: ev.start, dur: ev.len, vel: 0.55 });
    events.push({ track: 'bass', pitches: [v.bass], start: ev.start, dur: ev.len, vel: 0.7 });
  }
  for (const n of p.melody) {
    events.push({
      track: 'melody',
      pitches: [midiForDegree(p.key, p.mode, n.deg, n.oct, n.acc)],
      start: n.start / 2,
      dur: n.len / 2,
      vel: 0.8,
    });
  }
  return events.sort((a, b) => a.start - b.start);
}

/** A few bars cut out of a project (used to play one phrase). The chord sounding at the cut carries over. */
export function sliceProject(p, fromBar, nBars) {
  const s = fromBar * SLOTS_PER_BAR;
  const chords = p.chords.slice(s, s + nBars * SLOTS_PER_BAR);
  if (!chords[0]) {
    const ev = chordAtBeat(p, fromBar * 4);
    if (ev) chords[0] = ev.chord;
  }
  const from = fromBar * STEPS_PER_BAR;
  const to = (fromBar + nBars) * STEPS_PER_BAR;
  return normalizeProject({
    ...p,
    bars: nBars,
    chords,
    form: letterBars(letterBars(p.form, 0, fromBar - 1, null), fromBar + nBars, 9999, null).map((f) => ({ ...f, start: f.start - fromBar })),
    melody: p.melody.filter((n) => n.start >= from && n.start < to).map((n) => ({ ...n, start: n.start - from })),
  });
}
