// The foot of a side of the pages for trying things. Once a slider was moved it says how many, and sends them to Claude (docs/notes.md), puts them back, or copies a link that opens the same again.
import { TRY } from '../../address';
import { keptHere } from '../pane';
import { canSend, copiesInstead, onCopyInstead, sendSetup } from '../setup';
import { putBack, type Slider } from './feel-knobs';
import './hand-over.css';

export interface Handed {
  /** From the first / on. */
  linkOf(): string;
  /** Every slider that isn't at the game's own value. */
  moved(): Slider[];
  /** Everything that was changed, one line for each. */
  words(): string[];
  /** After all were put back. */
  changed(): void;
}
/** What was sent last, so that it still says so after the page changed to a newer version. */
const SENT = TRY.includes('show=craft') ? 'craft-sent' : 'feel-sent';

export function handOver({ linkOf, moved, words, changed }: Handed): { element: HTMLElement; /** Something may have been moved. */ again(): void } {
  const element = document.createElement('form'), says = document.createElement('strong'), text = document.createElement('input');
  const button = (label: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  let sent = keptHere.read<string>(SENT), busy = false;
  const what = () => words().join('\n');
  const send = button('Send to Claude', () => void go()); send.className = 'send'; send.title = 'Sends every slider you moved, with your gear and enemies';
  const back = button('Reset', () => { putBack(moved()); changed(); again(); }); back.title = 'Puts every slider back to how it is in the game';
  const copy = button('Copy link', () => {
    const link = `${location.origin}${linkOf()}`, by = () => { prompt('Copy this link', link); };
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy link'; }, 2500); }, by); else by();
  });
  copy.className = 'small'; copy.title = 'A link that opens this setup again';
  element.className = 'hand-over'; element.hidden = true;
  text.type = 'text'; text.maxLength = 300; text.placeholder = 'Say something with it, if you like'; text.setAttribute('aria-label', text.placeholder);
  text.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') text.blur(); });
  element.addEventListener('submit', e => { e.preventDefault(); text.blur(); void go(); });
  async function go() {
    if (busy || !canSend()) return;
    const now = what(), said = text.value.trim();
    busy = true; again();
    const arrived = await sendSetup([said || 'I like these settings:', now].join('\n')).catch(() => false);
    busy = false;
    if (arrived) { sent = now; keptHere.write(SENT, sent); text.value = ''; }
    again();
  }
  function again() {
    const n = moved().length, now = what(), there = !!now && sent === now;
    element.hidden = !now;
    if (!now) return;
    // Such as another material, which has no slider.
    const much = n ? `${n} ${n === 1 ? 'slider' : 'sliders'}` : 'Your setup';
    says.textContent = there ? `${copiesInstead() ? 'Copied, now paste it into the chat' : 'Sent to Claude'}: ${much[0]!.toLowerCase()}${much.slice(1)}` : `${much} changed`; back.hidden = !n;
    // Where comments can't be sent, there is nothing to press.
    send.hidden = there || !canSend(); text.hidden = send.hidden; send.disabled = busy; send.textContent = copiesInstead() ? 'Copy for Claude' : busy ? 'Sending' : 'Send to Claude';
    element.classList.toggle('sent', there);
  }
  const top = document.createElement('div'), row = document.createElement('div'); top.className = 'top'; row.className = 'row';
  top.append(says, copy); row.append(send, back); element.append(top, text, row);
  // Sending is ready a moment after the page's own parts.
  setTimeout(again); onCopyInstead(again);
  return { element, again };
}
