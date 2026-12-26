// Only for a page made with "SHOW=gardens npm run try": a button for each of the spare boards.
import { MORE_GARDENS } from '../../../rules/features/more-gardens';
import type { App } from './screen';
import './gardens-try.css';

export function gardenButtons(app: App) {
  const row = document.createElement('div');
  row.id = 'more-gardens';
  let count = 0;
  const buttons = MORE_GARDENS.map(({ id, small, board }, i) => {
    const go = document.createElement('button'), parts = [board.tunnel && 'mole tunnel', board.hogs && 'thistlehogs'].filter(Boolean).join(' and ');
    go.type = 'button'; go.textContent = small ? 'Warm-up' : String(++count);
    go.title = parts || 'as in the game now'; go.ariaLabel = `${go.textContent}, ${go.title}`;
    for (const [has, name] of [[board.tunnel, 'tunnel'], [board.hogs, 'hogs']] as const) if (has) { const dot = document.createElement('i'); dot.className = name; go.append(dot); }
    go.addEventListener('click', () => { go.blur(); mark(i); app.ask('testing', { garden: id }); });
    row.append(go);
    return go;
  });
  const mark = (now: number) => buttons.forEach((b, i) => b.classList.toggle('now', i === now));
  mark(0);
  document.getElementById('hud')!.append(row);
}
