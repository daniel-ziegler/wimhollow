// The goals from the ruin's tablet, at the top right above the recipes you gather for. They come once you have read it, and stay.
import type { GoalsNews } from '../../../rules/features/goals';
import { itemInfo, listItems } from '../../../rules/items';
import './goals.css';
import type { StartScreen } from './screen';

const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.5 4.5 8.5-10"/></svg>';
/** A small standing stone, like the tablet. */
const STONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V9q0-6 7-6t7 6v12Z" fill="#e0cfa9" stroke="#1d1830" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="7.6" r="1.7" fill="#59b3a4"/><path d="M8.4 12.2h7.2M8.4 15h5.4M8.4 17.8h6.6" stroke="#745f60" stroke-width="1.5" stroke-linecap="round"/></svg>';
interface Goal { text: string; done: boolean; count?: string }

export const goals: StartScreen = ({ game }) => {
  const box = document.createElement('section');
  box.id = 'goals'; box.hidden = true;
  box.setAttribute('aria-label', 'Goals');
  document.getElementById('tracks')!.prepend(box);
  let told: GoalsNews = { read: false, won: false }, drawn = '', before: readonly boolean[] | null = null;

  /** Everyone solves the puzzles together. The weapon and the Wartlock are your own. */
  function now(): Goal[] {
    const puzzles = [...game.land.things.values()].filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
    return [
      { text: 'Solve the puzzles', done: puzzles.length > 0 && solved === puzzles.length, count: `${solved}/${puzzles.length}` },
      { text: 'Find or forge a worthy weapon', done: listItems(game.bag).some(([item]) => itemInfo(item).wear === 'weapon') },
      { text: 'Defeat the crusty one', done: told.won },
    ];
  }
  function draw() {
    // While you read the tablet nothing else shows, so they come in once you are back.
    const show = told.read && !document.body.classList.contains('reading'), all = show ? now() : [], text = JSON.stringify(all);
    if (text === drawn) return;
    drawn = text;
    box.hidden = !show;
    // A goal that you reach while it shows gets a moment of its own.
    box.innerHTML = `<h2>${STONE}Goals</h2><ul>${all.map(({ text, done, count }, i) => `<li class="${done ? 'done' : ''} ${done && before?.[i] === false ? 'fresh' : ''}"><i>${done ? TICK : ''}</i><span>${text}${done ? '<em>, done</em>' : ''}</span>${count && !done ? `<b>${count}</b>` : ''}</li>`).join('')}</ul>`;
    before = show ? all.map(goal => goal.done) : null;
  }
  return {
    welcome() { told = { read: false, won: false }; before = null; draw(); },
    news(news) { told = news as GoalsNews; draw(); },
    frame: draw,
  };
};
