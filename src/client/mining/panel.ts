// The buttons and counts of the page for trying to mine.
import './mining.css';
import type { Find } from './mining';
import { PICKS, type PickName } from './picks';

export type Way = 'crack' | 'beat' | 'big';
export type Luck = 0 | 2 | 5;
const coarse = matchMedia('(pointer: coarse)').matches, press = coarse ? 'Tap' : 'Click';
const WAYS: Record<Way, { name: string; says: string }> = {
  crack: { name: 'Follow the crack', says: `${press} the glint. The crack runs on.` },
  beat: { name: 'Keep the beat', says: `${press} each time the ring closes.` },
  big: { name: 'One big blow', says: 'Hold, then let go as the ring closes.' },
};
const QUICK: Record<Way, string> = { crack: 'Only want the ore? Hold anywhere on the rock.', beat: 'Only want the ore? Just hold.', big: `Only want the ore? ${press} quickly.` };
const COUNTS = [['stone', 'Stone'], ['amber', 'Amber'], ['iron_nugget', 'Iron'], ['dawnsilver', 'Dawnsilver'], ['starlit', 'Starlit']] as const;

interface Calls { way(way: Way): void; pick(pick: PickName): void; luck(luck: Luck): void; sound(on: boolean): void; wake(): void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export class Panel {
  private readonly has = new Map<string, { count: number; value: HTMLElement; row: HTMLElement }>();
  private readonly mines: Record<Way, { count: number; label: HTMLElement }>;
  private readonly tabs = new Map<Way, HTMLButtonElement>();
  private readonly says = el('p', 'says'); private readonly quick = el('p', 'quick');
  private readonly found = el('p', 'found');
  private way: Way = 'crack'; private told = 0;

  constructor(private readonly calls: Calls) {
    document.body.classList.add('mining');
    const root = el('div'), top = el('div', 'ways'), foot = el('div', 'foot'), bag = el('div', 'bag');
    root.id = 'mining'; top.setAttribute('role', 'group'); top.setAttribute('aria-label', 'Way to mine');
    this.mines = {} as Panel['mines'];
    (Object.keys(WAYS) as Way[]).forEach(way => {
      const b = el('button'), label = el('small', '', 'no rocks yet');
      b.type = 'button'; b.id = `way-${way}`; b.append(el('span', '', WAYS[way].name), label); b.addEventListener('click', () => { this.choose(way); b.blur(); });
      this.mines[way] = { count: 0, label }; this.tabs.set(way, b); top.append(b);
    });
    const pick = this.choices('Pickaxe', (Object.keys(PICKS) as PickName[]).map(p => [p, PICKS[p].name] as const), 'stone', p => calls.pick(p));
    const luck = this.choices('Clovers of luck', [['0', '0'], ['2', '2'], ['5', '5']] as const, '0', n => calls.luck(Number(n) as Luck));
    const sound = el('button', 'sound', 'Sound on'); sound.type = 'button'; sound.id = 'mining-sound';
    sound.addEventListener('click', () => { const on = sound.textContent !== 'Sound on'; sound.textContent = on ? 'Sound on' : 'Sound off'; calls.sound(on); sound.blur(); });
    foot.append(pick, luck, sound);
    for (const [id, name] of COUNTS) { const row = el('span', id), value = el('b', '', '0'); row.append(value, name); row.hidden = id !== 'stone'; bag.append(row); this.has.set(id, { count: 0, value, row }); }
    this.found.setAttribute('role', 'status');
    const head = el('div', 'head'); head.append(top, this.says, this.quick);
    root.append(head, bag, foot, this.found); document.body.append(root);
    this.choose('crack');
  }
  private choices<T extends string>(name: string, all: readonly (readonly [T, string])[], first: T, call: (choice: T) => void) {
    const box = el('div', 'choice'), row = el('div'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
    for (const [id, text] of all) { const b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-pressed', String(id === first)); b.addEventListener('click', () => { for (const o of row.children) o.setAttribute('aria-pressed', String(o === b)); call(id); b.blur(); }); row.append(b); }
    box.append(el('span', '', name), row);
    return box;
  }
  choose(way: Way) {
    this.way = way;
    for (const [w, b] of this.tabs) b.setAttribute('aria-pressed', String(w === way));
    this.says.textContent = WAYS[way].says; this.quick.textContent = QUICK[way]; this.quick.hidden = this.mines[way].count > 3;
    this.calls.way(way);
  }
  mined(way: Way, _ore: Find, _good: boolean, star: boolean) {
    const m = this.mines[way]; m.count++; m.label.textContent = `${m.count} ${m.count === 1 ? 'rock' : 'rocks'}`;
    if (way === this.way && m.count > 3) this.quick.hidden = true;
    if (star) this.add('starlit');
  }
  private add(id: string) { const h = this.has.get(id); if (!h) return; h.count++; h.value.textContent = String(h.count); h.row.hidden = false; h.row.classList.remove('up'); void h.row.offsetWidth; h.row.classList.add('up'); }
  got(item: Find, _star: boolean) { this.add(item); }
  tell(text: string, look: string, at: { x: number; y: number }) {
    this.found.textContent = text; this.found.className = `found ${look}`; void this.found.offsetWidth; this.found.classList.add('shows');
    this.found.style.left = `${Math.min(innerWidth - 90, Math.max(90, at.x))}px`; this.found.style.top = `${Math.max(190, at.y)}px`;
    this.told = performance.now();
  }
  frame(now: number) { if (this.told && now - this.told > 1500) { this.found.classList.remove('shows'); this.told = 0; } }
}
