// The words of a carved stone in plain letters, for whoever can't read the runes. Whoever turns it on has it on at every stone from then on, in this browser.
import { kept } from './pane';
import './plain-words.css';

const KEPT = 'plain-words', all = new Set<() => void>();
let on = kept.read(KEPT) === true;
const turn = () => { on = !on; kept.write(KEPT, on); for (const draw of all) draw(); };

/** One button and the card that it opens, both hidden until `show`. */
export function plainWords() {
  const button = document.createElement('button'), card = document.createElement('p');
  let says = '';
  const draw = () => { button.hidden = !says; card.hidden = !says || !on; card.textContent = says; button.textContent = on ? 'Hide text' : 'Plain text'; };
  button.type = 'button'; button.className = 'plain-words'; card.className = 'plain-card'; card.setAttribute('role', 'status');
  button.addEventListener('click', () => { turn(); button.blur(); });
  all.add(draw); draw();
  return { button, card, show(text: string) { if (text !== says) { says = text; draw(); } }, hide() { if (says) { says = ''; draw(); } } };
}
