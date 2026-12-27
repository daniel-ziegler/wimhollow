// The buttons and counts of the page for trying to cut wood.
import '../mining/mining.css';
import './woodcutting.css';
import { RARITIES, TIERS, TOOLS, type Luck, type Rarity, type ToolName } from './tools';

const SAYS = 'Press when the light is on the gold part. Click, tap or use E.', MORE = 'The light stops where you struck, and gets a new speed after a hit.';
const COUNTS = [['birch', 'Birch wood'], ['oak', 'Oak wood'], ['redwood', 'Redwood'], ...TIERS.map(r => [r, RARITIES[r].name] as const)] as const;
interface Calls { tool(tool: ToolName): void; luck(luck: Luck): void; next(rarity: Rarity | null): void; sound(on: boolean): void; wake(): void }
interface Spot { x: number; y: number }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export class Panel {
  private readonly has = new Map<string, { count: number; value: HTMLElement; row: HTMLElement }>();
  private readonly says = el('p', 'says'); private readonly quick = el('p', 'quick'); private readonly found = el('p', 'found'); private readonly struck = el('p', 'struck'); private readonly dim = el('div', 'dim');
  private readonly chances = Object.fromEntries(TIERS.map(r => [r, el('small')])) as Record<Rarity, HTMLElement>; private readonly next: HTMLElement[]; private trees = 0; private struckAt = 0; private told = 0;
  constructor(calls: Calls) {
    document.body.classList.add('mining');
    const root = el('div', 'wood'), foot = el('div', 'foot'), bag = el('div', 'bag'), head = el('div', 'head');
    root.id = 'mining';
    const tool = this.choices('Axe', (Object.keys(TOOLS) as ToolName[]).map(t => [t, TOOLS[t].name] as const), 'stone', t => { this.quick.textContent = TOOLS[t].says; calls.tool(t); });
    const next = this.choices('Next tree', [['chance', 'Chance'], ['rare', 'Rare'], ['superb', 'Very rare'], ['epic', 'Extremely rare']] as const, 'chance', r => calls.next(r === 'chance' ? null : r));
    const luck = this.choices('Clovers of luck', [['0', '0'], ['2', '2'], ['5', '5']] as const, '0', n => calls.luck(Number(n) as Luck));
    const sound = el('button', 'sound', 'Sound on'); sound.type = 'button'; sound.id = 'wood-sound';
    sound.addEventListener('click', () => { const on = sound.textContent !== 'Sound on'; sound.textContent = on ? 'Sound on' : 'Sound off'; calls.sound(on); sound.blur(); });
    this.next = [...next.querySelectorAll('button')];
    foot.append(tool, next, luck, sound);
    for (const [id, name] of COUNTS) { const row = el('span', id), value = el('b', '', '0'); row.append(value, name); if (id in this.chances) row.append(this.chances[id as Rarity]); row.hidden = id === 'birch' || id === 'redwood'; bag.append(row); this.has.set(id, { count: 0, value, row }); }
    this.found.setAttribute('role', 'status');
    this.says.textContent = SAYS; this.quick.textContent = MORE;
    head.append(this.says, this.quick); root.append(this.dim, head, bag, foot, this.struck, this.found); document.body.append(root);
  }
  private choices<T extends string>(name: string, all: readonly (readonly [T, string])[], first: T, call: (choice: T) => void) {
    const box = el('div', 'choice'), row = el('div'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
    for (const [id, text] of all) { const b = el('button', '', text); b.type = 'button'; b.setAttribute('aria-pressed', String(id === first)); b.addEventListener('click', () => { for (const o of row.children) o.setAttribute('aria-pressed', String(o === b)); call(id); b.blur(); }); row.append(b); }
    box.append(el('span', '', name), row);
    return box;
  }
  felled(last: string) { this.trees++; this.quick.textContent = `${this.trees} ${this.trees === 1 ? 'tree' : 'trees'}, ${last}`; }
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
