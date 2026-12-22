// Logic tests, run in the browser: open tests.html.

import { runChecks } from './checks.js?v=202612221003';
import { LESSONS } from './lessons.js?v=202612221003';
import { analyseMidi, projectToMidi, readMidi } from './midi.js?v=202612221003';
import { buildEvents, chordEvents, newProject, normalizeProject, rekey, removeOverlaps } from './project.js?v=202612221003';
import { projectToAbc } from './staff.js?v=202612221003';
import { makeSubmission, parseSubmission } from './submission.js?v=202612221003';
import { bassForChordTone, chordInfo, keySignatureSf, midiForDegree, noteName, relFor, scaleNames } from './theory.js?v=202612221003';
import { pack, unpack } from './util.js?v=202612221003';
import { makeQuestion } from './quiz.js?v=202612221003';
import { earnedBadges, levelFor, streaks, summarise } from './game.js?v=202612221003';

const results = [];
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => results.push({ name, ok: true }))
    .catch((err) => results.push({ name, ok: false, err: String(err?.stack || err) }));
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function assertEq(a, b, msg = '') {
  if (!eq(a, b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

const ex = (id) => LESSONS[0].exercises.find((e) => e.id === id);

await test('scale spelling', () => {
  assertEq(scaleNames('G', 'major'), ['G', 'A', 'B', 'C', 'D', 'E', 'F#']);
  assertEq(scaleNames('F', 'major'), ['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
  assertEq(scaleNames('Db', 'major'), ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C']);
  assertEq(scaleNames('C#', 'minor'), ['C#', 'D#', 'E', 'F#', 'G#', 'A', 'B']);
  assertEq(keySignatureSf('D', 'major'), 2);
  assertEq(keySignatureSf('Eb', 'major'), -3);
  assertEq(keySignatureSf('A', 'minor'), 0);
});

await test('chord numerals and symbols', () => {
  const r = (k, m, deg, seventh = false) => chordInfo(k, m, { deg, seventh });
  assertEq([1, 2, 3, 4, 5, 6, 7].map((d) => r('C', 'major', d).roman), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  assertEq(r('G', 'major', 5).symbol, 'D');
  assertEq(r('G', 'major', 6).symbol, 'Em');
  assertEq(r('G', 'major', 7).symbol, 'F#dim');
  assertEq(r('A', 'minor', 5).roman, 'V');
  assertEq(r('A', 'minor', 5).symbol, 'E');
  assertEq(r('A', 'minor', 7).symbol, 'G#dim');
  assertEq(r('A', 'minor', 3).roman, 'III');
  assertEq(r('C', 'major', 5, true).roman, 'V7');
  assertEq(r('C', 'major', 1, true).roman, 'Imaj7');
  assertEq(r('C', 'major', 2, true).symbol, 'Dm7');
  assertEq(r('C', 'major', 7, true).roman, 'viiø7');
  assertEq(r('A', 'minor', 7, true).roman, 'vii°7');
});

await test('Sandbox key change keeps what is written (rekey)', async () => {
  const p = newProject({ key: 'C', mode: 'major', bars: 4, progression: [1, 4, 5, 1],
    melody: [{ start: 0, len: 2, deg: 2, oct: 0 }, { start: 2, len: 2, deg: 7, oct: 0, acc: -1 }] });
  p.chords[3] = { deg: 5, seventh: true, bass: { deg: 7 } };
  const sound = (q) => ({
    chords: q.chords.map((c) => c && [chordInfo(q.key, q.mode, c).symbol]),
    melody: q.melody.map((n) => [midiForDegree(q.key, q.mode, n.deg, n.oct, n.acc || 0), noteName(q.key, q.mode, n.deg, n.acc || 0)]),
  });
  const g = rekey(p, 'G', 'major');
  assertEq(sound(g), sound(p));
  // Kept chords keep exactly the names they had, and know their key.
  assertEq(g.chords.map((c) => c && chordInfo('G', 'major', c).roman), p.chords.map((c) => c && chordInfo('C', 'major', c).roman));
  assertEq(chordInfo('G', 'major', g.chords[3]).roman, 'V65');
  assertEq(chordInfo('G', 'major', g.chords[4]).kept, 'C');
  // Melody notes keep their degree names from C major (2 and ♭7), not G major's (5 and ♯4).
  assertEq(g.melody.map((n) => n.was && [n.was.deg, n.was.acc || 0, n.was.key]), [[2, 0, 'C'], [7, -1, 'C']]);
  assertEq(normalizeProject(g).melody[1].was, { deg: 7, acc: -1, key: 'C', mode: 'major' });
  assertEq(rekey(g, 'C', 'major').melody.map((n) => n.was || null), [null, null]);
  assertEq(normalizeProject(g).chords[4].mod, true);
  const am = rekey(g, 'A', 'minor');
  assertEq(sound(am).chords, sound(p).chords);
  assertEq(rekey(am, 'C', 'major').chords, p.chords.map((c) => c && { ...c, ...(c.bass ? { bass: { deg: c.bass.deg, acc: 0 } } : {}) }));
  assertEq(rekey(p, 'D', 'dorian'), null); // modes: the whole piece moves, as before
});

await test('chords from another key: secondary dominants, modulation, borrowed', async () => {
  const c = (chord) => chordInfo('C', 'major', chord);
  const vOfV = { deg: 5, seventh: true, rel: { shift: 7, mode: 'major' } };
  assertEq([c(vOfV).roman, c(vOfV).symbol, c(vOfV).pcs], ['V7/V', 'D7', [2, 6, 9, 0]]);
  assertEq(c({ deg: 5, rel: { shift: 2, mode: 'minor' } }).roman, 'V/ii'); // A major leading to Dm
  assertEq(c({ deg: 5, rel: { shift: 2, mode: 'minor' } }).symbol, 'A');
  assertEq(c({ deg: 1, rel: { shift: 7, mode: 'major' } }).roman, 'G: I');
  assertEq([c({ deg: 6, rel: { shift: 0, mode: 'minor' } }).roman, c({ deg: 6, rel: { shift: 0, mode: 'minor' } }).symbol], ['Cm: VI', 'Ab']);
  assertEq(relFor('C', 'major', 'G', 'major'), { shift: 7, mode: 'major' });
  assertEq(relFor('C', 'major', 'C', 'major'), null);
  // Stored relative to the tonic: the same piece in D gives E7 = V7/V.
  assertEq(chordInfo('D', 'major', vOfV).symbol, 'E7');
  // First inversion keeps the /V: V65/V with F# in the bass.
  const inv = { ...vOfV, bass: bassForChordTone('C', 'major', vOfV, 1) };
  assertEq([c(inv).roman, c(inv).symbol], ['V65/V', 'D7/F#']);
  // Saved and loaded: rel survives normalizeProject, a rel equal to the piece's key is dropped.
  const p = normalizeProject({ key: 'C', mode: 'major', bars: 1, chords: [vOfV, { deg: 1, rel: { shift: 0, mode: 'major' } }] });
  assertEq(p.chords[0].rel, { shift: 7, mode: 'major' });
  assertEq(p.chords[1].rel, undefined);
  assertEq(buildEvents(p)[0].pitches.map((m) => m % 12).sort((a, b) => a - b), [0, 2, 6, 9]);
});

await test('inversions and slash chords', async () => {
  const { chordVoicing } = await import('./theory.js');
  const c = (k, m, chord) => chordInfo(k, m, chord);
  const first = { deg: 1, bass: bassForChordTone('C', 'major', { deg: 1 }, 1) };
  assertEq([c('C', 'major', first).roman, c('C', 'major', first).symbol], ['I6', 'C/E']);
  const second = { deg: 1, bass: bassForChordTone('C', 'major', { deg: 1 }, 2) };
  assertEq(c('C', 'major', second).roman, 'I64');
  const v65 = { deg: 5, seventh: true, bass: bassForChordTone('C', 'major', { deg: 5, seventh: true }, 1) };
  assertEq([c('C', 'major', v65).roman, c('C', 'major', v65).symbol], ['V65', 'G7/B']);
  // Minor key: V6 has the raised leading tone in the bass.
  const minorV6 = { deg: 5, bass: bassForChordTone('A', 'minor', { deg: 5 }, 1) };
  assertEq(c('A', 'minor', minorV6).symbol, 'E/G#');
  // Sigur Rós: E/D in E major is I with ♭7 in the bass.
  const eOverD = { deg: 1, bass: { deg: 7, acc: -1 } };
  assertEq([c('E', 'major', eOverD).roman, c('E', 'major', eOverD).symbol], ['I/♭7', 'E/D']);
  assertEq(chordVoicing(c('E', 'major', eOverD)).bass % 12, 2);
  assertEq(chordVoicing(c('C', 'major', first)).chord[0] % 12, 4);
  // Inversions still count as the same chord in checks.
  const p = newProject({ key: 'G', bars: 4, progression: [1, { deg: 5, bass: bassForChordTone('G', 'major', { deg: 5 }, 1) }, 6, 4] });
  assert(runChecks(LESSONS[0].exercises[0], p)[0].pass, 'V6 counts as V');
  // Bass survives save/load and MIDI export.
  const n = normalizeProject(JSON.parse(JSON.stringify(newProject({ key: 'E', bars: 1, progression: [eOverD] }))));
  assertEq(n.chords[0].bass, { deg: 7, acc: -1 });
  const bassTrack = readMidi(projectToMidi(n, { only: 'bass' })).tracks[1].notes;
  assertEq(bassTrack[0].pitch % 12, 2);
});

await test('Sigur Rós chord loop: E | E/D | A/C# | A', () => {
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-pattern-compose');
  const p = newProject({ key: 'E', mode: 'major', bars: 4, progression: e.chordTemplate.progression });
  const infos = chordEvents(p).map((ev) => chordInfo('E', 'major', ev.chord));
  assertEq(infos.map((i) => i.symbol), ['E', 'E/D', 'A/C#', 'A']);
  assertEq(infos.map((i) => i.roman), ['I', 'I/♭7', 'IV6', 'IV']);
  const bass = readMidi(projectToMidi(p, { only: 'bass' })).tracks[1].notes.map((n) => n.pitch % 12);
  assertEq(bass, [4, 2, 1, 9]); // E D C# A
});

await test('project model', () => {
  const p = newProject({ key: 'G', bars: 4, progression: [1, 5, 6, 4] });
  assertEq(chordEvents(p).map((e) => [e.start, e.len, e.chord.deg]), [[0, 4, 1], [4, 4, 5], [8, 4, 6], [12, 4, 4]]);
  const n = normalizeProject({ key: 'H', mode: 'weird', bars: 999, bpm: 'x', chords: [{ deg: 9 }], melody: [{ start: -3, deg: 2 }, { start: 2, len: 50, deg: 3, oct: 5 }] });
  assertEq([n.key, n.mode, n.bars, n.bpm], ['C', 'major', 32, 90]);
  // Out-of-range values are pulled back into range rather than crashing the composer.
  assertEq(n.melody.map((x) => [x.start, x.oct]), [[0, 0], [2, 1]]);
  assertEq(n.chords[0], { deg: 7, seventh: false });
  assertEq(removeOverlaps([{ start: 0, len: 4, deg: 1, oct: 0 }, { start: 2, len: 2, deg: 2, oct: 0 }]).map((x) => x.len), [2, 2]);
});

await test('exercise 1 check', () => {
  const good = newProject({ key: 'G', bars: 4, progression: [1, 5, 6, 4] });
  assert(runChecks(ex('p1-build'), good).every((r) => r.pass), 'correct answer should pass');
  const bad = newProject({ key: 'G', bars: 4, progression: [1, 4, 6, 5] });
  assert(!runChecks(ex('p1-build'), bad)[0].pass, 'wrong answer should fail');
  const sevenths = newProject({ key: 'G', bars: 4, progression: [1, { deg: 5, seventh: true }, 6, 4] });
  assert(runChecks(ex('p1-build'), sevenths)[0].pass, 'V7 should count as V');
});

await test('exercise 2 checks', () => {
  const good = newProject({ key: 'C', bars: 8, progression: [1, 6, 2, 5, 1, 4, 5, 1] });
  const res = runChecks(ex('p1-cadence'), good);
  assert(res.every((r) => r.pass), JSON.stringify(res));
  const noCadence = newProject({ key: 'C', bars: 8, progression: [1, 6, 2, 5, 1, 4, 5, 6] });
  assert(!runChecks(ex('p1-cadence'), noCadence)[3].pass, 'ending on vi is not perfect');
  const gap = newProject({ key: 'C', bars: 8, progression: [null, 6, 2, 5, 1, 4, 5, 1] });
  assert(!runChecks(ex('p1-cadence'), gap)[0].pass && !runChecks(ex('p1-cadence'), gap)[1].pass, 'empty first bar fails');
});

await test('exercise 3 melody checks', () => {
  const e = ex('p1-melody');
  const melody = [];
  // Chord tones on beats 1 and 3, passing notes between; ends on 1.
  const tones = [[1, 3], [6, 1], [4, 6], [5, 7], [3, 5], [4, 1], [2, 7], [1, 1]];
  tones.forEach(([a, b], bar) => {
    melody.push({ start: bar * 8, len: 4, deg: a, oct: 0 });
    melody.push({ start: bar * 8 + 4, len: 4, deg: b, oct: b === 7 ? -1 : 0 });
  });
  melody[melody.length - 2].len = 8;
  melody.pop();
  const p = newProject({ ...e.start, melody });
  const res = runChecks(e, p);
  assert(res.every((r) => r.pass), JSON.stringify(res));
});

await test('MIDI round trip + DAW analysis', () => {
  const p = newProject(ex('p1-daw').start);
  const bytes = projectToMidi(p, { name: 'Test' });
  const parsed = readMidi(bytes);
  assertEq(parsed.tracks.map((t) => t.name), ['Test', 'Chords', 'Bass', 'Melody']);
  assertEq(Math.round(parsed.bpm), 96);
  assertEq(parsed.keySig, { sf: 1, minor: false });
  const evs = buildEvents(p);
  assertEq(parsed.tracks[1].notes.length, evs.filter((e) => e.track === 'chords').reduce((a, e) => a + e.pitches.length, 0));
  assertEq(parsed.tracks[3].notes.map((n) => n.pitch), evs.filter((e) => e.track === 'melody').map((e) => e.pitches[0]));
  assertEq(parsed.tracks[3].notes[0].start, 0);
  const a = analyseMidi(parsed, 'G', 'major');
  assertEq(a.bars.map((b) => b.roman), ['I', 'V', 'vi', 'IV']);
  assertEq(a.outOfKeyCount, 0);
  const ctx = { midi: { fileName: 'x.mid', analysis: a }, audio: { fileName: 'x.mp3' } };
  const res = runChecks(ex('p1-daw'), p, ctx);
  assert(res.every((r) => r.pass), JSON.stringify(res));
  const single = readMidi(projectToMidi(p, { only: 'bass' }));
  assertEq(single.tracks.length, 2);
});

await test('MIDI reader: running status and note-on velocity 0', () => {
  // Format 0, one track: C4 on, E4 on (running status), both off via velocity 0.
  const trk = [0x00, 0x90, 60, 100, 0x00, 64, 100, 0x83, 0x60, 60, 0, 0x00, 64, 0, 0x00, 0xff, 0x2f, 0x00];
  const bytes = new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, trk.length, ...trk]);
  const m = readMidi(bytes);
  assertEq(m.tracks[0].notes.map((n) => [n.pitch, n.start, n.dur]), [[60, 0, 1], [64, 0, 1]]);
  let threw = false;
  try { readMidi(new Uint8Array([1, 2, 3, 4])); } catch { threw = true; }
  assert(threw, 'garbage should throw');
});

await test('staff (ABC) export', () => {
  const p = newProject({ key: 'F', bars: 2, progression: [1, 5], melody: [{ start: 0, len: 6, deg: 1 }, { start: 6, len: 4, deg: 3 }] });
  const abc = projectToAbc(p, 'T');
  assert(abc.includes('K:F'), abc);
  assert(abc.includes('"F"F6 A2- | "C"A2 z6 |]'), abc);
  const minor = projectToAbc(newProject({ key: 'A', mode: 'minor', bars: 1, melody: [{ start: 0, len: 8, deg: 3, oct: 1 }] }));
  assert(minor.includes("K:Am") && minor.includes("c'8"), minor);
  // Chords are written as notes too: on a bass staff under the melody, or alone when there is no melody.
  assert(abc.includes('%%score {1 2}') && abc.includes('[F,A,C]8 | [C,E,G,]8 |]'), `chord staff: ${abc}`);
  const only = projectToAbc(newProject({ key: 'C', bars: 3, progression: [1, null, [5, 1]] }));
  assert(only.includes('K:C clef=bass') && only.includes('"C"[C,E,G,]8- | [C,E,G,]8 | "G"[G,B,D]4 "C"[C,E,G,]4 |]'), `chords only: ${only}`);
});

await test('submission + link packing', async () => {
  const p = newProject({ key: 'G', bars: 4, progression: [1, 5, 6, 4] });
  const sub = makeSubmission({ lessonId: 'l', exerciseId: 'e', exerciseTitle: 'E', student: 'Sam', message: 'hi', project: p, checks: [{ label: 'x', pass: true }] });
  const back = parseSubmission(await unpack(await pack(sub)));
  assertEq(back.project, p);
  assertEq(back.student.name, 'Sam');
  let threw = false;
  try { parseSubmission({ format: 'nope' }); } catch { threw = true; }
  assert(threw, 'wrong format should throw');
});

await test('form: phrase comparison + Ode to Joy analysis', async () => {
  const { comparePhrases, phraseNotes } = await import('./form.js');
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-form-analyse');
  const p = newProject(e.start);
  const ph = [0, 1, 2, 3].map((i) => phraseNotes(p, i, 4));
  const c1 = comparePhrases(ph[0], ph[1]);
  assert(c1.sameRhythm && !c1.samePitch, 'A vs A′: same rhythm, different pitches ' + JSON.stringify(c1));
  assert(!comparePhrases(ph[0], ph[2]).sameRhythm, 'B has a different rhythm');
  assert(comparePhrases(ph[1], ph[3]).samePitch, 'last phrase repeats A′');
  const right = { formLabels: ['A', 'A′', 'B', 'A′'], sameRhythm: [false, true, false, true], samePitch: [false, false, false, false] };
  assert(runChecks(e, p, { answers: right }).every((r) => r.pass), JSON.stringify(runChecks(e, p, { answers: right })));
  const wrong = { formLabels: ['A', 'B', 'B', 'A′'], sameRhythm: [false, true, true, true], samePitch: [] };
  const res = runChecks(e, p, { answers: wrong });
  assert(!res[0].pass && res[0].detail.includes('phrase 2'), res[0].detail);
  assert(!res[1].pass && res[1].detail.includes('phrase 3'), res[1].detail);
});

await test('form: composing A A′ B A′', () => {
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-form-compose');
  const A = [q(0, 1), q(2, 3), q(4, 5), q(6, 3), q(8, 2), q(10, 7, 2, -1), q(12, 5, 4, -1)];
  const Ap = [q(16, 1), q(18, 3), q(20, 5), q(22, 3), q(24, 2), q(26, 2), q(28, 1, 4)];
  const B = [q(32, 4, 1), q(33, 5, 1), q(34, 6, 4), q(38, 4, 2), q(40, 5, 6), q(46, 7, 2, -1)];
  const shift = (notes, by) => notes.map((n) => ({ ...n, start: n.start + by }));
  const good = newProject({ ...e.start, melody: [...A, ...Ap, ...B, ...shift(Ap, 32)] });
  const res = runChecks(e, good);
  assert(res.every((r) => r.pass), JSON.stringify(res.filter((r) => !r.pass)));
  // Phrase 4 not repeating phrase 2 should fail.
  const bad = newProject({ ...e.start, melody: [...A, ...Ap, ...B, ...shift(B, 16)] });
  assert(runChecks(e, bad).some((r) => !r.pass), 'wrong form should fail');
  function q(start, deg, len = 2, oct = 0) { return { start, len, deg, oct }; }
});

await test('listening: key, chords by bar, melody unlock', async () => {
  const { chordsFound } = await import('./checks.js');
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-listen');
  const wrongKey = newProject({ key: 'C', bars: 4, progression: [1, 6, 2, [2, 5]] });
  assert(!chordsFound(e, wrongKey), 'right chords in the wrong key stay locked');
  const half = newProject({ key: 'Bb', bars: 4, progression: [1, 6, 4, 4] });
  const r = runChecks(e, half)[1];
  assert(!r.pass && r.detail.includes('Right: bar 1, 2') && r.detail.includes('bar 3, 4'), r.detail);
  assert(chordsFound(e, newProject({ key: 'Bb', bars: 4, progression: [1, 6, { deg: 2, seventh: true }, [2, { deg: 5, seventh: true }]] })), 'sevenths count');
});

await test('Bohemian: split last bar (Cm then F)', async () => {
  const { chordsFound } = await import('./checks.js');
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-listen');
  const right = newProject({ key: 'Bb', bars: 4, progression: [1, 6, 2, [2, 5]] });
  assert(chordsFound(e, right), 'Bb Gm Cm Cm-F should be right');
  const noSplit = newProject({ key: 'Bb', bars: 4, progression: [1, 6, 2, 5] });
  const r = runChecks(e, noSplit)[1];
  assert(!r.pass && r.detail.includes('bar 4'), r.detail);
});

await test('Sigur Rós: compose in a chosen pattern', () => {
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-pattern-compose');
  const q = (start, deg, len = 2, oct = 0) => ({ start, len, deg, oct });
  const bar = (b, notes) => notes.map(([st, deg, len = 2]) => q(b * 8 + st, deg, len));
  // Pattern D G D G, one bar per phrase.
  const D = [[0, 3], [2, 2], [4, 1, 4]];
  const G = [[0, 5, 1], [1, 6, 1], [2, 7, 6]];
  const melody = [...bar(0, D), ...bar(1, G), ...bar(2, D), ...bar(3, G)];
  const p = newProject({ key: 'A', bars: 4, melody });
  const ok = runChecks(e, p, { answers: { pattern: 'D G D G', phraseBars: 1 } });
  assert(ok.every((r) => r.pass), JSON.stringify(ok.filter((r) => !r.pass)));
  assert(!runChecks(e, p, { answers: { pattern: 'not a pattern', phraseBars: 1 } })[0].pass, 'unknown pattern fails');
  const notRepeated = newProject({ key: 'A', bars: 4, melody: [...bar(0, D), ...bar(1, G), ...bar(2, G), ...bar(3, D)] });
  assert(runChecks(e, notRepeated, { answers: { pattern: 'D G D G', phraseBars: 1 } }).some((r) => !r.pass), 'wrong order fails');
});

await test('Sigur Rós: labelling sections, any consistent letters', () => {
  const e = LESSONS.find((l) => l.id === 'listen-form-1').exercises.find((x) => x.id === 'l2-sigur-analyse');
  const teacher = e.sections.map((s) => s.split(' '));
  assert(runChecks(e, null, { answers: { sectionLabels: teacher } })[0].pass, 'teacher answer passes');
  // Same structure with different letters (A<->D swapped everywhere) still passes.
  const swap = { A: 'D', D: 'A' };
  const renamed = teacher.map((sec) => sec.map((l) => (swap[l[0]] || l[0]) + l.slice(1)));
  assert(runChecks(e, null, { answers: { sectionLabels: renamed } })[0].pass, 'consistent renaming passes');
  // One wrong section is reported by number.
  const oneWrong = teacher.map((sec) => [...sec]);
  oneWrong[2] = ['A', 'E', 'E', 'A'];
  const r = runChecks(e, null, { answers: { sectionLabels: oneWrong } })[0];
  assert(!r.pass && r.detail.includes('Listen again to section 3'), r.detail);
  // Missing prime is wrong.
  const noPrime = teacher.map((sec) => sec.map((l) => l.replace('′', '')));
  const r2 = runChecks(e, null, { answers: { sectionLabels: noPrime } })[0];
  assert(!r2.pass && r2.detail.includes('section 1'), r2.detail);
});

await test('quiz: every question type makes valid questions', async () => {
  const { QUIZ_TYPES } = await import('./quiz.js');
  const mod = await import('./quiz.js');
  // Generate many questions of each type through a quiz with a fake root and player.
  const root = document.createElement('div');
  for (const type of QUIZ_TYPES) {
    const view = new mod.QuizView(root, { quiz: { type, count: 40, pass: 1 }, player: null });
    view.start();
    for (const q of view.questions) {
      assert(q.text, `${type}: no text`);
      if (q.choices) assert(q.choices.includes(q.answer) && new Set(q.choices).size === q.choices.length, `${type}: bad choices ${JSON.stringify(q)}`);
      if (q.clickMidi != null) assert(q.clickMidi >= 48 && q.clickMidi <= 83, `${type}: target off the keyboard ${q.clickMidi}`);
      if (q.sequence && !q.chord) assert(q.sequence.length === 8 && q.sequence[7] - q.sequence[0] === 12 && q.sequence.every((m) => m >= 48 && m <= 83), `${type}: bad scale`);
      if (type === 'spot-mistake') assert(q.marks.includes(q.clickMidi) && q.marks.every((m, i) => i === 0 || m > q.marks[i - 1]), `${type}: bad mistake`);
      if (!q.choices && q.clickMidi == null && q.clickPc == null && !q.sequence) throw new Error(`${type}: no way to answer`);
    }
    view.destroy();
  }
});

await test('gravity drill follows the gravity map', () => {
  const lvl = (c) => (['V', 'vii°'].includes(c) ? 1 : ['IV', 'ii'].includes(c) ? 2 : ['vi', 'iii'].includes(c) ? 3 : c === 'I' ? 0 : -1);
  const comesHome = (p) => { const c = p.split(' – '); return c.at(-1) === 'I' && [1, 2].includes(lvl(c.at(-2))); };
  for (let i = 0; i < 400; i++) {
    const q = makeQuestion('gravity-path');
    for (const c of q.choices) for (const part of c.split(' – ')) assert(lvl(part) >= 0, `unknown chord ${part} in ${c}`);
    if (/fill the gap/i.test(q.text)) {
      assert([1, 2].includes(lvl(q.answer)) && q.choices.filter((c) => [1, 2].includes(lvl(c))).length === 1, `gap: ${q.text} ${q.choices}`);
    } else if (/confirms the key\?$/.test(q.text)) {
      assert(comesHome(q.answer) && q.choices.filter(comesHome).length === 1, `confirms: ${q.choices}`);
      assert(!q.answer.split(' – ').slice(1, -1).includes('I'), 'no I in the middle');
    } else {
      assert(q.answer.split(' – ').map(lvl).join() === '3,2,1,0', `walk: ${q.answer}`);
    }
  }
  const named = makeQuestion('gravity-path', { names: true });
  assert(/^In .+ major, /.test(named.text) && !named.choices.some((c) => /[iv]{2}|\bV\b/.test(c)), `names mode shows grades: ${named.choices}`);
});

await test('quiz score and steps-and-3rds checks', () => {
  const quizEx = LESSONS.find((l) => l.id === 'mt-01-pitch').exercises[0];
  assert(!runChecks(quizEx, null, {})[0].pass, 'not played yet fails');
  assert(runChecks(quizEx, null, { answers: { quiz: { best: 8, total: 10 } } })[0].pass, '8/10 passes');
  assert(!runChecks(quizEx, null, { answers: { quiz: { best: 7, total: 10 } } })[0].pass, '7/10 fails');
  const mel = LESSONS.find((l) => l.id === 'mt-03-intervals').exercises.find((e) => e.id === 'mt03-melody');
  const q = (start, deg, len = 2) => ({ start, len, deg, oct: 0 });
  const good = newProject({ key: 'C', bars: 4, melody: [q(0, 1), q(2, 2), q(4, 3), q(6, 5), q(8, 4), q(10, 2), q(12, 3), q(16, 2), q(24, 1, 8)] });
  assert(runChecks(mel, good).every((r) => r.pass), JSON.stringify(runChecks(mel, good)));
  const leap = newProject({ key: 'C', bars: 4, melody: [q(0, 1), q(2, 5), q(4, 3), q(8, 2), q(10, 3), q(16, 2), q(18, 3), q(24, 1, 8)] });
  const r = runChecks(mel, leap).find((x) => x.label.includes('steps and 3rds'));
  assert(!r.pass && r.detail.includes('bar 1'), r.detail);
});

await test('course order: Foundations first', async () => {
  const { courseLessons } = await import('./course.js');
  assertEq(courseLessons().map((l) => l.id).slice(0, 4), ['mt-01-pitch', 'mt-02-keyboard', 'mt-03-intervals', 'mt-04-major-scale']);
});

await test('lesson 1 is unchanged', () => {
  assertEq(LESSONS[0].exercises.map((x) => x.id), ['p1-build', 'p1-cadence', 'p1-melody', 'p1-daw']);
});

await test('levels from XP', () => {
  assertEq([levelFor(0).n, levelFor(99).n, levelFor(100).n, levelFor(260).n, levelFor(99999).n], [1, 1, 2, 3, 11]);
  assertEq(levelFor(175).pct, 50);
  assertEq(levelFor(99999).pct, 100);
  assertEq(levelFor(99999).next, null);
});

await test('streaks: days in a row, alive until the end of today', () => {
  const at = (y, m, d, hr = 12) => ({ kind: 'daily', xp: 5, created_at: new Date(y, m - 1, d, hr).toISOString() });
  const now = new Date(2026, 10, 12, 9);
  const ev = [at(2026, 11, 1), at(2026, 11, 2), at(2026, 11, 3), at(2026, 11, 3, 20), at(2026, 11, 10), at(2026, 11, 11)];
  const s = streaks(ev, now);
  assertEq([s.current, s.best, s.practisedToday], [2, 3, false]);
  assertEq(streaks([...ev, at(2026, 11, 12, 8)], now).current, 3);
  assertEq(streaks([at(2026, 11, 9)], now).current, 0);
  // Teacher feedback isn't practice: it doesn't keep a streak going.
  assertEq(streaks([{ kind: 'marked', xp: 30, created_at: new Date(2026, 10, 12, 8).toISOString() }], now).current, 0);
});

await test('badges from XP events', () => {
  const t = new Date().toISOString();
  const ev = [
    { kind: 'passed', ref: 'mt-01-pitch/mt01-count', xp: 20, created_at: t },
    { kind: 'marked', ref: 'x', xp: 46, created_at: t },
    ...['mt-01-pitch', 'mt-02-keyboard', 'mt-03-intervals', 'mt-04-major-scale', 'mt-05-minor-scale', 'mt-06-enharmony'].map((ref) => ({ kind: 'lesson', ref, xp: 50, created_at: t })),
  ];
  const ids = earnedBadges(summarise(ev)).map((b) => b.id);
  for (const id of ['first-xp', 'all-green', 'feedback', 'top-marks', 'module-1']) assert(ids.includes(id), `missing ${id}: ${ids}`);
  for (const id of ['handed-in', 'perfect', 'streak-3', 'module-2']) assert(!ids.includes(id), `should not have ${id}`);
  assertEq(summarise(ev).xp, 366);
});

await test('every quick-fire exercise makes valid questions', () => {
  const quizzes = LESSONS.flatMap((l) => l.exercises.filter((e) => e.quiz).map((e) => [`${l.id}/${e.id}`, e.quiz]));
  assert(quizzes.length >= 25, `only ${quizzes.length} quizzes`);
  for (const [id, q] of quizzes) {
    for (let i = 0; i < 150; i++) {
      const qn = makeQuestion(q.type, q.options);
      assert(qn.text && qn.reveal, `${id}: missing text`);
      const ways = [qn.choices, qn.clickPc, qn.clickMidi, qn.sequence].filter((x) => x != null).length;
      assert(ways === 1, `${id}: ${ways} ways to answer`);
      if (qn.choices) {
        assert(qn.choices.includes(qn.answer), `${id}: answer ${qn.answer} not in ${qn.choices}`);
        assert(new Set(qn.choices).size === qn.choices.length && qn.choices.length >= 2, `${id}: bad choices ${qn.choices}`);
      }
      if (qn.sequence) assert(qn.names?.length === qn.sequence.length && qn.sequence.every((m) => m >= 48 && m <= 83), `${id}: bad sequence`);
      for (const m of [...(qn.marks || []), ...(qn.clickMidi != null ? [qn.clickMidi] : [])]) assert(m >= 48 && m <= 83, `${id}: key ${m} off the keyboard`);
    }
  }
});

await test('chord spelling in questions', () => {
  const sevenths = ['major triad + major 7th', 'major triad + minor 7th', 'minor triad + minor 7th', 'diminished triad + minor 7th', 'diminished triad + diminished 7th', 'minor triad + major 7th', 'augmented triad + major 7th'];
  for (let i = 0; i < 300; i++) {
    const qn = makeQuestion('build-chord', { kind: 'seventh', qualities: sevenths });
    const letters = qn.names.map((n) => n[0]);
    const L = 'CDEFGAB';
    for (let k = 1; k < letters.length; k++) assertEq((L.indexOf(letters[k]) - L.indexOf(letters[k - 1]) + 7) % 7, 2, `stacked in 3rds: ${qn.names}`);
  }
  const minor = makeQuestion('diatonic-chord', { mode: 'minor' });
  assert(/i ii° III iv v VI VII/.test(minor.reveal), minor.reveal);
  for (let i = 0; i < 100; i++) {
    const q = makeQuestion('diatonic-chord', { keys: ['G'] });
    const grade = Number(q.text.match(/grade (\d)/)[1]);
    assertEq(q.answer, ['Major', 'Minor', 'Minor', 'Major', 'Major', 'Minor', 'Diminished'][grade - 1], q.text);
  }
});

await test('new checks: chord colours, gravity, inversions, durations', () => {
  const find = (lid, eid) => LESSONS.find((l) => l.id === lid).exercises.find((e) => e.id === eid);
  const colours = find('mt-09-chords-scale', 'mt09-colours');
  const good = newProject({ key: 'C', bars: 8, progression: [1, 6, 2, 7, 1, 3, 4, 1] });
  assert(runChecks(colours, good).every((r) => r.pass), JSON.stringify(runChecks(colours, good)));
  const plain = newProject({ key: 'C', bars: 8, progression: [1, 4, 5, 1, 1, 4, 5, 1] });
  assert(!runChecks(colours, plain).find((r) => r.label.includes('minor')).pass, 'needs minor and dim');

  const journey = find('mt-11-gravity', 'mt11-journey');
  const ok = newProject({ key: 'C', bars: 8, progression: [1, 6, 3, 6, 4, 2, 5, 1] });
  assert(runChecks(journey, ok).every((r) => r.pass), JSON.stringify(runChecks(journey, ok)));
  const plagal = newProject({ key: 'C', bars: 8, progression: [1, 6, 3, 6, 1, 6, 4, 1] });
  assert(runChecks(journey, plagal).every((r) => r.pass), 'plagal ending is fine');
  const floating = newProject({ key: 'C', bars: 8, progression: [1, 6, 3, 6, 4, 2, 6, 1] });
  assert(!runChecks(journey, floating).every((r) => r.pass), 'vi – I does not resolve');

  const smooth = find('mt-12-inversions', 'mt12-smooth');
  const given = newProject(smooth.start);
  const r0 = runChecks(smooth, given);
  assert(r0[0].pass && !r0[1].pass, `given: chords right, no inversions yet ${JSON.stringify(r0)}`);
  const inverted = newProject({ ...smooth.start, progression: [1, { deg: 3, bass: { deg: 5, acc: 0 } }, { deg: 6, bass: { deg: 1, acc: 0 } }, [5, 1]] });
  assert(runChecks(smooth, inverted).every((r) => r.pass), JSON.stringify(runChecks(smooth, inverted)));
  const badEnd = newProject({ ...smooth.start, progression: [1, { deg: 3, bass: { deg: 5, acc: 0 } }, { deg: 6, bass: { deg: 1, acc: 0 } }, [{ deg: 5, bass: { deg: 7, acc: 0 } }, 1]] });
  assert(!runChecks(smooth, badEnd)[1].pass, 'V must stay in fundamental state');

  const dur = find('mt-10-rhythm', 'mt10-durations');
  const q = (start, len, deg = 3) => ({ start, len, deg, oct: 0 });
  const p = { ...newProject(dur.start), melody: [q(0, 8), q(8, 4), q(12, 2), q(14, 1), q(15, 1), q(16, 8), q(24, 8, 1)] };
  assert(runChecks(dur, p).every((r) => r.pass), JSON.stringify(runChecks(dur, p)));
  assert(!runChecks(dur, { ...p, melody: p.melody.filter((n) => n.len !== 1) })[0].pass, 'needs eighths');
});

await test('Form letters over bars: phrases kept, cut, ghosts and MIDI markers', async () => {
  const { formSections, ghostNotes, letterBars, setBars, sliceProject } = await import('./project.js');
  const n = (start, deg) => ({ start, len: 2, deg, oct: 0 });
  const form = [{ start: 0, len: 2, label: 'A' }, { start: 2, len: 2, label: 'A' }, { start: 4, len: 2, label: 'B' }, { start: 6, len: 2, label: 'A′' }, { start: 7, len: 1, label: 'Z' }];
  const p = normalizeProject({ key: 'C', bars: 8, form, melody: [n(0, 1), n(8, 3), n(32, 5)] });
  assertEq(formSections(p).map((f) => f.label), ['A', 'A', 'B', 'A′'], 'bad letters dropped, two A phrases stay two');
  assertEq(ghostNotes(p).map((x) => [x.start, x.deg]), [[16, 1], [24, 3], [48, 1], [56, 3]], 'second A and A′ show the first A');
  assert(!('form' in normalizeProject({ key: 'C', bars: 4, form: [] })), 'no letters, no form field');
  assertEq(setBars(p, 5).form, [{ start: 0, len: 2, label: 'A' }, { start: 2, len: 2, label: 'A' }, { start: 4, len: 1, label: 'B' }], 'fewer bars cut the letters');
  assertEq(letterBars(p.form, 1, 2, 'C').map((f) => [f.start, f.len, f.label]), [[0, 1, 'A'], [1, 2, 'C'], [3, 1, 'A'], [4, 2, 'B'], [6, 2, 'A′']], 'lettering over phrases cuts them');
  assertEq(letterBars(p.form, 0, 3, null).map((f) => f.label), ['B', 'A′'], 'clear');
  assertEq(sliceProject(p, 4, 4).form, [{ start: 0, len: 2, label: 'B' }, { start: 2, len: 2, label: 'A′' }], 'one phrase played alone keeps its letters');
  const bytes = projectToMidi(p);
  assert(readMidi(bytes), 'MIDI with markers still reads');
  let markers = 0;
  for (let i = 0; i < bytes.length - 1; i++) if (bytes[i] === 0xff && bytes[i + 1] === 0x06) markers++;
  assertEq(markers, 4, 'one marker per phrase');
});

await test('Minor keys: raised 6th and 7th in the melody (V in E minor has D#)', async () => {
  const { melodyRows } = await import('./project.js');
  const { runChecks: rc } = await import('./checks.js');
  assertEq(melodyRows('major').length, 13, 'major rows unchanged');
  assertEq(melodyRows('minor').length, 17, 'minor adds ♯7 and ♯6 in two octaves');
  const raw = { key: 'E', mode: 'minor', bars: 1, chords: [{ deg: 5 }], melody: [{ start: 0, len: 2, deg: 7, oct: 0, acc: 1 }, { start: 2, len: 2, deg: 7, oct: 0 }, { start: 4, len: 4, deg: 1, oct: 1 }] };
  const p = normalizeProject(raw);
  assertEq(p.melody.map((n) => n.acc || 0), [1, 0, 0], 'acc kept in minor');
  assertEq(buildEvents(p).filter((e) => e.track === 'melody').map((e) => e.pitches[0]), [75, 74, 76], 'D#5, D5, E5');
  const { changeMode } = await import('./project.js');
  assertEq(changeMode(p, 'major', 'E').melody[0].acc, undefined, 'to E major: D# is already in the scale');
  const abc = projectToAbc(p);
  assert(abc.includes('^d2') && abc.includes('=d2'), `D# written, then D natural restored: ${abc}`);
  const chk = { checks: [{ type: 'melody-chord-tones', minRatio: 0.5 }] }; // D# on beat 1 is a chord tone, E on beat 3 is not
  assert(rc(chk, p)[0].pass, 'D# on beat 1 over B major is a chord tone');
  assert(!rc(chk, { ...p, melody: [{ start: 0, len: 2, deg: 7, oct: 0 }] })[0].pass, 'plain D over B major is not');
  const gmin = normalizeProject({ key: 'G', mode: 'minor', bars: 1, melody: [{ start: 0, len: 2, deg: 6, oct: 0, acc: 1 }, { start: 2, len: 2, deg: 7, oct: 0, acc: 1 }] });
  const abcG = projectToAbc(gmin);
  assert(abcG.includes('=e2') && abcG.includes('^f2'), `G minor: E natural and F# written: ${abcG}`);
});

await test('Scales and modes, and sharp or flat notes anywhere', async () => {
  const { KEY_OPTIONS, keySignatureSf, chordInfo: ci, keyText } = await import('./theory.js');
  const { changeMode, keyForMode } = await import('./project.js');
  assert(KEY_OPTIONS.dorian.includes('D') && KEY_OPTIONS.mixolydian.includes('G') && KEY_OPTIONS['harmonic-minor'].includes('A'), 'tonics offered');
  assertEq(keySignatureSf('D', 'dorian'), 0, 'D Dorian has no sharps or flats');
  assertEq(keySignatureSf('A', 'harmonic-minor'), 0, 'A harmonic minor: signature of A minor');
  assertEq(ci('D', 'dorian', { deg: 4 }).symbol, 'G', 'IV in Dorian is major');
  assertEq(ci('G', 'mixolydian', { deg: 7 }).roman, 'VII', 'bVII in Mixolydian: F major');
  assertEq(keyText('A', 'harmonic-minor'), 'A harmonic minor');
  const n = (start, deg, acc) => ({ start, len: 2, deg, oct: 0, ...(acc ? { acc } : {}) });
  const harm = normalizeProject({ key: 'A', mode: 'harmonic-minor', bars: 1, melody: [n(0, 7), n(2, 1)] });
  const abcH = projectToAbc(harm);
  assert(/K:C/.test(abcH) && abcH.includes('^g'), `harmonic minor writes G#: ${abcH}`);
  const dor = projectToAbc(normalizeProject({ key: 'D', mode: 'dorian', bars: 1, melody: [n(0, 6), n(2, 3)] }));
  assert(/K:C/.test(dor) && !/[\^_=]/.test(dor.split('\n').pop()), `D Dorian: B and F from the signature: ${dor}`);
  const pen = normalizeProject({ key: 'C', mode: 'major', bars: 1, melody: [n(0, 4, 1), n(2, 4), n(4, 7, -1)] });
  assertEq(buildEvents(pen).filter((e) => e.track === 'melody').map((e) => e.pitches[0]), [66, 65, 70], 'F#, F, Bb');
  const abcP = projectToAbc(pen);
  assert(abcP.includes('^F2 =F2 _B2'), `sharp, natural back, flat: ${abcP}`);
  const mixo = changeMode(pen, 'mixolydian', 'C');
  assertEq(mixo.melody.map((x) => x.acc || 0), [1, 0, 0], 'C major ♭7 is plain 7 in C Mixolydian');
  assertEq(keyForMode('Db', 'dorian'), KEY_OPTIONS.dorian.find((k) => ['Db', 'C#'].includes(k)), 'same tonic pitch');
  assertEq(normalizeProject({ key: 'D', mode: 'nonsense' }).mode, 'major', 'unknown scale');
});

await test('Octaves (Sandbox): the grid, the melody, the chords and the bass', async () => {
  const { moveMelody, rekey, sliceProject } = await import('./project.js');
  const pitches = (p, track) => buildEvents(p).filter((e) => e.track === track).map((e) => e.pitches).flat();
  const raw = { key: 'C', mode: 'major', bars: 2, chords: [{ deg: 1 }], melody: [{ start: 0, len: 2, deg: 1, oct: 0 }, { start: 2, len: 2, deg: 5, oct: -1 }] };
  const p = normalizeProject(raw);
  assertEq(p.octaves, undefined, 'lessons and older pieces stay as they were');
  assertEq([pitches(p, 'melody'), pitches(p, 'chords'), pitches(p, 'bass')], [[60, 55], [48, 52, 55], [36]]);
  const q = normalizeProject({ ...raw, octaves: { grid: 1, chords: 1, bass: -1 } });
  assertEq([pitches(q, 'melody'), pitches(q, 'chords'), pitches(q, 'bass')], [[60, 55], [60, 64, 67], [24]], 'the grid only changes what is shown');
  const up = moveMelody(p, 1);
  assertEq([pitches(up, 'melody'), up.octaves.grid], [[72, 67], 1], 'the grid follows the melody');
  assertEq(pitches(moveMelody(up, -1), 'melody'), [60, 55], 'and back');
  let top = p;
  for (let i = 0; i < 9; i++) top = moveMelody(top, 1) || top;
  assertEq(pitches(top, 'melody'), [96, 91], 'three octaves at most');
  assertEq(moveMelody(normalizeProject({ bars: 1 }), 1), null, 'nothing to move');
  assertEq(normalizeProject({ ...raw, octaves: { grid: 99, chords: 'x', bass: -9 } }).octaves, { grid: 2, chords: 0, bass: -1 }, 'repaired');
  assertEq(pitches(rekey(top, 'G', 'major'), 'melody'), [96, 91], 'a key change keeps every pitch');
  assertEq(sliceProject(q, 0, 1).octaves, q.octaves, 'playing from a bar keeps them');
  assert(projectToAbc(q).includes('V:2 clef=treble') && projectToAbc(p).includes('V:2 clef=bass'), 'the chords get the clef that fits');
});

await test('Visit counter: where a visit came from, page names and totals', async () => {
  const { pageItem, sourceOf } = await import('./visits.js');
  const { tally } = await import('./visits-page.js');
  assertEq(sourceOf(''), 'direct');
  assertEq(sourceOf('https://everythingsoundacademy.com/'), 'inside', 'from the landing page');
  assertEq(sourceOf('https://www.tiktok.com/'), 'tiktok');
  assertEq(sourceOf('', 'Mozilla/5.0 (iPhone) musical_ly_37 BytedanceWebview'), 'tiktok', 'the TikTok app hides the address');
  assertEq(sourceOf('', 'Mozilla/5.0 (iPhone) Instagram 350.0'), 'instagram');
  assertEq(sourceOf('https://l.instagram.com/'), 'instagram');
  assertEq(sourceOf('https://www.google.co.uk/'), 'search');
  assertEq(sourceOf('https://moodle.example.ac.uk/'), 'university');
  assertEq(sourceOf('https://nottiktok.com/'), 'other', 'only the real site');
  assertEq(pageItem('/'), 'course');
  assertEq(pageItem('/lesson.html', '?lesson=mt-01-pitch&ex=x'), 'lesson-mt-01-pitch');
  assertEq(pageItem('/students.html'), '', 'teacher pages are not counted');
  for (const l of LESSONS) assert(/^[a-z0-9-]{1,40}$/.test(pageItem('/lesson.html', `?lesson=${l.id}`)), `the database accepts ${l.id}`);
  const row = (day, site, kind, item, source, n) => ({ day, site, kind, item, source, n });
  const all = tally([row('2026-12-20', 'landing', 'visit', 'home', 'tiktok', 3), row('2026-12-21', 'landing', 'visit', 'home', 'direct', 1),
    row('2026-12-20', 'landing', 'click', 'first-start-lesson-1', 'tiktok', 2), row('2026-12-20', 'theory', 'view', 'lesson-mt-01-pitch', 'inside', 2),
    row('2026-12-20', 'theory', 'visit', 'course', 'university', 4), row('2026-12-20', 'theory', 'view', 'course', 'university', 4)]);
  assertEq([all.landing, all.theory, all.starts, all.lessons], [4, 4, 2, 2]);
  assertEq(all.sources, [['university', 4], ['tiktok', 3], ['direct', 1]], 'biggest first');
  assertEq(all.days.get('2026-12-20'), 7);
});

const failed = results.filter((r) => !r.ok);
window.__testResults = { passed: results.length - failed.length, failed: failed.length, results };
const out = document.getElementById('out');
out.textContent = results.map((r) => `${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : '\n    ' + r.err}`).join('\n') + `\n\n${results.length - failed.length} passed, ${failed.length} failed`;
document.title = failed.length ? `✗ ${failed.length} failed` : `✓ all ${results.length} passed`;
