// The Zen Master appears when a student finishes a lesson: a few words (and his voice) for the lesson,
// for the module when that lesson completes it, or for the whole course when it was the last one.
// The lines are zen-lesson-NN, zen-module-N and zen-course in zen-lines.js.

import { COURSE, courseLessons, lessonNeighbours, lessonProgress } from './course.js?v=202612011331';
import { h } from './util.js?v=202612011331';
import { MASTER_SVG, WORDS, preload, setVoiceOn, speak, voiceOn } from './zen-voice.js?v=202612011331';

const finished = (l) => lessonProgress(l).done >= l.exercises.length;

/** What the Master says once `lesson` is finished: the line, and where to go next. */
function momentFor(lesson) {
  const lessonNo = Number((lesson.id.match(/^mt-(\d+)/) || [])[1]);
  const lessonLine = lessonNo ? `zen-lesson-${String(lessonNo).padStart(2, '0')}` : null;
  const mi = COURSE.modules.findIndex((m) => m.lessons.includes(lesson.id));
  if (mi < 0) return null;
  const all = courseLessons();
  const left = all.filter((l) => l.id !== lesson.id && !finished(l));
  const moduleDone = COURSE.modules[mi].lessons.every((id) => id === lesson.id || all.find((l) => l.id === id && finished(l)));
  if (!left.length) return { line: 'zen-course', go: { href: 'zen.html', text: 'Face the Zen Master' }, title: `${COURSE.title}: every lesson finished` };
  const next = lessonNeighbours(lesson.id).next;
  const nextOpen = (next && !finished(next) ? next : null) || left[0];
  const go = { href: `lesson.html?lesson=${encodeURIComponent(nextOpen.id)}`, text: `Next: ${nextOpen.title}` };
  if (moduleDone) return { line: `zen-module-${mi + 1}`, go, title: `Module ${mi + 1} complete: ${COURSE.modules[mi].title}` };
  return lessonLine && WORDS.has(lessonLine) ? { line: lessonLine, go } : null;
}

/** On opening a lesson: fetch the lines he might say at its end, so his voice starts at once. */
export function prepareMoment(lesson) {
  if (finished(lesson)) return;
  const lessonNo = Number((lesson.id.match(/^mt-(\d+)/) || [])[1]);
  const mi = COURSE.modules.findIndex((m) => m.lessons.includes(lesson.id));
  const ids = [lessonNo ? `zen-lesson-${String(lessonNo).padStart(2, '0')}` : '', mi >= 0 ? `zen-module-${mi + 1}` : '', 'zen-course'];
  // Wait a little: the lesson's own video and sounds come first.
  setTimeout(() => preload(ids.filter(Boolean)), 4000);
}

/** Call when `lesson` has just become finished. Shows the Master in the corner and lets him speak. */
export function masterMoment(lesson) {
  const m = momentFor(lesson);
  if (!m) return;
  const text = WORDS.get(m.line) || '';
  document.querySelectorAll('.zen-pop').forEach((el) => el.remove());
  const figure = h('div', { class: 'zen-master', 'aria-hidden': 'true' });
  figure.innerHTML = MASTER_SVG;
  const stop = () => figure.classList.remove('speaking');
  const talk = () => {
    figure.classList.add('speaking');
    if (voiceOn()) speak(m.line, stop); else setTimeout(stop, 400 + text.length * 45);
  };
  const voice = h('input', { type: 'checkbox' });
  voice.checked = voiceOn();
  voice.addEventListener('change', () => { setVoiceOn(voice.checked); if (voice.checked) talk(); });
  const pop = h('aside', { class: 'zen-pop', role: 'status', 'aria-live': 'polite' },
    figure,
    h('div', { class: 'zen-pop-body' },
      h('div', { class: 'zen-pop-head' },
        h('strong', {}, m.title || 'The Zen Master'),
        h('button', { type: 'button', class: 'msg-del', 'aria-label': 'Close', onclick: () => { stop(); pop.remove(); } }, '✕')),
      h('blockquote', { class: 'zen-words in' }, text),
      h('div', { class: 'row wrap' },
        h('a', { class: 'btn primary small', href: m.go.href }, m.go.text),
        h('label', { class: 'toggle small' }, voice, ' Voice'))));
  document.body.append(pop);
  setTimeout(() => pop.classList.add('show'), 20);
  // After the XP and badge banners have had their moment.
  setTimeout(talk, 900);
}
