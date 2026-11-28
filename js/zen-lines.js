// Everything the Zen Master says, one line per recording: [file name, words on screen, how to say it (optional)].
// The third part is only for the recording, e.g. CAPITALS for a stressed word or extra full stops for a clipped beat.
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
  ["zen-wrong-02", "Hmm. No.", "Hmm. ... No."],
  ["zen-wrong-03", "Still more to learn. Much more.", "Still more to learn. MUCH more."],
  ["zen-wrong-04", "You heard with your eyes.", "You heard... with your EYES."],
  ["zen-wrong-05", "A minor third. A major mistake.", "A minor third. A MAJOR mistake."],
  ["zen-wrong-06", "The leading note leads. You wandered off.", "The leading note LEADS. You... wandered off."],
  ["zen-wrong-07", "Silence would have been more correct.", "Silence. Would have been. More correct."],
  ["zen-wrong-08", "The fifth is perfect. You are not. Yet.", "The fifth is perfect. You are not. ... Yet."],
  ["zen-wrong-09", "Even the metronome is disappointed.", "Even the METRONOME. Is disappointed."],
  ["zen-wrong-10", "The tritone lives in you. Sit with it.", "The tritone lives in you. Sit. With it."],
  ["zen-wrong-11", "Your ears are open. Your mind is on holiday.", "Your ears are open. Your mind... is on HOLIDAY."],
  ["zen-wrong-12", "Empty your cup. Then come back.", "Empty your cup. THEN come back."],
  ["zen-wrong-13", "Fall seven times. Spell it right the eighth.", "Fall seven times. Spell it RIGHT... the eighth."],
  ["zen-wrong-14", "That answer has no home. Go back to the tonic.", "That answer has no home. Go back. To the tonic."],
  ["zen-wrong-15", "The river does not hurry. You should have.", "The river does not hurry. YOU should have."],
  ["zen-wrong-16", "Wrong. But wrong with conviction. That is something.", "Wrong. But wrong with CONVICTION. That is... something."],
  ["zen-pass-1", "Good. Do not smile yet.", "Good. ... Do NOT smile yet."],
  ["zen-pass-2", "The gate opens. Breathe."],
  ["zen-pass-3", "Acceptable. The next gate is heavier.", "Acceptable. ... The next gate is HEAVIER."],
  ["zen-won", "There is nothing left for me to teach you. Go. Teach someone else."],

  ["zen-lesson-01", "Tones and semitones. Half a step forward. Do not get excited.", "Tones and semitones. ... HALF a step forward. Do not get excited."],
  ["zen-lesson-02", "Twelve names, over and over. You can find middle C without a map now.", "Twelve names. Over and over. ... You can find middle C. Without a map. Now."],
  ["zen-lesson-03", "You can measure the distance between two notes. The distance between you and mastery is larger.", "You can measure the distance between two notes. ... The distance between you and mastery. Is LARGER."],
  ["zen-lesson-04", "Seven steps of the major scale. You climbed them. Do not look down.", "Seven steps. Of the major scale. You climbed them. ... Do NOT look down."],
  ["zen-lesson-05", "The minor scale. Now your sadness has a key signature.", "The minor scale. ... Now your sadness has a key signature."],
  ["zen-lesson-06", "One sound, two names. The note knows who it is. Do you?", "One sound. Two names. The note knows who it is. ... Do YOU?"],
  ["zen-lesson-07", "Three notes, stacked in thirds. You call it a chord. I call it a start.", "Three notes. Stacked in thirds. You call it a chord. ... I call it a START."],
  ["zen-lesson-08", "A seventh on top. More colour, more tension. You will get used to both.", "A seventh on top. More colour. More tension. ... You will get used to BOTH."],
  ["zen-lesson-09", "Every note of the scale has its chord. Every student has their limits. We will find yours.", "Every note of the scale has its chord. Every student has their limits. ... We will find YOURS."],
  ["zen-lesson-10", "Now you can count. Most drummers never get this far.", "Now you can count. ... Most drummers never get this far."],
  ["zen-lesson-11", "Every chord falls towards home. So will you. Eventually.", "Every chord falls towards home. So will you. ... Eventually."],
  ["zen-lesson-12", "Turn a chord upside down and it is still itself. Remember that when you fall.", "Turn a chord upside down. It is still itself. ... Remember that. When you fall."],
  ["zen-lesson-13", "You changed key and did not get lost. Rare. Do not waste it.", "You changed key. And did not get lost. ... Rare. Do not waste it."],
  ["zen-module-1", "The foundations are laid. A foundation is not a house. Now, we build chords.", "The foundations are laid. ... A foundation is NOT a house. Now. We build chords."],
  ["zen-module-2", "You can build chords. Bricks are not music. Next, we make them move.", "You can build chords. ... Bricks are not music. Next. We make them MOVE."],
  ["zen-module-3", "Time, gravity, change. You have the tools. Whether you have the ears, the gates will tell.", "Time. Gravity. Change. You have the tools. ... Whether you have the EARS. The gates will tell."],
  ["zen-course", "Every lesson is finished. The gates are open. I am waiting.", "Every lesson. Is finished. ... The gates are open. I am WAITING."]
];
