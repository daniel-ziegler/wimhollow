// The words that show while people cut wood. All of it is in #chopping, over the world and under every window.
import type { Rarity } from '../../rules/chopping';
import { foundLabel } from '../ui/find-rank';
import './chopping.css';

const el = (kind: string, name = '', text = '') => { const e = document.createElement(kind); if (name) e.className = name; e.textContent = text; return e; };
const within = (x: number, half: number) => Math.min(innerWidth - half, Math.max(half, x));
interface Spot { x: number; y: number }

export class Panel {
  readonly root = el('div');
  private readonly dim = el('div', 'dim'); private readonly struck = el('div', 'struck'); private readonly found = el('div', 'found'); private readonly how = el('p', 'how');
  private struckAt = 0; private told = 0;
  constructor() { this.root.id = 'chopping'; this.found.setAttribute('role', 'status'); this.how.hidden = true; this.root.append(this.dim, this.struck, this.how, this.found); }

  /** What a blow was like, over the place where it landed. */
  hit(word: string, look: 'perfect' | 'good' | 'miss', under: string, at: Spot) {
    const { struck } = this;
    struck.replaceChildren(word, ...(under ? [el('small', '', under)] : [])); struck.className = `struck ${look}`; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${within(at.x, 80)}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now();
  }
  /** It bounced off: what this takes. Longer to be read than the word for a blow. */
  tooHard(needs: string, at: Spot) {
    const { struck } = this;
    struck.replaceChildren('Too hard', el('small', '', `Needs ${needs}`)); struck.className = 'struck miss'; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${within(at.x, 100)}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now() + 1000;
  }
  /** What fell out of a friend's tree, for this long. */
  tell(name: string, over: string, look: Rarity, at: Spot, stays: number, under: string) {
    const { found } = this;
    found.innerHTML = foundLabel(look, over); found.append(el('span', 'name', name), el('small', 'also', under)); found.className = 'found find'; found.dataset.rank = look; void found.offsetWidth; found.classList.add('shows');
    found.style.left = `${within(at.x, found.offsetWidth / 2 + 8)}px`; found.style.top = `${Math.max(150, at.y)}px`; this.told = performance.now() + stays;
  }
  /** It goes at once, for whoever begins to work. */
  untell() { if (this.told) { this.found.classList.remove('shows'); this.told = 0; } }
  /** The world steps back for something epic or legendary. */
  dims(at: Spot | null) { this.dim.classList.toggle('shows', !!at); if (at) { this.dim.style.setProperty('--x', `${at.x}px`); this.dim.style.setProperty('--y', `${at.y}px`); } }
  /** How to do it, for whoever hasn't yet. */
  explain(text: string | null) { this.how.hidden = !text; if (text && this.how.textContent !== text) this.how.textContent = text; }
  frame(now: number) {
    if (this.struckAt && now - this.struckAt > 650) { this.struck.classList.remove('shows'); this.struckAt = 0; }
    if (this.told && now > this.told) { this.found.classList.remove('shows'); this.told = 0; }
  }
}
