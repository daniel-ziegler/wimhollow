// The first thing on a page made with "SHOW=raid npm run try": one button that builds a small base and starts the raid.
import './raid-try.css';
import type { App } from './screen';
import { hands } from '../../hands';

const FIRST = 'A small base with two plants and a full chest is built for you. The raid comes 8 seconds later.';
const TEXT = {
  first: ['Defend a base', FIRST, 'Start the raid'],
  won: ['Your base is safe!', 'You beat all three waves.', 'Play again'],
  lost: ['The raiders won this time', 'You get a new base when you try again.', 'Try again'],
  off: ['Defend a base', FIRST, 'Start the raid'],
} as const;

/** Returns what shows the button. */
export function raidButton(app: App): (why: keyof typeof TEXT) => void {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
  const card = make('div'), title = make('strong'), text = make('p'), start = make('button'), keys = make('small'), skip = make('button', 'Just look around');
  card.id = 'raid-try'; card.hidden = true;
  hands.follow(() => { keys.textContent = hands.touch ? 'Tap to walk. Tap an enemy or hold Punch to hit it. Dash gets you out of the way.' : 'Walk with W, A, S and D. Hold the mouse button to punch. Space dashes.'; });
  start.type = skip.type = 'button'; start.className = 'go';
  start.addEventListener('click', () => { card.hidden = true; app.ask('testing', { raid: true }); start.blur(); });
  skip.addEventListener('click', () => { card.hidden = true; skip.blur(); });
  card.append(title, text, start, keys, skip);
  document.getElementById('hud')!.append(card);
  return why => { [title.textContent, text.textContent, start.textContent] = TEXT[why]; card.hidden = false; };
}
