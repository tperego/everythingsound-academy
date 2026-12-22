// Sandbox: the whole app with nothing locked. Several named pieces, saved in this browser.

import { projectToMidi } from './midi.js?v=202612221003';
import { newProject, normalizeProject } from './project.js?v=202612221003';
import { copyText, downloadBytes, h, pack, slug, store, toast, uid, unpack } from './util.js?v=202612221003';
import { Workspace } from './workspace.js?v=202612221003';
import { deletePiece, listPieces, myProfile, renderAccountWidget, savePiece } from './auth.js?v=202612221003';
import { mountSoundButton } from './sound.js?v=202612221003';
import {} from './visits.js?v=202612221003'; // counts the visit, without cookies

mountSoundButton();

const $ = (sel) => document.querySelector(sel);
const KEY = 'es.sandbox.pieces';
const CUR = 'es.sandbox.current';

let pieces = store.get(KEY, []).filter((x) => x && x.id).map((x) => ({ ...x, project: normalizeProject(x.project) }));
let current = null;
let cleared = null; // the piece as it was before Clear all

const ws = new Workspace($('#workspace'), {
  letters: true,
  wheel: 'beside',
  onChange: (p) => {
    if (!current) return;
    // Once you start writing again, Undo clear would throw that away: it turns back into Clear all.
    if (cleared && (p.chords.some(Boolean) || p.melody.length || (p.form || []).length)) resetClear();
    current.project = p;
    current.updatedAt = new Date().toISOString();
    save();
  },
});

// Signed in: pieces are also saved to the account (a second after the last change).
let online = false;
let sharedOpened = null;
let uploadTimer = null;
function save() {
  if (!store.set(KEY, pieces)) toast('Could not save: this browser’s storage is full or blocked.');
  if (current) store.set(CUR, current.id);
  if (online && current) {
    clearTimeout(uploadTimer);
    const piece = current;
    uploadTimer = setTimeout(() => savePiece(piece).catch((err) => toast(`Not saved online: ${err.message}`)), 1000);
  }
}

async function goOnline() {
  renderAccountWidget($('#account-widget'));
  const me = await myProfile();
  if (!me) return;
  const remote = await listPieces();
  if (!remote) return;
  // Merge: the newer version of each piece wins; pieces only on this device are uploaded.
  const byId = new Map(pieces.map((x) => [x.id, x]));
  for (const r of remote) {
    const local = byId.get(r.id);
    const rp = { id: r.id, title: r.title, updatedAt: r.updated_at, project: normalizeProject(r.project) };
    if (!local || (r.updated_at || '') > (local.updatedAt || '')) byId.set(r.id, rp);
  }
  const remoteIds = new Set(remote.map((r) => r.id));
  pieces = [...byId.values()].filter((x) => remoteIds.has(x.id) || x.project.chords.some(Boolean) || x.project.melody.length);
  if (!pieces.length) pieces.push(blankPiece());
  online = true;
  for (const x of pieces) if (!remoteIds.has(x.id)) savePiece(x).catch(() => {});
  $('#save-where').textContent = `Your pieces are saved to your account (${me.full_name || me.email}), so they are there on any computer.`;
  open(sharedOpened && byId.has(sharedOpened) ? sharedOpened : pieces.find((x) => x.id === current?.id) ? current.id : pieces[0].id);
}

function blankPiece(title = 'Untitled piece') {
  return { id: uid(), title, updatedAt: new Date().toISOString(), project: newProject({ key: 'C', mode: 'major', bpm: 90, bars: 8 }) };
}

function open(id) {
  if (current?.id !== id) resetClear();
  current = pieces.find((x) => x.id === id) || pieces[0];
  ws.setProject(current.project, { title: current.title });
  $('#piece-title').value = current.title;
  renderList();
  save();
}

function renderList() {
  const sorted = [...pieces].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  $('#piece-list').replaceChildren(...sorted.map((x) => h('option', { value: x.id, selected: x.id === current?.id }, x.title || 'Untitled piece')));
}

$('#piece-list').addEventListener('change', (e) => open(e.target.value));

$('#piece-title').addEventListener('input', (e) => {
  current.title = e.target.value.trim() || 'Untitled piece';
  ws.title = current.title;
  save();
  renderList();
});

$('#new-btn').addEventListener('click', () => {
  const p = blankPiece(`Piece ${pieces.length + 1}`);
  pieces.push(p);
  open(p.id);
  $('#piece-title').select();
});

$('#dup-btn').addEventListener('click', () => {
  const p = { ...blankPiece(`${current.title} (copy)`), project: ws.getProject() };
  pieces.push(p);
  open(p.id);
  toast('Duplicated. You are now editing the copy.');
});

// Clear all: an empty grid in the same key, tempo and length. Undo brings it back (until you open another piece).
$('#clear-btn').addEventListener('click', () => {
  const btn = $('#clear-btn');
  if (cleared && cleared.id === current.id) {
    ws.update(cleared.project, { rebuild: true });
    cleared = null;
    btn.textContent = 'Clear all';
    toast('Brought it back.');
    return;
  }
  const p = ws.getProject();
  if (!p.chords.some(Boolean) && !p.melody.length && !(p.form || []).length) { toast('This piece is already empty.'); return; }
  if (!confirm(`Clear every chord, melody note and form letter in “${current.title}”?`)) return;
  cleared = { id: current.id, project: p };
  ws.update({ ...p, chords: p.chords.map(() => null), melody: [], form: [] }, { rebuild: true });
  btn.textContent = '↶ Undo clear';
  toast('Cleared. Press “Undo clear” to bring it back.');
});
function resetClear() { cleared = null; $('#clear-btn').textContent = 'Clear all'; }

$('#del-btn').addEventListener('click', () => {
  if (!confirm(`Delete “${current.title}”? This can’t be undone.`)) return;
  if (online) deletePiece(current.id).catch(() => {});
  pieces = pieces.filter((x) => x.id !== current.id);
  if (!pieces.length) pieces.push(blankPiece());
  open(pieces[0].id);
  toast('Piece deleted.');
});

document.querySelectorAll('[data-export]').forEach((btn) => btn.addEventListener('click', () => {
  const which = btn.dataset.export;
  const bytes = projectToMidi(ws.getProject(), { name: current.title, only: which === 'all' ? null : which });
  downloadBytes(bytes, `${slug(current.title)}-${which}.mid`, 'audio/midi');
}));

$('#share-btn').addEventListener('click', async () => {
  const url = new URL('sandbox.html', location.href);
  url.search = new URLSearchParams({ p: await pack({ title: current.title, project: ws.getProject() }) }).toString();
  const ok = await copyText(url.href);
  $('#share-status').replaceChildren(
    ok ? 'Link copied.' : 'Copy this link:',
    h('input', { class: 'linkbox', readonly: true, value: url.href, onfocus: (e) => e.target.select() }));
});

// Start: open a shared piece as a new copy, or the last piece, or a blank one.
(async () => {
  const shared = new URLSearchParams(location.search).get('p');
  if (shared) {
    try {
      const data = await unpack(shared);
      const p = { ...blankPiece(String(data.title || 'Shared piece').slice(0, 80)), project: normalizeProject(data.project) };
      pieces.push(p);
      history.replaceState(null, '', 'sandbox.html');
      open(p.id);
      toast('Opened a shared piece as a new copy in your Sandbox.');
      sharedOpened = p.id;
      return;
    } catch (err) {
      toast('That share link could not be opened: ' + (err.message || err));
    }
  }
  if (!pieces.length) pieces.push(blankPiece());
  open(store.get(CUR) || pieces[0].id);
})().then(() => goOnline()).catch(() => {});
