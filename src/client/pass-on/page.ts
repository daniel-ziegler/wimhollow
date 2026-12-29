// The small window at the prototype that lets a test copy send comments here (client/ui/note-pass-on.ts). Copies older than the note pass hand over a whole comment instead.
// It listens only to test copies of this same game, and the server still wants this browser's pass, so no other website gets a pass or a comment in.
import { NOTE_PASS_PATH, NOTES_PATH, prototypeOf, type Note } from '../../rules/notes';
import { enter } from '../connection';
import { mine } from '../ui/mine';
import type { FromPage, WantsPass } from '../ui/note-pass-on';

const opener = window.opener as Window | null, say = document.getElementById('say')!, form = document.getElementById('enter') as HTMLFormElement, code = document.getElementById('code') as HTMLInputElement;
let note: Note | WantsPass | null = null, from = '';
/** Whether an address is a test copy that belongs to this prototype. */
const isCopy = (origin: string) => { const { protocol, hostname } = new URL(origin); return protocol === 'https:' && prototypeOf(hostname) === location.hostname; };
const tell = (what: FromPage) => opener?.postMessage(what, from);

async function send() {
  form.hidden = true;
  try {
    const pass = 'wants' in note!, answer = pass ? await fetch(`${NOTE_PASS_PATH}?for=${encodeURIComponent(from)}`, { method: 'POST' }) : await fetch(NOTES_PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...note as Note, about: { ...(note as Note).about, copy: new URL(from).hostname.split('.')[0] }, mine: mine() }) });
    if (answer.ok && pass) { tell({ passOn: 'pass', pass: ((await answer.json()) as { pass: string }).pass, mine: mine() }); return; }
    if (answer.ok) { tell({ passOn: 'sent', id: ((await answer.json()) as { id: number }).id }); return; }
    if (answer.status === 401) { tell({ passOn: 'code' }); say.textContent = 'Enter the family code once, then your comment goes out.'; form.hidden = false; code.focus(); return; }
    tell({ passOn: 'failed', why: answer.status === 429 ? 'That was a lot at once. Try again in a minute.' : 'The prototype didn’t take it. Your note is still here, so try again or copy it.' });
  } catch { tell({ passOn: 'failed', why: 'No connection right now. Your note is still here, so try again or copy it.' }); }
}
form.addEventListener('submit', e => {
  e.preventDefault();
  void enter(code.value).then(state => { code.value = ''; if (state === 'inside') void send(); else say.textContent = 'That isn’t the family code.'; }, () => { say.textContent = 'No connection right now. Try again.'; });
});
window.addEventListener('message', (e: MessageEvent<Note | WantsPass>) => {
  if (note || !opener || e.source !== opener || !isCopy(e.origin)) return;
  note = e.data; from = e.origin; void send();
});
if (opener) opener.postMessage({ passOn: 'ready' } satisfies FromPage, '*'); else say.textContent = 'Nothing to send. This page only passes on comments from test copies.';
