// The buttons and counts of the page for trying to mine.
import './mining.css';
import type { Find } from './mining';
import type { Rarity } from './finds';
import { PICKS, type PickName } from './picks';

export type Way = 'timing' | 'easy' | 'exact' | 'mouse';
export type Luck = 0 | 2 | 5;
const WAYS: Record<Way, { name: string; says: string }> = {
  timing: { name: 'Timing only', says: 'Hold anywhere by the rock. Let go while the ring is in the band.' },
  easy: { name: 'Easy aim', says: 'Hold near the glint. Let go while the ring is in the band.' },
  exact: { name: 'Exact aim', says: 'Hold on the glint. Let go while the ring is in the band.' },
  mouse: { name: 'Ring on mouse', says: 'Put the ring over the band. Let go when they meet.' },
};
const QUICK = 'Gold is perfect. Good hits in a row get faster and stronger.', WRONG = ' A wrong spot throws the pickaxe back and chips the ore.';
const COUNTS = [['stone', 'Stone'], ['amber', 'Amber'], ['dawnsilver', 'Silver'], ['rare', 'Rare'], ['epic', 'Extremely rare']] as const;

interface Calls { way(way: Way): void; pick(pick: PickName): void; luck(luck: Luck): void; /** From 0 for none to 1 for all the way. */ snap(share: number): void; next(rarity: Rarity | null): void; tires(on: boolean): void; sharpen(): void; sound(on: boolean): void; wake(): void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export class Panel {
  private readonly has = new Map<string, { count: number; value: HTMLElement; row: HTMLElement }>();
  private readonly mines: Record<Way, { count: number; label: HTMLElement }>;
  private readonly tabs = new Map<Way, HTMLButtonElement>();
  private readonly says = el('p', 'says'); private readonly quick = el('p', 'quick');
  private readonly found = el('p', 'found'); private readonly snap = el('div', 'choice snap');
  private way: Way = 'timing'; private readonly sharpen = el('button', 'sharpen', 'Sharpen'); private readonly picks: HTMLElement[]; private readonly next: HTMLElement[]; private readonly chances = { rare: el('small'), epic: el('small') }; private readonly dim = el('div', 'dim'); private readonly drops = el('div', 'drops'); private lost = { from: 1, at: -1e9 }; private left = 1; private readonly breath = el('div', 'breath'); private told = 0; private readonly struck = el('p', 'struck'); private struckAt = 0;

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
    const tires = this.choices('Stamina', [['on', 'On'], ['off', 'Off']] as const, 'on', t => calls.tires(t === 'on'));
    const next = this.choices('Next rock', [['chance', 'Chance'], ['rare', 'Rare'], ['epic', 'Extremely rare']] as const, 'chance', r => calls.next(r === 'chance' ? null : r));
    this.next = [...next.querySelectorAll('button')];
    this.picks = [...pick.querySelectorAll('button')];
    this.sharpen.type = 'button'; this.sharpen.id = 'sharpen'; this.sharpen.addEventListener('click', () => { calls.sharpen(); this.sharpen.blur(); });
    pick.lastElementChild!.append(this.sharpen);
    this.drops.append(el('i'), el('i'), el('i'));
    // Only the ring that follows the mouse snaps.
    const slide = el('input'), says = el('output'), told = () => { const n = Number(slide.value); says.textContent = n === 0 ? 'Off' : n === 100 ? 'Full' : `${n}%`; calls.snap(n / 100); };
    this.snap.append(el('span', '', 'Snapping'), el('div')); this.snap.lastElementChild!.append(slide, says);
    slide.type = 'range'; slide.id = 'mining-snap'; slide.min = '0'; slide.max = '100'; slide.step = '5'; slide.value = '50'; slide.setAttribute('aria-label', 'Snapping');
    slide.addEventListener('input', told); slide.addEventListener('change', () => slide.blur()); told();
    foot.append(this.snap, pick, next, luck, tires, sound);
    for (const [id, name] of COUNTS) { const row = el('span', id), value = el('b', '', '0'); row.append(value, name); if (id === 'rare' || id === 'epic') row.append(this.chances[id]); row.hidden = id !== 'stone' && id !== 'rare' && id !== 'epic'; bag.append(row); this.has.set(id, { count: 0, value, row }); }
    this.found.setAttribute('role', 'status');
    const head = el('div', 'head'); head.append(top, this.says, this.quick);
    root.append(this.dim, head, bag, foot, this.breath, this.drops, this.struck, this.found); document.body.append(root);
    this.choose('timing');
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
    this.says.textContent = WAYS[way].says; this.quick.textContent = way === 'timing' ? QUICK : QUICK + WRONG; this.quick.hidden = this.mines[way].count > 3;
    this.snap.hidden = way !== 'mouse';
    this.calls.way(way);
  }
  /** took: how long the rock took, in milliseconds. */
  mined(way: Way, took: number) {
    const m = this.mines[way]; m.count++; m.label.textContent = `${m.count} ${m.count === 1 ? 'rock' : 'rocks'}, last ${(took / 1000).toFixed(1)} s`;
    if (way === this.way && m.count > 3) this.quick.hidden = true;
  }
  /** worn: from 0 for sharp to 1 for blunt. */
  wear(pick: PickName, worn: number) {
    const b = this.picks[(Object.keys(PICKS) as PickName[]).indexOf(pick)]!;
    b.style.setProperty('--sharp', `${Math.round((1 - worn) * 100)}%`); b.classList.toggle('worn', worn > 0.01); b.classList.toggle('blunt', worn >= 1);
    this.sharpen.classList.toggle('needed', worn >= 1);
  }
  /** A blow on the wrong spot: a few drops of sweat fly off, and the ring shows how much stamina it took. */
  missed(at: { x: number; y: number }, side: 1 | -1, tires: boolean) {
    const { drops } = this;
    drops.style.transform = `translate(${at.x}px, ${at.y}px) scaleX(${-side}) translateX(14px)`; drops.classList.remove('shows'); void drops.offsetWidth; drops.classList.add('shows');
    if (tires) { this.lost = { from: this.left, at: performance.now() }; this.breath.classList.remove('hurt'); void this.breath.offsetWidth; this.breath.classList.add('hurt'); }
  }
  /** at: at the player's head on the screen, or null while nobody needs to know. side: 1 to show it to the right of them, away from the rock. */
  stamina(share: number, winded: boolean, at: { x: number; y: number } | null, side: 1 | -1) {
    // What was just lost stays red for a moment, and then runs out.
    const since = performance.now() - this.lost.at, was = since < 900 ? share + (this.lost.from - share) * Math.min(1, Math.max(0, (900 - since) / 450)) : share;
    if (since > 30) this.left = share;
    this.breath.style.setProperty('--was', `${Math.round(Math.max(share, was) * 100)}%`);
    this.breath.classList.toggle('shows', !!at); this.breath.classList.toggle('winded', winded);
    if (at) { this.breath.style.translate = `${at.x + (side > 0 ? 18 : -44)}px ${at.y - 12}px`; this.breath.style.setProperty('--left', `${Math.round(share * 100)}%`); }
  }
  private add(id: string) { const h = this.has.get(id); if (!h) return; h.count++; h.value.textContent = String(h.count); h.row.hidden = false; h.row.classList.remove('up'); void h.row.offsetWidth; h.row.classList.add('up'); }
  got(item: Find) { this.add(item); }
  gotRare(rarity: Rarity) { this.add(rarity); }
  /** How likely the rock in front of you holds each, as it stands. */
  odds(odds: Record<Rarity, number>) { for (const r of ['rare', 'epic'] as const) this.chances[r].textContent = `1 in ${Math.round(1 / odds[r]).toLocaleString('en')}`; }
  /** The rock that people asked for has come. After it, chance decides again. */
  nextAgain() { this.next.forEach((b, i) => b.setAttribute('aria-pressed', String(!i))); }
  /** Darkens everything but this place, or nothing. */
  dims(at: { x: number; y: number } | null) { if (at) { this.dim.style.setProperty('--x', `${at.x}px`); this.dim.style.setProperty('--y', `${at.y}px`); } this.dim.classList.toggle('shows', !!at); }
  /** What a blow was like, in a word, where it landed. */
  hit(word: string, more: string, look: string, at: { x: number; y: number }) {
    const { struck } = this;
    struck.replaceChildren(word, ...(more ? [el('small', '', more)] : [])); struck.className = `struck ${look}`; void struck.offsetWidth; struck.classList.add('shows');
    struck.style.left = `${Math.min(innerWidth - 70, Math.max(70, at.x))}px`; struck.style.top = `${at.y}px`; this.struckAt = performance.now();
  }
  tell(text: string, more: string, look: string, at: { x: number; y: number }, stays: number, also = '') {
    this.found.replaceChildren(...(more ? [el('small', '', more)] : []), text, ...(also ? [el('small', 'also', also)] : [])); this.found.className = `found ${look}`; void this.found.offsetWidth; this.found.classList.add('shows');
    const half = this.found.offsetWidth / 2 + 8; this.found.style.left = `${Math.min(innerWidth - half, Math.max(half, at.x))}px`; this.found.style.top = `${Math.max(190, at.y)}px`;
    this.told = performance.now() + stays;
  }
  frame(now: number) {
    if (this.struckAt && now - this.struckAt > 650) { this.struck.classList.remove('shows'); this.struckAt = 0; }
    if (this.told && now > this.told) { this.found.classList.remove('shows'); this.told = 0; } }
}
