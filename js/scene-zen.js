// Zen Master duets (record2.html): the Master on screen, in his recorded voice, with gaps for you.
// Record the screen, then film yourself in the gaps (CapCut side by side, or TikTok's own Duet).
// His words are in zen-lines.js (zen-duet-… and a few of his course lines); make their recordings with
// tools/zen-voices.py. Each scene lists the lines it uses so the page downloads them first.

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
      S.hideZen();
      S.kb('F2', 'C5');
      S.cap('My best four chords');
      for (let i = 0; i < 2; i++) await S.prog([['C · I', C], ['G · V', G], ['Am · vi', AM], ['F · IV', F]], { gap: 1.2 });
      S.reset();
      await S.zen('zen-duet-four');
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
      S.hideZen();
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
        await S.zen(reply, { after: 0.8 });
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
      await S.zen('zen-wrong-06');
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
      S.hideZen();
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
      await S.zen('zen-wrong-05');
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
      await S.zen('zen-duet-fewer');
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
    hook: 'Major or minor? Did you get it?', line: 'zen-duet-gotit-2',
    async q(S) {
      S.kb('G3', 'F5');
      await S.chord(['A3', 'C4', 'E4'], { len: 1.6 });
      await S.ask({ choices: ['Major', 'Minor'], answer: 'Minor', reveal: 'A C E: A minor. A minor 3rd at the bottom.', think: 3 });
    },
  },
  {
    hook: 'How many semitones in a tone? Did you get it?', line: 'zen-duet-gotit-3',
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
    await S.zen(g.line);
  },
}));

// ---------- Challenges: he tests you. Each comes twice: you win, or you lose. ----------

const CHALLENGES = [
  {
    name: 'name this chord', answer: 'Diminished', wrong: 'Minor',
    async q(S) {
      S.kb('A3', 'G4');
      await S.chord(['B3', 'D4', 'F4'], { len: 1.6 });
      await S.ask({ choices: ['Major', 'Minor', 'Diminished', 'Augmented'], answer: 'Diminished', reveal: 'B D F: two minor 3rds. Diminished.', think: 4 });
    },
  },
  {
    name: 'how many sharps in E major?', answer: '4', wrong: '3',
    async q(S) {
      S.cap('How many sharps in E major?');
      await S.ask({ choices: ['2', '3', '4', '5'], answer: '4', reveal: 'F♯ C♯ G♯ D♯', think: 4,
        after: async () => { S.kb('D4', 'F5'); await S.notes(['E4', 'F#4', 'G#4', 'A4', 'B4', 'C#5', 'D#5', 'E5'], { gap: 0.32, keep: true }); } });
    },
  },
  {
    name: 'what comes next?', answer: 'C', wrong: 'A',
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
  lines: ['zen-duet-challenge', win ? (i % 2 ? 'zen-duet-win-2' : 'zen-duet-win-1') : 'zen-duet-lose'],
  label: win ? 'you win' : 'you lose',
  film: win
    ? `Answer “${c.answer}” in the countdown, then try not to look pleased`
    : `Answer “${c.wrong}” in the countdown, with total confidence`,
  async run(S) {
    await S.zen('zen-duet-challenge');
    await S.you('Ready.', 2);
    S.hideZen();
    await c.q(S);
    S.reset();
    await S.zen(win ? (i % 2 ? 'zen-duet-win-2' : 'zen-duet-win-1') : 'zen-duet-lose');
  },
})));

LIST.push(...GOT_IT, ...CHALLENGE_SCENES);

export const SCENES = LIST.map((s) => Object.assign({ end: 'zen' }, s, {
  group: 'Zen Master duets', slot: 'Special', id: `zen-${s.n}`,
  hook: s.hook, note: `${s.label ? `This version: ${s.label}. ` : ''}Film: ${s.film}.`,
}));
