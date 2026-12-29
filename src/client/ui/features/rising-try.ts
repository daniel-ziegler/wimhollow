// Only for ?test=rising: a button for each thing that the old puzzle does.
import type { Rising } from '../../../rules/features/rising-try';
import type { App } from './screen';
import './rising-try.css';

const ALL: readonly (readonly [what: Rising, name: string])[] = [['under', 'Rise under me'], ['beside', 'Rise next to me'], ['mice', 'Wake the mice'], ['solve', 'Solve it']];
export function risingButtons(app: App) {
  const row = document.createElement('div');
  row.id = 'rising';
  for (const [what, name] of ALL) {
    const go = document.createElement('button');
    go.type = 'button'; go.textContent = name;
    go.addEventListener('click', () => { go.blur(); app.ask('testing', { rising: what }); });
    row.append(go);
  }
  document.body.classList.add('rising-try');
  document.getElementById('hud')!.append(row);
}
