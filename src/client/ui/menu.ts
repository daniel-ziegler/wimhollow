// The small menu that Escape opens once nothing else is left to close: sound, how close the world is, how large the interface is, and how finely the picture is drawn. Phones have a small round button for it below the map.
// It holds nothing else on purpose. The world goes on behind it, and you can still walk.
import { DEV, side } from './features/screen';
import { hiddenSwitch } from './dev-mode';
import { kept } from './pane';
import type { Pick } from '../quality';
import './menu.css';

/** What it turns on and off, and what it moves. Whoever has the sounds and the view gives them. */
interface Ways {
  sound: { readonly on: boolean; toggle(): void } | null;
  /** at: how close now, where 1 is as the game begins. by: above 1 for closer. */
  zoom: { at(): number; by(factor: number): void } | null;
  quality: { pick: Pick } | null;
}
const STEP = 1.15, KEPT = 'zoom';
/** The size of everything that lies over the world, in percent. public/still.js sets it before the page shows. */
const SIZE = { kept: 'size', least: 70, most: 130, step: 10 };
/** Small screens have room for less: a phone for hardly more than 100. still.js counts the same way. */
const mostHere = () => Math.min(SIZE.most, Math.max(100, Math.floor(Math.min(innerWidth * 0.046, innerHeight * 0.024) / 1.6) * SIZE.step));
const sizeNow = () => { const size = kept.read<number>(SIZE.kept); return Math.min(mostHere(), typeof size === 'number' && size >= SIZE.least ? size : 100); };
const setSize = () => document.documentElement.style.setProperty('--ui', String(sizeNow() / 100));
function resize(to: number) {
  kept.write(SIZE.kept, Math.min(mostHere(), Math.max(SIZE.least, to)));
  // Windows and the map work out their places again too.
  dispatchEvent(new Event('resize'));
}
const COG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';

export class Menu {
  readonly ways: Ways = { sound: null, zoom: null, quality: null };
  private readonly box = document.createElement('div');
  private readonly way = document.createElement('button');
  private readonly draws: (() => void)[] = [];

  /** Puts it on the screen. turned: dev mode was switched by pressing the title seven times. */
  begin(turned: (on: boolean) => void) {
    const { box, way } = this, card = document.createElement('section'), title = document.createElement('h2'), shut = document.createElement('button');
    addEventListener('resize', () => { setSize(); this.draw(); }, true); setSize();
    box.id = 'menu'; box.hidden = true;
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Menu');
    title.textContent = 'Menu'; hiddenSwitch(title, DEV, turned);
    shut.type = way.type = 'button'; shut.className = 'shut'; shut.textContent = '×'; shut.setAttribute('aria-label', 'Close the menu');
    shut.addEventListener('click', () => this.show(false));
    card.append(title, shut);
    const { sound, zoom, quality } = this.ways;
    if (sound) this.row(card, 'Sound', [['Off', () => { if (sound.on) sound.toggle(); }, () => !sound.on], ['On', () => { if (!sound.on) sound.toggle(); }, () => sound.on]]);
    if (zoom) {
      const by = (factor: number) => { zoom.by(factor); kept.write(KEPT, zoom.at()); };
      this.steps(card, 'Zoom', () => `${Math.round(zoom.at() * 100)}%`, ['Further away', 'Closer'], way => by(STEP ** way));
      box.addEventListener('wheel', e => { by(Math.exp(-e.deltaY * 0.0012)); this.draw(); }, { passive: true });
    }
    this.steps(card, 'Interface size', () => `${sizeNow()}%`, ['Smaller', 'Larger'], way => resize(sizeNow() + way * SIZE.step));
    if (quality) this.row(card, 'Picture', ([['Low', 'low'], ['Normal', 'normal'], ['Auto', 'auto']] as const).map(([text, pick]) => [text, () => { quality.pick = pick; }, () => quality.pick === pick]));
    box.append(card);
    box.addEventListener('click', e => { if (e.target === box) this.show(false); });
    way.id = 'menu-way'; way.innerHTML = COG; way.setAttribute('aria-label', 'Menu');
    way.addEventListener('click', () => { this.show(true); way.blur(); });
    document.getElementById('hud')!.append(box);
    const map = document.getElementById('map');
    if (map) map.after(way); else side().prepend(way);
  }

  get open() { return !this.box.hidden; }
  show(open: boolean) { this.box.hidden = !open; if (open) this.draw(); }
  /** A window such as the bag opened or closed. Only an interface above 100% has to know. */
  covered(by: boolean) { document.documentElement.classList.toggle('paned', by && sizeNow() > 100); }
  /** How close this browser wants the world, if somebody chose that here. */
  get zoomed(): number | null { return kept.read<number>(KEPT); }

  private draw() { for (const draw of this.draws) draw(); }
  /** A row with − and + around what it is now. */
  private steps(card: HTMLElement, name: string, now: () => string, [less, more]: readonly [string, string], go: (way: 1 | -1) => void) {
    const says = document.createElement('output'), row = this.row(card, name, [['−', () => go(-1), null, less], ['+', () => go(1), null, more]]);
    row.insertBefore(says, row.lastElementChild);
    this.draws.push(() => { says.textContent = now(); });
  }
  private row(card: HTMLElement, name: string, picks: readonly (readonly [text: string, act: () => void, on: (() => boolean) | null, label?: string])[]) {
    const row = document.createElement('div'), all = document.createElement('div');
    row.className = 'row'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', name); row.append(Object.assign(document.createElement('span'), { textContent: name }), all);
    for (const [text, act, on, label] of picks) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; if (label) b.setAttribute('aria-label', label);
      b.addEventListener('click', () => { act(); b.blur(); this.draw(); });
      if (on) this.draws.push(() => b.setAttribute('aria-pressed', String(on())));
      all.append(b);
    }
    card.append(row);
    return all;
  }
}
export const menu = new Menu();
