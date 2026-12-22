// The circle of fifths, as a wheel to press: major keys outside, each one's relative minor just inside it.
// Used by the chord wheel's "Keys" face (js/composer.js) in the lessons and the Sandbox.

import { KEY_OPTIONS, SCALES, accidentalOffset, keyShort, keyText, pcOf, signatureNames } from './theory.js?v=202612220950';
import { h } from './util.js?v=202612220950';

/** Clockwise from the top: one more sharp at each step (or one flat fewer). [major, relative minor] */
export const CIRCLE = [['C', 'A'], ['G', 'E'], ['D', 'B'], ['A', 'F#'], ['E', 'C#'], ['B', 'G#'], ['F#', 'Eb'], ['Db', 'Bb'], ['Ab', 'F'], ['Eb', 'C'], ['Bb', 'G'], ['F', 'D']];

/** Sharps (+) or flats (-) in the key signature. */
export const signatureCount = (key, mode) => signatureNames(key, mode).reduce((a, n) => a + accidentalOffset(n), 0);

/** Where a key sits: its spoke, and its ring (0 major, 1 minor, null for the modes, which share a spoke's notes). */
export function placeOf(key, mode) {
  const spoke = ((signatureCount(key, mode) % 12) + 12) % 12;
  return { spoke, ring: SCALES[mode]?.minor ? 1 : (SCALES[mode]?.sig || mode) === 'major' ? 0 : null };
}

/** The key you get by pressing a place on the wheel. The scale stays (e.g. harmonic minor) where that key has one. */
export function keyAt(spoke, ring, mode = 'major') {
  const plain = ring ? 'minor' : 'major';
  const name = CIRCLE[spoke][ring];
  const now = SCALES[mode] || {};
  const same = ring ? !!now.minor : (now.sig || mode) === 'major';
  const own = same ? KEY_OPTIONS[mode].find((k) => pcOf(k) === pcOf(name)) : null;
  return own ? { key: own, mode } : { key: name, mode: plain };
}

/** The same tonic in the other mode: C major and C minor. */
export function parallelOf(key, mode) {
  const to = SCALES[mode]?.minor ? 'major' : 'minor';
  return { key: KEY_OPTIONS[to].find((k) => pcOf(k) === pcOf(key)), mode: to };
}

const ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
export function signatureText(key, mode) {
  const n = signatureCount(key, mode);
  if (!n) return 'No sharps or flats.';
  const list = signatureNames(key, mode).filter((x) => x.length > 1)
    .sort((a, b) => (ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])) * Math.sign(n));
  return `${list.length} ${n > 0 ? 'sharp' : 'flat'}${list.length > 1 ? 's' : ''}: ${list.join(' ')}.`;
}

/** What to say about the relative key. F# major and Eb minor meet at the bottom under two spellings. */
export function relativeText(key, mode) {
  const { spoke, ring } = placeOf(key, mode);
  if (ring === null) return `Same notes as ${CIRCLE[spoke][0]} major.`;
  if (spoke === 6) return ring ? 'Relative major: Gb, the same piano keys as F#.' : 'Relative minor: D#, the same piano keys as Eb minor.';
  return ring ? `Relative major: ${CIRCLE[spoke][0]}. Same notes, another home.` : `Relative minor: ${CIRCLE[spoke][1]}. Same notes, another home.`;
}

/** now: the piece's key. look: a key being looked at (where the exercise fixes the key). onPick(key, mode). */
export function keyWheel({ key, mode, look = null, onPick }) {
  const at = placeOf(key, mode);
  const seen = look ? placeOf(look.key, look.mode) : null;
  const centre = look || { key, mode };
  const turn = (seen || at).spoke * 30;
  const buttons = CIRCLE.flatMap((pair, spoke) => pair.map((name, ring) => {
    const to = keyAt(spoke, ring, mode);
    const isNow = at.spoke === spoke && at.ring === ring;
    const isRelative = at.spoke === spoke && at.ring !== null && at.ring !== ring;
    const a = (spoke * Math.PI) / 6;
    const r = ring ? 26.5 : 42;
    return h('button', {
      type: 'button',
      class: `key-btn ${ring ? 'inner' : 'outer'}${isNow ? ' now' : ''}${isRelative ? ' relative' : ''}${seen && seen.spoke === spoke && seen.ring === ring && !isNow ? ' look' : ''}`,
      style: { left: `${(50 + r * Math.sin(a)).toFixed(1)}%`, top: `${(50 - r * Math.cos(a)).toFixed(1)}%` },
      'aria-pressed': String(isNow),
      'aria-label': `${keyText(to.key, to.mode)}${isRelative ? ', the relative key' : ''}`,
      onclick: () => onPick(to.key, to.mode),
    }, keyShort(name, ring ? 'minor' : 'major'));
  }));
  const el = h('div', { class: 'wheel key-wheel', role: 'group', 'aria-label': 'Keys, in the circle of fifths' },
    h('em', {}, keyText(centre.key, centre.mode)), ...buttons);
  el.style.setProperty('--turn', `${turn - 45}deg`); // the shaded slice: this key, its relative and the four next to them
  return el;
}
