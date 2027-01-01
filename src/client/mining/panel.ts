// The words and the ring of stamina that show while people mine. All of it is in #mining, over the world and under every window.
import type { Quality } from '../../rules/mining';
import { foundLabel } from '../ui/find-rank';
import './mining.css';

const WORDS: Record<Quality, string> = { perfect: 'Perfect!', good: 'Good', early: 'Too early', late: 'Too late' };
const el = (kind: string, name = '', text = '') => { const e = document.createElement(kind); if (name) e.className = name; e.textContent = text; return e; };
const within = (x: number, half: number) => Math.min(innerWidth - half, Math.max(half, x));
interface Spot { x: number; y: number }

export class Panel {
  readonly root = el('div');
  private readonly dim = el('div', 'dim'); private readonly breath = el('div', 'breath'); private readonly struck = el('div', 'struck'); private readonly found = el('div', 'found'); private readonly how = el('p', 'how');
  private struckAt = 0; private told = 0;
  constructor() { this.root.id = 'mining'; this.found.setAttribute('role', 'status'); this.how.hidden = true; this.root.append(this.dim, this.breath, this.struck, this.how, this.found); }

  /** What a blow was like, over the place where it landed. */
  hit(quality: Quality, under: string, at: Spot) {
    const { struck } = this;
    struck.replaceChildren(WORDS[quality], ...(under ? [el('small', '', under)] : [])); struck.className = `struck ${quality}`; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${within(at.x, 70)}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now();
  }
  /** It bounced off: what this takes, and what comes before that. Longer to be read than the word for a blow. */
  tooHard(needs: string, first: string | null, at: Spot) {
    const { struck } = this;
    struck.replaceChildren('Too hard', el('small', '', `Needs ${needs}`), ...(first ? [el('small', '', `Craft ${first} first`)] : [])); struck.className = 'struck chipped'; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${within(at.x, 100)}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now() + (first ? 1800 : 1000);
  }
  /** Too many bad blows: what came out is in small pieces. */
  chipped(at: Spot) {
    const { struck } = this;
    struck.replaceChildren('Chipped', el('small', '', 'Too many bad blows')); struck.className = 'struck chipped'; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${within(at.x, 80)}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now() + 700;
  }
  /** A friend's rare find, for this long. */
  tell(name: string, over: string, look: 'rare' | 'epic', at: Spot, stays: number, under: string) {
    const { found } = this;
    found.innerHTML = foundLabel(look, over); found.append(el('span', 'name', name), el('small', 'also', under)); found.className = 'found find'; found.dataset.rank = look; void found.offsetWidth; found.classList.add('shows');
    found.style.left = `${within(at.x, found.offsetWidth / 2 + 8)}px`; found.style.top = `${Math.max(150, at.y)}px`; this.told = performance.now() + stays;
  }
  /** The world steps back for something legendary. */
  dims(at: Spot | null) { this.dim.classList.toggle('shows', !!at); if (at) { this.dim.style.setProperty('--x', `${at.x}px`); this.dim.style.setProperty('--y', `${at.y}px`); } }
  /** at: at the player's head on the screen, or null while nobody needs to know. side: 1 to show it to the right of them, away from the rock. */
  stamina(share: number, winded: boolean, at: Spot | null, side: 1 | -1) {
    this.breath.classList.toggle('shows', !!at); this.breath.classList.toggle('winded', winded);
    if (at) { this.breath.style.translate = `${at.x + (side > 0 ? 18 : -44)}px ${at.y - 12}px`; this.breath.style.setProperty('--left', `${Math.round(share * 100)}%`); }
  }
  /** How to do it, for whoever hasn't yet. */
  explain(text: string | null) { this.how.hidden = !text; if (text && this.how.textContent !== text) this.how.textContent = text; }
  frame(now: number) {
    if (this.struckAt && now - this.struckAt > 650) { this.struck.classList.remove('shows'); this.struckAt = 0; }
    if (this.told && now > this.told) { this.found.classList.remove('shows'); this.told = 0; }
  }
}
