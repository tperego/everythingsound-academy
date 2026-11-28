// Everything the Zen Master says, one line per recording: [file name, words].
// tools/zen-voices.py reads this file to make audio/zen/<file name>.mp3 with ElevenLabs, and js/zen.js
// plays those files (falling back to the browser's own voice for any line without one).
// If you change a line here, make its recording again: python3 tools/zen-voices.py --only <file name> --force
// Keep this list valid JSON between the brackets (double quotes, no trailing comma): the script reads it as JSON.

export const LINES = [
  ["zen-intro", "Four gates. Five questions each. One mistake, and the gate closes."],
  ["zen-locked", "The cup is not yet full. Finish every lesson. Then come."],
  ["zen-gate-1", "First, the ear. Listen as if it were the last sound you will ever hear."],
  ["zen-gate-2", "Second, the names. A note with the wrong name is a stranger in its own house."],
  ["zen-gate-3", "Third, harmony. Every chord has a home. Do you know yours?"],
  ["zen-gate-4", "Last, gravity. Everything falls. Learn where."],
  ["zen-wrong-01", "No."],
  ["zen-wrong-02", "Hmm. No."],
  ["zen-wrong-03", "Still more to learn. Much more."],
  ["zen-wrong-04", "You heard with your eyes."],
  ["zen-wrong-05", "A minor third. A major mistake."],
  ["zen-wrong-06", "The leading note leads. You wandered off."],
  ["zen-wrong-07", "Silence would have been more correct."],
  ["zen-wrong-08", "The fifth is perfect. You are not. Yet."],
  ["zen-wrong-09", "Even the metronome is disappointed."],
  ["zen-wrong-10", "The tritone lives in you. Sit with it."],
  ["zen-wrong-11", "Your ears are open. Your mind is on holiday."],
  ["zen-wrong-12", "Empty your cup. Then come back."],
  ["zen-wrong-13", "Fall seven times. Spell it right the eighth."],
  ["zen-wrong-14", "That answer has no home. Go back to the tonic."],
  ["zen-wrong-15", "The river does not hurry. You should have."],
  ["zen-wrong-16", "Wrong. But wrong with conviction. That is something."],
  ["zen-pass-1", "Good. Do not smile yet."],
  ["zen-pass-2", "The gate opens. Breathe."],
  ["zen-pass-3", "Acceptable. The next gate is heavier."],
  ["zen-won", "There is nothing left for me to teach you. Go. Teach someone else."]
];
