// Zen Master duets (record2.html): the Master on screen, in his recorded voice, with gaps for you.
// Record the screen, then film yourself in the gaps (CapCut side by side, or TikTok's own Duet).
// His words are in zen-lines.js (zen-duet-… and a few of his course lines); make their recordings with
// tools/zen-voices.py. Each scene lists the lines it uses so the page downloads them first.

import { JINGLE, JINGLE_CHORDS, LOW, seq } from './scene-list-2.js?v=202612061257';

const C = ['C3', 'C4', 'E4', 'G4'];
const G = ['G2', 'B3', 'D4', 'G4'];
const AM = ['A2', 'C4', 'E4', 'A4'];
const F = ['F2', 'C4', 'F4', 'A4'];

const LIST = [
  {
    n: 1, hook: 'I let the Zen Master judge my chord progression.',
    film: 'Look proud while the four chords play, then react to his verdict',
    lines: ['zen-duet-play', 'zen-duet-four', 'zen-duet-again'],
    async run(S) {
      await S.zen('zen-duet-play');
      S.zenWatch();
      S.kb('F2', 'C5');
      S.cap('My best four chords');
      for (let i = 0; i < 2; i++) await S.prog([['C · I', C], ['G · V', G], ['Am · vi', AM], ['F · IV', F]], { gap: 1.2 });
      S.reset();
      await S.zen('zen-duet-four', { beat: 1.2 });
      await S.you('React', 3);
      await S.zen('zen-duet-again');
    },
  },
  {
    n: 2, hook: 'Name this interval before the Zen Master does.',
    film: 'Say your answer out loud during the countdown',
    lines: ['zen-duet-listen', 'zen-duet-tritone'],
    async run(S) {
      await S.zen('zen-duet-listen');
      S.zenWatch();
      S.kb('B3', 'D5');
      await S.notes(['C4', 'F#4'], { gap: 0.9, keep: true });
      await S.chord(['C4', 'F#4'], { len: 1.4 });
      await S.ask({ choices: ['Perfect 4th', 'Tritone', 'Perfect 5th', 'Minor 6th'], answer: 'Tritone', reveal: 'C to F♯: three whole tones. The tritone.', think: 4 });
      S.reset();
      await S.zen('zen-duet-tritone');
    },
  },
  {
    n: 3, hook: 'My students’ excuses vs the Zen Master.',
    film: 'Say each excuse when “🎤 You” shows, as convincingly as you can',
    lines: ['zen-duet-metronome', 'zen-duet-creativity', 'zen-duet-ear', 'zen-duet-tomorrow'],
    async run(S) {
      const rounds = [
        ['“I practise every day.”', 'zen-duet-metronome'],
        ['“Music theory kills creativity.”', 'zen-duet-creativity'],
        ['“I play by ear.”', 'zen-duet-ear'],
        ['“I’ll learn my scales tomorrow.”', 'zen-duet-tomorrow'],
      ];
      for (const [excuse, reply] of rounds) {
        await S.you(excuse, 3);
        await S.zen(reply, { after: 0.8, beat: 0.9 });
      }
    },
  },
  {
    n: 4, hook: 'The Zen Master rates my major scale.',
    film: 'Play along on your keyboard (or mime it); look caught out at the B♭',
    lines: ['zen-duet-scale', 'zen-wrong-06', 'zen-duet-again', 'zen-pass-1'],
    async run(S) {
      await S.zen('zen-duet-scale');
      S.kb('C4', 'C5');
      S.cap('C major. Probably.');
      await S.scale(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'Bb4', 'C5'], { gap: 0.5, steps: ['T', 'T', 'S', 'T', 'T', 'S', 'T'] });
      S.mark('Bb4', 'lh');
      S.tag('B♭? The 7th note should be B.');
      await S.zen('zen-wrong-06', { beat: 1.2 });
      S.reset();
      await S.zen('zen-duet-again');
      S.kb('C4', 'C5');
      S.cap('C major. Definitely.');
      await S.scale(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'], { gap: 0.5 });
      S.tag('T T S T T T S');
      await S.zen('zen-pass-1');
    },
  },
  {
    n: 5, hook: 'I tried the Zen Master’s first gate. It went well. Then it didn’t.',
    film: 'Answer the first one right; on the second, say “Major third!” with total confidence',
    lines: ['zen-gate-1', 'zen-wrong-05', 'zen-duet-gate'],
    async run(S) {
      await S.zen('zen-gate-1');
      S.zenWatch();
      S.kb('G3', 'G4');
      S.cap('Question 1 of 5');
      await S.notes(['C4', 'E4'], { gap: 0.8, keep: true });
      await S.chord(['C4', 'E4'], { len: 1.2 });
      await S.ask({ choices: ['Major 3rd', 'Minor 3rd'], answer: 'Major 3rd', reveal: 'C to E: 4 semitones.', think: 3 });
      S.reset();
      S.kb('G3', 'G4');
      S.cap('Question 2 of 5');
      await S.notes(['A3', 'C4'], { gap: 0.8, keep: true });
      await S.chord(['A3', 'C4'], { len: 1.2 });
      await S.ask({ choices: ['Major 3rd', 'Minor 3rd'], answer: 'Minor 3rd', reveal: 'A to C: 3 semitones.', think: 3 });
      S.reset();
      await S.zen('zen-wrong-05', { beat: 1.2 });
      await S.zen('zen-duet-gate');
    },
  },
  {
    n: 6, hook: 'The Zen Master explains music theory in ten seconds.',
    film: 'Nod slowly, then say “That’s… actually the whole course.”',
    lines: ['zen-duet-ten', 'zen-duet-fewer'],
    async run(S) {
      await S.zen('zen-duet-ten', { after: 0.8 });
      await S.you('“That’s… actually the whole course.”', 3);
      await S.zen('zen-duet-fewer', { beat: 1 });
    },
  },
  {
    n: 7, hook: 'Finish all 13 lessons. Someone is waiting.',
    film: 'No need to be on camera: let him speak. Or look over your shoulder at the end',
    lines: ['zen-duet-who', 'zen-course'], end: 'learn',
    async run(S) {
      S.cap('Lesson 13 of 13: complete.');
      await S.wait(2);
      S.cap('');
      await S.zen('zen-duet-who', { after: 0.8 });
      await S.zen('zen-course');
    },
  },
];

// ---------- "Did you get it?": a quick question, your catchphrase, and his answer ----------

const GOT_IT = [
  {
    hook: 'Perfect 5th or perfect 4th? Did you get it?', line: 'zen-duet-gotit-1',
    async q(S) {
      S.kb('B3', 'A4');
      await S.notes(['C4', 'G4'], { gap: 0.8, keep: true });
      await S.chord(['C4', 'G4'], { len: 1.2 });
      await S.ask({ choices: ['Perfect 4th', 'Perfect 5th'], answer: 'Perfect 5th', reveal: 'C to G: 7 semitones.', think: 3 });
    },
  },
  {
    hook: 'Major or minor? Did you get it?', line: 'zen-duet-gotit-2', beat: 1.2,
    async q(S) {
      S.kb('G3', 'F5');
      await S.chord(['A3', 'C4', 'E4'], { len: 1.6 });
      await S.ask({ choices: ['Major', 'Minor'], answer: 'Minor', reveal: 'A C E: A minor. A minor 3rd at the bottom.', think: 3 });
    },
  },
  {
    hook: 'How many semitones in a tone? Did you get it?', line: 'zen-duet-gotit-3', beat: 1.2,
    async q(S) {
      S.kb('B3', 'F4');
      await S.notes(['C4', 'C#4', 'D4'], { gap: 0.7, keep: true });
      await S.ask({ choices: ['1', '2', '3'], answer: '2', reveal: 'C to D: two semitones make a tone.', think: 3 });
    },
  },
  {
    hook: 'Which note wants to go home? Did you get it?', line: 'zen-duet-gotit-4',
    async q(S) {
      S.kb('C4', 'C5');
      await S.notes(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], { gap: 0.45, keep: true });
      await S.wait(1);
      await S.ask({ choices: ['A', 'B', 'G'], answer: 'B', reveal: 'B, the leading note: it pulls up to C.', think: 3, after: async () => { await S.notes(['C5'], { gap: 1.2 }); } });
    },
  },
].map((g, i) => ({
  n: 8 + i, hook: g.hook, lines: [g.line],
  film: 'Say “Did you get it?” to camera when “🎤 You” shows; react to his answer',
  async run(S) {
    await g.q(S);
    S.reset();
    await S.you('“Did you get it?”', 2);
    await S.zen(g.line, { beat: g.beat || 0 });
  },
}));

// ---------- Challenges: he tests you. Each comes twice: you win, or you lose. ----------

const CHALLENGES = [
  {
    name: 'name this chord', answer: 'Diminished', wrong: 'B flat sharp… minor-ish',
    intro: 'zen-duet-challenge', lose: ['zen-duet-notanswer', 'zen-duet-lose'],
    async q(S) {
      S.kb('A3', 'G4');
      await S.chord(['B3', 'D4', 'F4'], { len: 1.6 });
      await S.ask({ choices: ['Major', 'Minor', 'Diminished', 'Augmented'], answer: 'Diminished', reveal: 'B D F: two minor 3rds. Diminished.', think: 4 });
    },
  },
  {
    name: 'how many sharps in E major?', answer: '4', wrong: 'Nine',
    intro: 'zen-duet-challenge-2', lose: ['zen-duet-pretend'],
    async q(S) {
      S.cap('How many sharps in E major?');
      await S.ask({ choices: ['2', '3', '4', '5'], answer: '4', reveal: 'F♯ C♯ G♯ D♯', think: 4,
        after: async () => { S.kb('D4', 'F5'); await S.notes(['E4', 'F#4', 'G#4', 'A4', 'B4', 'C#5', 'D#5', 'E5'], { gap: 0.32, keep: true }); } });
    },
  },
  {
    name: 'what comes next?', answer: 'C', wrong: 'Q',
    intro: 'zen-duet-challenge-3', lose: ['zen-duet-q'],
    async q(S) {
      S.kb('C4', 'C5');
      S.cap('What comes next?');
      await S.notes(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], { gap: 0.45, keep: true });
      await S.ask({ choices: ['A', 'C', 'D'], answer: 'C', reveal: 'C: the leading note B goes home.', think: 3, after: async () => { await S.notes(['C5'], { gap: 1.2 }); } });
    },
  },
];
const CHALLENGE_SCENES = CHALLENGES.flatMap((c, i) => [true, false].map((win) => ({
  n: 12 + i * 2 + (win ? 0 : 1),
  hook: `The Zen Master challenged me: ${c.name}`,
  lines: [c.intro, ...(win ? [i % 2 ? 'zen-duet-win-2' : 'zen-duet-win-1'] : c.lose)],
  label: win ? 'you win' : 'you lose',
  film: win
    ? `Answer “${c.answer}” in the countdown, then try not to look pleased`
    : `Answer “${c.wrong}” in the countdown, with total confidence (the more impossible, the better)`,
  async run(S) {
    await S.zen(c.intro);
    await S.you('Ready.', 2);
    S.zenWatch();
    await c.q(S);
    S.reset();
    if (win) { await S.zen(i % 2 ? 'zen-duet-win-2' : 'zen-duet-win-1'); return; }
    await S.you(`“${c.wrong}.”`, 2);
    for (let k = 0; k < c.lose.length; k++) await S.zen(c.lose[k], { beat: k ? 1 : 1.5 });
  },
})));

// ---------- Quick-fire: three questions in a row, he reacts to each and gives his verdict ----------

const QF = [
  { notes: ['C4', 'E4'], choices: ['Major 3rd', 'Minor 3rd'], answer: 'Major 3rd', reveal: 'C to E: 4 semitones.', kb: ['B3', 'F4'] },
  { chord: ['D4', 'F4', 'A4'], choices: ['Major', 'Minor'], answer: 'Minor', reveal: 'D F A: D minor.', kb: ['C4', 'B4'] },
  { notes: ['F4', 'B4'], choices: ['Perfect 4th', 'Tritone'], answer: 'Tritone', reveal: 'F to B: three whole tones.', kb: ['E4', 'C5'] },
];
const QUICK = [true, false].map((perfect) => ({
  n: perfect ? 18 : 19,
  hook: 'Quick-fire with the Zen Master: three questions, no mercy.',
  label: perfect ? 'you get 3 out of 3' : 'you get 2 out of 3',
  lines: ['zen-duet-listen', 'zen-duet-hm', 'zen-wrong-01', perfect ? 'zen-duet-three' : 'zen-duet-two'],
  film: perfect
    ? 'Answer each one out loud in the countdown, all right'
    : 'Answer the first two right; on the last one say “Perfect 4th!”',
  async run(S) {
    await S.zen('zen-duet-listen');
    for (let i = 0; i < QF.length; i++) {
      const q = QF[i];
      S.zenWatch();
      S.cap(`Question ${i + 1} of 3`);
      S.kb(...q.kb);
      if (q.chord) await S.chord(q.chord, { len: 1.5 });
      else { await S.notes(q.notes, { gap: 0.75, keep: true }); await S.chord(q.notes, { len: 1.2 }); }
      await S.ask({ choices: q.choices, answer: q.answer, reveal: q.reveal, think: 3 });
      S.reset();
      const missed = !perfect && i === 2;
      await S.zen(missed ? 'zen-wrong-01' : 'zen-duet-hm', { beat: missed ? 1 : 0, after: 0.3 });
    }
    await S.zen(perfect ? 'zen-duet-three' : 'zen-duet-two', { beat: perfect ? 0.8 : 1.4 });
  },
}));

// ---------- The other way round: you challenge him ----------

const REVERSE = [
  {
    n: 20, hook: 'I tried to challenge the Zen Master. Bad idea.',
    lines: ['zen-duet-easy', 'zen-duet-piano'],
    film: 'Ask both questions when “🎤 You” shows, a bit smug; play C♯ on your keyboard after the second if you like',
    async run(S) {
      await S.you('“What’s the relative minor of C major?”', 3);
      await S.zen('zen-duet-easy', { beat: 0.4, after: 0.8 });
      await S.you('“Fine. What’s the 5th of F♯ major?”', 3);
      S.kb('F#4', 'D5');
      await S.notes(['F#4', 'G#4', 'A#4', 'B4', 'C#5'], { gap: 0.35, keep: true });
      S.reset();
      await S.zen('zen-duet-piano', { beat: 1.2 });
    },
  },
  {
    n: 21, hook: 'I tried to trick the Zen Master with a listening test.',
    lines: ['zen-duet-same', 'zen-duet-adorable'],
    film: 'Ask “Which one is higher?” with a straight face',
    async run(S) {
      await S.you('“Which one is higher?”', 2);
      S.kb('C4', 'C5');
      S.cap('Note 1 … note 2');
      await S.notes(['G4', null, 'G4'], { gap: 0.9, labels: false });
      S.reset();
      await S.zen('zen-duet-same', { beat: 1.4, after: 0.6 });
      await S.zen('zen-duet-adorable', { beat: 1 });
    },
  },
];

// ---------- Koans: confusing, a little sweet, and completely right ----------

const KOANS = [
  {
    n: 22, hook: 'I asked the Zen Master one question. Now I’m more confused.',
    lines: ['zen-duet-esharp', 'zen-duet-real'],
    film: 'Ask, then look lost; ask the follow-up slowly',
    async run(S) {
      await S.you('“Is E♯ a real note?”', 2);
      S.kb('C4', 'C5');
      S.mark('F4', 'rh', 'E♯ = F');
      await S.notes(['F4'], { gap: 1, keep: true, labels: 'E♯ = F' });
      await S.zen('zen-duet-esharp', { beat: 0.6, after: 0.6 });
      S.reset();
      await S.you('“So… it IS real?”', 2);
      await S.zen('zen-duet-real', { beat: 1.4 });
    },
  },
  {
    n: 23, hook: 'Is an octave the same note? The Zen Master explains.',
    lines: ['zen-duet-octave', 'zen-duet-yes'],
    film: 'Ask, nod along, then ask “Yes or no?” looking desperate',
    async run(S) {
      await S.you('“C and the next C up: same note?”', 2);
      S.kb('B3', 'D5');
      await S.notes(['C4', 'C5'], { gap: 0.9, keep: true });
      await S.chord(['C4', 'C5'], { len: 1.3 });
      S.reset();
      await S.zen('zen-duet-octave', { beat: 0.8, after: 0.6 });
      await S.you('“…Yes or no?”', 2);
      await S.zen('zen-duet-yes', { beat: 1.6 });
    },
  },
  {
    n: 24, hook: 'The Zen Master reviewed my playing.',
    lines: ['zen-duet-rest'],
    film: 'Look proud of your playing; then, slowly, less proud',
    async run(S) {
      S.cap('My best playing');
      S.kb('C4', 'C5');
      await S.notes(['C4', 'E4', 'G4', 'F#4', 'G4', null, 'E4', 'D#4', 'C4'], { gap: 0.4, labels: false });
      S.reset();
      await S.zen('zen-duet-rest', { beat: 1.6 });
    },
  },
  {
    n: 25, hook: 'B♯ doesn’t exist. Right?',
    lines: ['zen-duet-bsharp'],
    film: 'Say “B sharp doesn’t exist, right?” with total confidence',
    async run(S) {
      await S.you('“B♯ doesn’t exist, right?”', 2);
      S.kb('A3', 'D4');
      await S.notes(['C4'], { gap: 1, keep: true, labels: 'B♯ = C' });
      S.reset();
      await S.zen('zen-duet-bsharp', { beat: 1.2 });
    },
  },
];

LIST.push(...GOT_IT, ...CHALLENGE_SCENES, ...QUICK, ...REVERSE, ...KOANS);

// ---------- Christmas: 12 Days of Zen Master, one a day from 14 to 25 December ----------

const XMAS = [
  {
    n: 1, post: '14 Dec', hook: 'What does the Zen Master want for Christmas?',
    film: 'Christmas jumper, very cheerful; then stumped',
    lines: ['zen-xmas-silence', 'zen-xmas-wrong'],
    async run(S) {
      await S.you('“What do you want for Christmas?”', 3);
      await S.zen('zen-xmas-silence', { beat: 0.8, after: 0.6 });
      await S.you('“That’s… not a present.”', 2);
      await S.zen('zen-xmas-wrong', { beat: 1 });
    },
  },
  {
    n: 2, post: '15 Dec', hook: 'I got the Zen Master a present.',
    film: 'Hold up a wrapped box; when he names it, open it slowly: a metronome (or the app on your phone)',
    lines: ['zen-xmas-metronome', 'zen-xmas-same'],
    async run(S) {
      await S.you('“I got you something!”', 3);
      await S.zen('zen-xmas-metronome', { beat: 1.2, after: 0.6 });
      await S.you('“…How did you know?”', 2);
      await S.zen('zen-xmas-same', { beat: 0.8 });
    },
  },
  {
    n: 3, post: '16 Dec', hook: 'My “Jingle Bells” chords vs the Zen Master.',
    film: 'Play along on your keyboard, proud; then less proud',
    lines: ['zen-duet-play', 'zen-xmas-pub', 'zen-xmas-works'],
    async run(S) {
      await S.zen('zen-duet-play');
      S.zenWatch();
      S.cap('My “Jingle Bells” chords');
      const mel = seq(JINGLE);
      S.rollSetup(mel);
      await S.rollPlay(mel, { bpm: 150, keepRoll: false, chords: JINGLE_CHORDS(LOW.I, LOW.IV, LOW.V) });
      S.reset();
      await S.you('“Three chords. Pretty good, right?”', 3);
      await S.zen('zen-xmas-pub', { beat: 0.8, after: 0.6 });
      await S.you('“So… it’s bad?”', 2);
      await S.zen('zen-xmas-works', { beat: 1 });
      S.tag('I – IV – V: the three main chords of the key');
      await S.wait(2);
    },
  },
  {
    n: 4, post: '17 Dec', hook: 'Santa’s bringing me a bigger piano.',
    film: 'Say your answer in the countdown; look a little ashamed at “about fifteen”',
    lines: ['zen-xmas-keys', 'zen-xmas-88', 'zen-xmas-start'],
    async run(S) {
      await S.you('“Santa’s bringing me a piano with more keys.”', 3);
      await S.zen('zen-xmas-keys', { beat: 0.8 });
      S.zenWatch();
      S.cap('How many keys on a piano?');
      await S.ask({ choices: ['76', '88', '100', '108'], answer: '88', reveal: '88: 52 white, 36 black.', think: 4 });
      S.reset();
      await S.zen('zen-xmas-88', { after: 0.6 });
      await S.you('“…About fifteen.”', 2);
      await S.zen('zen-xmas-start', { beat: 1.2 });
    },
  },
  {
    n: 5, post: '18 Dec', hook: 'Who will be Christmas number one?',
    film: 'Hold your phone as if checking the charts, very excited',
    lines: ['zen-xmas-one', 'zen-xmas-home'],
    async run(S) {
      await S.you('“Who’ll be Christmas number one this year?”', 3);
      await S.zen('zen-xmas-one', { beat: 0.8, after: 0.6 });
      await S.you('“…Which song?”', 2);
      await S.zen('zen-xmas-home', { after: 0.4 });
      S.kb('F2', 'C5');
      S.cap('V … then home');
      await S.prog([['G · V', G], ['C · I', C]], { gap: 1.4 });
      S.tag('Chord I, the tonic: home');
      await S.wait(2);
    },
  },
  {
    n: 6, post: '19 Dec', hook: 'Fa la la la la. The Zen Master is not impressed.',
    film: 'Sing the “Fa la la” line with full Christmas spirit (you sing it; the scene doesn’t play it)',
    lines: ['zen-xmas-fa', 'zen-xmas-singing'],
    async run(S) {
      await S.you('Sing: “Fa la la la la, la la la la!”', 4);
      S.kb('C4', 'C5');
      await S.zen('zen-xmas-fa', { beat: 1.2, after: 0.2 });
      S.cap('do re mi FA so LA ti do');
      await S.notes(['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'], { gap: 0.4, labels: ['do', 're', 'mi', 'fa', 'so', 'la', 'ti', 'do'] });
      S.mark(['F4', 'A4'], 'rh', ['fa', 'la']);
      await S.wait(1);
      S.reset();
      await S.you('“…So?”', 2);
      await S.zen('zen-xmas-singing', { beat: 1 });
    },
  },
  {
    n: 7, post: '20 Dec', hook: 'Sprouts are the tritone of Christmas dinner.',
    film: 'A sprout on a fork: grimace at the tense chord, relax at the resolution',
    lines: ['zen-xmas-tritone', 'zen-xmas-tension', 'zen-xmas-pudding'],
    async run(S) {
      await S.you('“Why do we even have sprouts at Christmas?”', 3);
      await S.zen('zen-xmas-tritone', { beat: 0.8, after: 0.3 });
      S.kb('A3', 'F4');
      S.cap('The tritone: B and F');
      await S.notes(['B3', 'F4'], { gap: 0.8, keep: true });
      await S.chord(['B3', 'F4'], { len: 1.6 });
      await S.zen('zen-xmas-tension', { after: 0.3 });
      S.cap('Then…');
      S.clearKb();
      await S.chord(['B3', 'F4'], { len: 1.2 });
      S.clearKb();
      await S.chord(['C4', 'E4'], { len: 1.8 });
      S.tag('B up to C, F down to E');
      await S.zen('zen-xmas-pudding', { beat: 0.6 });
    },
  },
  {
    n: 8, post: '21 Dec', hook: 'The Zen Master reviews my “Carol of the Bells”.',
    film: 'Play the 4-note pattern on piano, very seriously, in the second gap; then defend yourself',
    lines: ['zen-xmas-four', 'zen-xmas-excuses'],
    async run(S) {
      await S.you('“I’ve been practising ‘Carol of the Bells’ since November.”', 3);
      await S.you('Play the 4 notes. Very seriously.', 6);
      await S.zen('zen-xmas-four', { beat: 1.2, after: 0.6 });
      await S.you('“It’s harder than it looks!”', 2);
      await S.zen('zen-xmas-excuses', { beat: 0.8 });
    },
  },
  {
    n: 9, post: '22 Dec', hook: '12 days of Christmas. 12 notes in an octave. Coincidence?',
    film: 'Ask it as if it were a great discovery; then deflate',
    lines: ['zen-duet-yes', 'zen-xmas-partridge'],
    async run(S) {
      await S.you('“Twelve days of Christmas. Twelve notes in an octave. Coincidence?”', 4);
      S.kb('C4', 'B4');
      S.cap('12 days. 12 notes.');
      await S.notes(['C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4'], { gap: 0.3, keep: true });
      await S.zen('zen-duet-yes', { beat: 1.4, after: 0.6 });
      S.reset();
      await S.you('“…Just yes?”', 2);
      await S.zen('zen-xmas-partridge', { beat: 0.6 });
      S.tag('12 semitones in an octave');
      await S.wait(2);
    },
  },
  {
    n: 10, post: '23 Dec', hook: 'Ho ho ho. The Zen Master has notes.',
    film: 'Santa hat, a big belly laugh: three “ho”s on one note',
    lines: ['zen-xmas-hoho', 'zen-xmas-interval'],
    async run(S) {
      await S.you('“Ho ho ho!”', 3);
      S.kb('C4', 'C5');
      S.cap('Ho · ho · ho');
      await S.notes(['G4', 'G4', 'G4'], { gap: 0.6 });
      await S.zen('zen-xmas-hoho', { beat: 1, after: 0.6 });
      S.reset();
      await S.you('“It’s a laugh!”', 2);
      await S.zen('zen-xmas-interval', { beat: 0.8, after: 0.3 });
      S.kb('C4', 'C5');
      S.cap('Next year');
      await S.notes(['G4', 'E4'], { gap: 0.8, keep: true });
      S.tag('Ho… ho: a minor 3rd');
      await S.wait(2);
    },
  },
  {
    n: 11, post: '24 Dec', hook: 'Nine Lessons and Carols? The Zen Master has thirteen.',
    film: 'Ask warmly, as if about the carol service; then look caught out', end: 'learn',
    lines: ['zen-xmas-nine', 'zen-xmas-sing'],
    async run(S) {
      await S.you('“Are you listening to Nine Lessons and Carols?”', 3);
      await S.zen('zen-xmas-nine', { beat: 0.6, after: 0.6 });
      await S.you('“And the carols?”', 2);
      S.cap('13 lessons. Free.');
      await S.zen('zen-xmas-sing', { beat: 0.8 });
      await S.wait(1);
    },
  },
  {
    n: 12, post: '25 Dec', hook: 'Merry Christmas from the Zen Master.',
    film: 'Wish him Merry Christmas, warmly; wait through the silence; then “…That’s it?”',
    lines: ['zen-xmas-silent', 'zen-xmas-perfect'],
    async run(S) {
      await S.you('“Merry Christmas, Zen Master! Any last wisdom?”', 3);
      await S.zen('zen-xmas-silent', { beat: 0.8 });
      S.cap('(silence)');
      await S.wait(3);
      S.cap('');
      await S.you('“…That’s it?”', 2);
      await S.zen('zen-xmas-perfect', { beat: 1.2 });
    },
  },
].map((s) => Object.assign(s, { group: 'Zen Master: Christmas', id: `zen-xmas-${s.n}` }));

export const SCENES = [...LIST, ...XMAS].map((s) => Object.assign({ end: 'zen' }, s, {
  group: s.group || 'Zen Master duets', slot: 'Special', id: s.id || `zen-${s.n}`,
  hook: s.hook, note: `${s.post ? `Post: ${s.post}. ` : ''}${s.label ? `This version: ${s.label}. ` : ''}Film: ${s.film}.`,
}));
