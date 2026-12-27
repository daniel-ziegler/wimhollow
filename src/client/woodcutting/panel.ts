// The buttons and counts of the page for trying to cut wood.
import '../mining/mining.css';
import './woodcutting.css';
import { RARITIES, TIERS, TOOLS, type Luck, type Rarity, type ToolName } from './tools';

export type Way = 'beat' | 'hold' | 'swing' | 'free' | 'slash';
export const WAYS: Record<Way, { name: string; says: string; quick: string }> = {
  beat: { name: 'Steady beat', says: 'Press each time the ring closes. The beat never changes.', quick: 'You chop from above and from below in turn, and the notch gets deeper. Every fourth blow is a big one.' },
  hold: { name: 'Easy chop', says: 'Hold, and you chop by yourself. Let go for a big fourth blow.', quick: 'If you keep holding, the big one passes by and you go on chopping.' },
  swing: { name: 'Swipe beat', says: 'Hold and swipe along with the light, down to one side and then the other.', quick: 'It goes through the trunk on every beat.' },
  free: { name: 'Free slash', says: 'Hold and swipe through the trunk any way you like.', quick: 'Two cuts that cross open the notch, as with a real axe. Those hit harder.' },
  slash: { name: 'Line slash', says: 'Hold and swipe along the glowing line, right through the trunk.', quick: 'The lines take turns, so the notch opens from both sides. Stay close to them.' },
};
const COUNTS = [['birch', 'Birch wood'], ['oak', 'Oak wood'], ['redwood', 'Redwood'], ...TIERS.map(r => [r, RARITIES[r].name] as const)] as const;
interface Calls { way(way: Way): void; tool(tool: ToolName): void; luck(luck: Luck): void; next(rarity: Rarity | null): void; sound(on: boolean): void; wake(): void }
interface Spot { x: number; y: number }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export class Panel {
  private readonly has = new Map<string, { count: number; value: HTMLElement; row: HTMLElement }>();
  private readonly tabs = new Map<Way, { button: HTMLButtonElement; label: HTMLElement; count: number }>();
  private readonly says = el('p', 'says'); private readonly quick = el('p', 'quick'); private readonly found = el('p', 'found'); private readonly struck = el('p', 'struck'); private readonly dim = el('div', 'dim');
  private readonly chances = Object.fromEntries(TIERS.map(r => [r, el('small')])) as Record<Rarity, HTMLElement>; private readonly next: HTMLElement[]; private struckAt = 0; private told = 0;
  constructor(private readonly calls: Calls) {
    document.body.classList.add('mining');
    const root = el('div', 'wood'), top = el('div', 'ways'), foot = el('div', 'foot'), bag = el('div', 'bag'), head = el('div', 'head');
    root.id = 'mining'; top.setAttribute('role', 'group'); top.setAttribute('aria-label', 'Way to cut wood');
    for (const way of Object.keys(WAYS) as Way[]) {
      const button = el('button'), label = el('small', '', 'no trees yet');
      button.type = 'button'; button.id = `way-${way}`; button.append(el('span', '', WAYS[way].name), label); button.addEventListener('click', () => { this.choose(way); button.blur(); });
      this.tabs.set(way, { button, label, count: 0 }); top.append(button);
    }
    const tool = this.choices('Axe', (Object.keys(TOOLS) as ToolName[]).map(t => [t, TOOLS[t].name] as const), 'stone', t => { this.quick.textContent = TOOLS[t].says; calls.tool(t); });
    const next = this.choices('Next tree', [['chance', 'Chance'], ['rare', 'Rare'], ['superb', 'Very rare'], ['epic', 'Extremely rare']] as const, 'chance', r => calls.next(r === 'chance' ? null : r));
    const luck = this.choices('Clovers of luck', [['0', '0'], ['2', '2'], ['5', '5']] as const, '0', n => calls.luck(Number(n) as Luck));
    const sound = el('button', 'sound', 'Sound on'); sound.type = 'button'; sound.id = 'wood-sound';
    sound.addEventListener('click', () => { const on = sound.textContent !== 'Sound on'; sound.textContent = on ? 'Sound on' : 'Sound off'; calls.sound(on); sound.blur(); });
    this.next = [...next.querySelectorAll('button')];
    foot.append(tool, next, luck, sound);
    for (const [id, name] of COUNTS) { const row = el('span', id), value = el('b', '', '0'); row.append(value, name); if (id in this.chances) row.append(this.chances[id as Rarity]); row.hidden = id === 'birch' || id === 'redwood'; bag.append(row); this.has.set(id, { count: 0, value, row }); }
    this.found.setAttribute('role', 'status');
    head.append(top, this.says, this.quick); root.append(this.dim, head, bag, foot, this.struck, this.found); document.body.append(root);
    this.choose('beat');
  }
  private choices<T extends string>(name: string, all: readonly (readonly [T, string])[], first: T, call: (choice: T) => void) {
    const box = el('div', 'choice'), row = el('div'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
    for (const [id, text] of all) { const b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-pressed', String(id === first)); b.addEventListener('click', () => { for (const o of row.children) o.setAttribute('aria-pressed', String(o === b)); call(id); b.blur(); }); row.append(b); }
    box.append(el('span', '', name), row);
    return box;
  }
  choose(way: Way) { for (const [w, { button }] of this.tabs) button.setAttribute('aria-pressed', String(w === way)); this.says.textContent = WAYS[way].says; this.quick.textContent = WAYS[way].quick; this.calls.way(way); }
  felled(way: Way, more: string) { const t = this.tabs.get(way)!; t.count++; t.label.textContent = `${t.count} ${t.count === 1 ? 'tree' : 'trees'}, ${more}`; }
  add(id: string) { const h = this.has.get(id); if (!h) return; h.count++; h.value.textContent = String(h.count); h.row.hidden = false; h.row.classList.remove('up'); void h.row.offsetWidth; h.row.classList.add('up'); }
  odds(odds: Record<Rarity, number>) { for (const r of TIERS) { const text = `1 in ${Math.round(1 / odds[r]).toLocaleString('en')}`; if (this.chances[r].textContent !== text) this.chances[r].textContent = text; } }
  nextAgain() { this.next.forEach((b, i) => b.setAttribute('aria-pressed', String(!i))); }
  dims(at: Spot | null) { if (at) { this.dim.style.setProperty('--x', `${at.x}px`); this.dim.style.setProperty('--y', `${at.y}px`); } this.dim.classList.toggle('shows', !!at); }
  hit(word: string, more: string, look: string, at: Spot) {
    const { struck } = this;
    struck.replaceChildren(word, ...(more ? [el('small', '', more)] : [])); struck.className = `struck ${look}`; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${Math.min(innerWidth - 80, Math.max(80, at.x))}px`; struck.style.top = `${Math.max(190, at.y)}px`; this.struckAt = performance.now();
  }
  tell(text: string, more: string, look: string, at: Spot, stays: number) {
    this.found.replaceChildren(...(more ? [el('small', '', more)] : []), text); this.found.className = `found ${look}`; void this.found.offsetWidth; this.found.classList.add('shows');
    const half = this.found.offsetWidth / 2 + 8; this.found.style.left = `${Math.min(innerWidth - half, Math.max(half, at.x))}px`; this.found.style.top = `${Math.max(190, at.y)}px`;
    this.told = performance.now() + stays;
  }
  frame(now: number) { if (this.struckAt && now - this.struckAt > 750) { this.struck.classList.remove('shows'); this.struckAt = 0; } if (this.told && now > this.told) { this.found.classList.remove('shows'); this.told = 0; } }
}
