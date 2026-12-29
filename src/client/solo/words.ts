// What a player sees when their own world can't be saved or opened.
import './solo.css';
import '../ui/lost.css';

let note: HTMLElement | null = null;
/** Stays until it is called with null. */
export function warn(text: string | null) {
  if (text === null) { note?.remove(); note = null; return; }
  if (!note) { note = document.createElement('p'); note.id = 'unsaved'; note.setAttribute('role', 'alert'); document.body.append(note); }
  if (note.textContent !== text) note.textContent = text;
}

export interface Way { label: string; go(): void }
/** Covers the world, with what happened and what to do now. */
export function cover(title: string, lines: string[], ways: Way[]) {
  document.getElementById('solo-over')?.remove();
  const over = document.createElement('div'), box = document.createElement('section'), head = document.createElement('h2');
  over.id = 'solo-over'; box.setAttribute('role', 'alert'); head.textContent = title;
  box.append(head, ...lines.map(line => { const p = document.createElement('p'); p.textContent = line; return p; }), ...ways.map(({ label, go }) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { over.remove(); go(); });
    return b;
  }));
  // Keys here are not for the game behind it.
  over.addEventListener('keydown', e => e.stopPropagation());
  over.append(box); document.body.append(over);
  box.querySelector('button')?.focus();
}
