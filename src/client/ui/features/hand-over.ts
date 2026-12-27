// The two buttons under the sliders of the pages for trying things: copy a link that opens the same again, or send it to Claude right away, as a comment (docs/notes.md).
import { canSend, sendSetup } from '../setup';

/** linkOf: from the first / on. words: what somebody moved, one line for each. */
export function handOver(linkOf: () => string, words: () => string[]): HTMLElement {
  const both = document.createElement('div'); both.className = 'copy';
  const button = (label: string, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { act(b); b.blur(); }); both.append(b); return b; };
  const says = (b: HTMLButtonElement, text: string) => { const label = b.dataset.label ??= b.textContent!; b.textContent = text; setTimeout(() => { b.textContent = label; }, 2500); };
  button('Copy this setup', b => {
    const text = `${location.origin}${linkOf()}`, by = () => { prompt('Copy this link', text); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => says(b, 'Copied'), by); else by();
  });
  const send = button('Send to Claude', b => {
    const moved = words(); b.disabled = true;
    void sendSetup(moved.length ? `I like these settings:\n${moved.join('\n')}` : 'I like this setup, with all sliders as in the game.').then(arrived => { b.disabled = false; if (arrived) says(b, 'Sent'); });
  });
  send.title = 'Sends your gear, your enemies and every slider you moved';
  // Where comments can't be sent, there is nothing to press.
  setTimeout(() => { send.hidden = !canSend(); });
  return both;
}
