// Two pictures drawn in code: the Zen Master inside his four gates (Zen page, course home), and the course as a
// spiral with a dot for each lesson (profile). Everything here is fixed text or numbers, never anything a student typed.

export const GATE_NAMES = ['Sound', 'Names', 'Harmony', 'Gravity'];

export const MASTER_SVG = `<svg viewBox="0 0 160 160" role="img" aria-label="The Zen Master">
  <circle class="zm-aura" cx="80" cy="78" r="70"/>
  <path class="zm-robe" d="M20 150 C 24 104, 50 88, 80 88 C 110 88, 136 104, 140 150 Z"/>
  <path class="zm-robe-fold" d="M80 92 L 66 150 M80 92 L 98 150"/>
  <ellipse class="zm-hands" cx="80" cy="128" rx="20" ry="7"/>
  <circle class="zm-head" cx="80" cy="58" r="26"/>
  <ellipse class="zm-ear" cx="54" cy="60" rx="4" ry="7"/><ellipse class="zm-ear" cx="106" cy="60" rx="4" ry="7"/>
  <path class="zm-brow" d="M62 50 q 8 -6 15 0 M83 50 q 7 -6 15 0"/>
  <path class="zm-brow-long" d="M62 50 q -8 2 -12 12 M98 50 q 8 2 12 12"/>
  <path class="zm-eye" d="M65 58 q 6 4 11 0 M84 58 q 6 4 11 0"/>
  <path class="zm-beard" d="M62 70 C 64 96, 96 96, 98 70 C 92 80, 68 80, 62 70 Z"/>
  <path class="zm-moustache" d="M68 70 q 12 -6 24 0"/>
  <ellipse class="zm-mouth" cx="80" cy="76" rx="4" ry="1"/>
</svg>`;

/** Four rings, from Sound (outside) to Gravity (inside), with the Master at the centre. markRings() lights them. */
export function ringsSvg() {
  const gates = GATE_NAMES.map((g, i) => `<g class="ring ring-${i}"><circle r="${292 - i * 50}"/><text y="${-260 + i * 50}">${g}</text></g>`).join('');
  const master = MASTER_SVG.replace('<svg viewBox="0 0 160 160"', '<svg x="-74" y="-78" width="148" height="148" viewBox="0 0 160 160"');
  return `<svg class="zen-rings" viewBox="-300 -300 600 600">${gates}<circle class="ring-core" r="92"/>${master}</svg>`;
}

/** states: one of '', 'current', 'passed' or 'failed' for each gate. */
export function markRings(root, states) {
  root.querySelectorAll('.ring').forEach((g, i) => {
    for (const s of ['current', 'passed', 'failed']) g.classList.toggle(s, states[i] === s);
  });
}

/** The course as a spiral: one dot a lesson, going round and inwards, twelve to a turn like the notes of an octave.
 *  items: [{ href, title, state: 'done' | 'next' | '' }]; mid: the words in the middle. */
export function spiralSvg(items, mid = '') {
  const at = (k) => {
    const r = 300 * 2 ** (-k / 12);
    const a = ((k * 30 - 90) * Math.PI) / 180;
    return [r * Math.cos(a), r * Math.sin(a), r / 300];
  };
  const line = (to) => {
    const pts = [];
    for (let k = 0; k <= to + 0.01; k += 0.25) pts.push(at(k).slice(0, 2).map((v) => v.toFixed(1)).join(' '));
    return `M${pts.join('L')}`;
  };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let lit = 0; // the lit line runs through the lessons finished without a gap
  while (lit < items.length && items[lit].state === 'done') lit++;
  const dots = items.map((it, i) => {
    const [x, y, s] = at(i);
    return `<a href="${esc(it.href)}" class="sp-dot ${it.state}" aria-label="${esc(`Lesson ${i + 1}: ${it.title}${it.state === 'done' ? ', finished' : ''}`)}"><title>${esc(it.title)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(38 * s).toFixed(1)}"/><text x="${x.toFixed(1)}" y="${(y + 9 * s).toFixed(1)}" style="font-size:${(27 * s).toFixed(1)}px">${i + 1}</text></a>`;
  }).join('');
  return `<svg class="spiral" viewBox="-350 -350 700 700" role="group" aria-label="Your lessons, as a spiral"><path class="sp-arm" d="${line(items.length - 1)}"/>${lit > 1 ? `<path class="sp-arm lit" d="${line(lit - 1)}"/>` : ''}${dots}<text class="sp-mid" y="16">${esc(mid)}</text></svg>`;
}
