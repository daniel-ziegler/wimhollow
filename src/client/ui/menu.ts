// The small menu that Escape opens once nothing else is left to close: sound and how close the world is. Phones have a small round button for it below the map.
// It holds nothing else on purpose. The world goes on behind it, and you can still walk.
import { DEV, side } from './features/screen';
import { hiddenSwitch } from './dev-mode';
import { kept } from './pane';
import './menu.css';

/** What it turns on and off, and what it moves. Whoever has the sounds and the view gives them. */
interface Ways {
  sound: { readonly on: boolean; toggle(): void } | null;
  /** at: how close now, where 1 is as the game begins. by: above 1 for closer. */
  zoom: { at(): number; by(factor: number): void } | null;
}
const STEP = 1.15, KEPT = 'zoom';
const COG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';

export class Menu {
  readonly ways: Ways = { sound: null, zoom: null };
  private readonly box = document.createElement('div');
  private readonly way = document.createElement('button');
  private readonly draws: (() => void)[] = [];

  /** Puts it on the screen. turned: dev mode was switched by pressing the title seven times. */
  begin(turned: (on: boolean) => void) {
    const { box, way } = this, card = document.createElement('section'), title = document.createElement('h2'), shut = document.createElement('button');
    box.id = 'menu'; box.hidden = true;
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Menu');
    title.textContent = 'Menu'; hiddenSwitch(title, DEV, turned);
    shut.type = way.type = 'button'; shut.className = 'shut'; shut.textContent = '×'; shut.setAttribute('aria-label', 'Close the menu');
    shut.addEventListener('click', () => this.show(false));
    card.append(title, shut);
    const { sound, zoom } = this.ways;
    if (sound) this.row(card, 'Sound', [['Off', () => { if (sound.on) sound.toggle(); }, () => !sound.on], ['On', () => { if (!sound.on) sound.toggle(); }, () => sound.on]]);
    if (zoom) {
      const says = document.createElement('output'), by = (factor: number) => { zoom.by(factor); kept.write(KEPT, zoom.at()); };
      const row = this.row(card, 'Zoom', [['−', () => by(1 / STEP), null, 'Further away'], ['+', () => by(STEP), null, 'Closer']]);
      row.insertBefore(says, row.lastElementChild);
      this.draws.push(() => { says.textContent = `${Math.round(zoom.at() * 100)}%`; });
      box.addEventListener('wheel', e => { by(Math.exp(-e.deltaY * 0.0012)); this.draw(); }, { passive: true });
    }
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
  /** How close this browser wants the world, if somebody chose that here. */
  get zoomed(): number | null { return kept.read<number>(KEPT); }

  private draw() { for (const draw of this.draws) draw(); }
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
