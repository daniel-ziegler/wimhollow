// Sewn looks for the patchwork board, to choose one from. Only ?dev shows them, with the switch at the foot of the page "Board". Everyone else sees the board as it was.
// The canvas is plain cloth in all of them, and nothing on it is only for show: the kind of stitch says what a patch does (WORKS), and the color says
// whose gear it helps right now. keyOf() explains that beside the board. patchwork.ts draws the arrows, the light and what is gray.
import { WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../../rules/items';
import { FIELD, wornIn, type Cell } from '../../../rules/patchwork';
import { around, SLOT_COLORS } from '../kinds';
import './patchwork-looks.css';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
/** What a patch helps where it lies: a piece of gear, or the person. Null while it helps nothing, and in the bag. */
export type Helps = WearSlot | 'you' | null;
export interface SewnLook {
  readonly name: string;
  /** Everything under the pockets. It never changes. */
  readonly ground: string;
  pocket(cells: readonly Cell[]): string;
  back(item: ItemId, cells: readonly Cell[], helps: Helps): string;
  /** The color of the stitches that hold an attached patch to its piece. */
  thread(helps: Helps): string;
  /** The ground is light, so what lights up on it is dark. */
  readonly pale?: true;
  /** The color of outlines, where it isn't the ink of everything else. */
  readonly line?: string;
  /** Smaller drawings. */
  readonly small?: true;
  /** Where a patch is attached, its cloth and that of its piece become one. Drawn around the middle of the seam, from left to right. from, to: the slot of each, if it is gear. */
  seam?(helps: Helps, from: WearSlot | null, to: WearSlot | null): string;
}

// ---- what stitches and colors mean ----
type Work = 'stronger' | 'faster' | 'wider' | 'twice' | 'health' | 'grudge' | 'link';
const WORK: { readonly [I in ItemId]?: Work } = {
  bramble_thorn: 'stronger', grumpy_stone: 'stronger', ladybird: 'stronger', shy_snail: 'stronger', firefly: 'stronger', magpie_nest: 'stronger',
  quick_feather: 'faster', queen_bee: 'faster', puffcap: 'wider', twin_cherry: 'twice', acorn_rattle: 'grudge', bluebell: 'grudge',
  balm_leaf: 'health', cloth_heart: 'health', quilted_heart: 'health', gem_heart: 'health',
};
const workOf = (item: ItemId): Work => WORK[item] ?? 'link';
const WORKS: Record<Work, string> = {
  stronger: 'Stronger', faster: 'Faster', wider: 'Bigger reach', twice: 'Happens twice',
  health: 'Health', grudge: 'Grudge', link: 'Passes it on',
};
/** What helps the person and no piece of gear is sewn on in gold. */
const colorOf = (helps: Helps) => (helps === 'you' ? '#d99a1f' : helps ? SLOT_COLORS[helps] : '#a08c68');
/** Its thread, a bit deeper than the cloth of the gear, so that it shows on cream. */
const threadOf = (helps: Helps) => dark(colorOf(helps), 0.14);

// ---- colors ----
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const dark = (c: string, t = 0.3) => mix(c, INK, t), light = (c: string, t = 0.3) => mix(c, '#fff6e0', t);

// ---- lines and stitches ----
/** A point on a line, and the way out of the shape there. */
type At = readonly [x: number, y: number, nx: number, ny: number];
const walked = new Map<string, At[]>();
/** Points at even steps along the edge of squares that touch, clockwise. */
function along(cells: readonly Cell[], gap: number, round: number, step: number): At[] {
  const key = `${cells.join(';')} ${gap} ${round} ${step}`, old = walked.get(key);
  if (old) return old;
  if (walked.size > 3000) walked.clear();
  const line = around(cells, Q, gap, round).slice(1, -1).split('L').flatMap(part => {
    const [ax, ay, bx, by, cx, cy] = part.split(/[ Q]/).map(Number) as [number, number, number, number, number, number];
    return Array.from({ length: 7 }, (_, i) => { const t = i / 6, u = 1 - t; return [u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy] as const; });
  });
  const made = spread([...line, line[0]!], step);
  walked.set(key, made);
  return made;
}
/** Even steps along any line. */
function spread(line: readonly (readonly [number, number])[], step: number): At[] {
  const parts = line.slice(1).map((b, i) => { const a = line[i]!; return { a, dx: b[0] - a[0], dy: b[1] - a[1], long: Math.hypot(b[0] - a[0], b[1] - a[1]) }; }).filter(p => p.long > 0.01);
  const long = parts.reduce((n, p) => n + p.long, 0), count = Math.max(3, Math.round(long / step)), out: At[] = [];
  let past = 0, i = 0;
  for (let n = 0; n < count; n++) {
    const at = n / count * long;
    while (i < parts.length - 1 && past + parts[i]!.long < at) past += parts[i++]!.long;
    const { a, dx, dy, long: l } = parts[i]!, t = (at - past) / l;
    out.push([a[0] + dx * t, a[1] + dy * t, dy / l, -dx / l]);
  }
  return out;
}
const n1 = (n: number) => n.toFixed(1);
/** Short stitches across a line, from so far outside it to so far inside, and leaning. */
const ticks = (line: readonly At[], out: number, inside: number, lean = 0) => line.map(([x, y, nx, ny]) => `M${n1(x + nx * out + ny * lean)} ${n1(y + ny * out - nx * lean)}L${n1(x - nx * inside - ny * lean)} ${n1(y - ny * inside + nx * lean)}`).join('');
const scalloped = (line: readonly At[]) => `M${n1(line[0]![0])} ${n1(line[0]![1])}${line.map(([x, y], i) => { const [bx, by] = line[(i + 1) % line.length]!, r = Math.hypot(bx - x, by - y) * 0.54; return `A${n1(r)} ${n1(r)} 0 0 1 ${n1(bx)} ${n1(by)}`; }).join('')}Z`;
/** Thread lies on the cloth, so it has a little shade below it. */
const thread = (d: string, color: string, wide = 2.6, dash = '') => ['stroke-opacity=".32" transform="translate(.7 1.5)"', ''].map((more, i) => `<path d="${d}" fill="none" stroke="${i ? color : INK}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${dash && `stroke-dasharray="${dash}"`} ${more}/>`).join('');
/** A piece of cloth that lies on the board: its shadow, its line of ink, itself. */
const lie = (d: string, fill: string, ink = 4, far = 4, line = INK) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${ink}" opacity="${line === INK ? '.3' : '.2'}" transform="translate(${far} ${far + 1})"/><path class="cloth" d="${d}" fill="${fill}" stroke="${line}" stroke-width="${ink}" stroke-linejoin="round"/>`;
const flat = (d: string, fill: string, more = '') => `<path class="cloth" d="${d}" fill="${fill}" ${more}/>`;
const box = (inset: number, round: number, fill: string, more = '') => `<rect x="${inset}" y="${inset}" width="${S - 2 * inset}" height="${S - 2 * inset}" rx="${round}" fill="${fill}" ${more}/>`;
const inkBox = (inset: number, round: number, fill: string, wide = 5) => box(inset, round, fill, `stroke="${INK}" stroke-width="${wide}"`);

/** The stitches along the edge of a patch, one kind for each thing that patches do. */
function sewn(work: Work, cells: readonly Cell[], gap: number, round: number, color: string, wide = 2.8): string {
  const at = (step: number, more = 0) => along(cells, gap + more, round, step), line = (more = 0) => around(cells, Q, gap + more, round);
  switch (work) {
    case 'stronger': { const p = at(5.4); return thread(`M${p.slice(0, p.length - p.length % 2).map(([x, y, nx, ny], i) => { const s = i % 2 ? 3.4 : -3.4; return `${n1(x + nx * s)} ${n1(y + ny * s)}`; }).join('L')}Z`, color, wide); }
    case 'faster': return thread(ticks(at(7.6), 3.2, 3.2, 3), color, wide);
    case 'wider': return thread(`${line(2.6)}${ticks(at(9.6, 2.6), 6.6, 0)}`, color, wide);
    case 'twice': return thread(`${line(-3)}${line(3.4)}`, color, wide, '7 5');
    case 'health': return thread(at(11.4).map(([x, y]) => `M${n1(x - 3.4)} ${n1(y)}h6.8M${n1(x)} ${n1(y - 3.4)}v6.8`).join(''), color, wide);
    case 'grudge': return thread(at(9.4).map(([x, y]) => `M${n1(x)} ${n1(y)}h.01`).join(''), color, 6);
    case 'link': return at(10).map(([x, y, nx, ny]) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="4.9" ry="2.9" fill="none" stroke="${color}" stroke-width="${wide * 0.8}" transform="rotate(${n1(Math.atan2(nx, -ny) * 180 / Math.PI)} ${n1(x)} ${n1(y)})"/>`).join('');
  }
}
/** A pocket: plain cloth, sewn on at three sides and open at the top. */
const pouch = (cells: readonly Cell[], cloth: string, hem: string, stitch: string) => `${flat(around(cells, Q, 3, 12), cloth, `stroke="${INK}" stroke-opacity=".55" stroke-width="2.4"`)}${cells.map(([cx, cy]) => { const x = cx * Q, y = cy * Q; return `<path d="M${x + 11} ${y + 14}Q${x + 32} ${y + 20} ${x + 53} ${y + 14}" fill="none" stroke="${hem}" stroke-width="5" stroke-linecap="round"/>${thread(`M${x + 11} ${y + 23}V${y + 43}Q${x + 11} ${y + 53} ${x + 21} ${y + 53}H${x + 43}Q${x + 53} ${y + 53} ${x + 53} ${y + 43}V${y + 23}`, stitch, 2.2, '5.5 5')}`; }).join('')}`;

// ---- thick felt, cut with scissors and sewn on by hand ----
const CREAM = '#fff6e2';
/** Gear is one thick piece with a waved edge in the color of its slot. */
const gear = (cells: readonly Cell[], color: string, inner = CREAM) => `${lie(scalloped(along(cells, 5.5, 14, 11.6)), color)}${flat(around(cells, Q, 11.5, 11), inner, `stroke="${dark(color, 0.45)}" stroke-width="2"`)}`;
const canvas = (cloth: string, seam: string) => `${inkBox(-11, 30, cloth)}${thread(roundBox(-4, 24), seam, 2.6, '9 7')}`;
const roundBox = (i: number, r: number) => `M${i + r} ${i}H${S - i - r}Q${S - i} ${i} ${S - i} ${i + r}V${S - i - r}Q${S - i} ${S - i} ${S - i - r} ${S - i}H${i + r}Q${i} ${S - i} ${i} ${S - i - r}V${i + r}Q${i} ${i} ${i + r} ${i}Z`;

/** Cream patches on undyed wool. Only the thread has a color. */
const thread1 = (): SewnLook => ({
  name: 'Felt, as before', pale: true, thread: threadOf, ground: canvas('#e6d6b4', '#b79f74'),
  pocket: cells => pouch(cells, '#cfbb92', '#a8925f', '#fff6e2'),
  back: (item, cells, helps) => { const slot = wornIn(item); return slot ? gear(cells, SLOT_COLORS[slot]) : `${lie(around(cells, Q, 4, 13), CREAM)}${sewn(workOf(item), cells, 10, 9, threadOf(helps))}`; },
});
// ---- the same, woven ----
let looms: SVGSVGElement | null = null;
const woven = new Set<string>();
/** Cloth woven from two threads, one over and one under the other. Every picture on the page can use it, so it is kept in one place of its own. */
function weave(down: string, across: string, size = 5): string {
  const id = `weave-${[down, across].map(c => c.slice(1)).join('-')}-${String(size).replace('.', '_')}`;
  if (!woven.has(id)) {
    woven.add(id);
    if (!looms) {
      looms = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      looms.setAttribute('aria-hidden', 'true');
      looms.style.cssText = 'position:absolute;width:0;height:0';
      document.body.append(looms);
    }
    const over = (x: number, y: number, up: boolean) => { const c = up ? down : across, w = size - 0.5; return `<rect x="${x + 0.25}" y="${y + 0.25}" width="${w}" height="${w}" rx="${size * 0.3}" fill="${c}"/><path d="${up ? `M${x + size * 0.32} ${y + size * 0.25}v${size * 0.5}` : `M${x + size * 0.25} ${y + size * 0.32}h${size * 0.5}`}" stroke="${light(c, 0.55)}" stroke-width="${size * 0.2}" stroke-linecap="round"/>`; };
    looms.insertAdjacentHTML('beforeend', `<pattern id="${id}" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse"><rect width="${size * 2}" height="${size * 2}" fill="${dark(mix(down, across, 0.5), 0.26)}"/>${over(0, 0, true)}${over(size, 0, false)}${over(0, size, false)}${over(size, size, true)}</pattern>`);
  }
  return `url(#${id})`;
}
/** Softer and thinner than ink. */
const SOFT = '#5d4349', FINE = 2.6;
/** Gear is a badge: woven cloth with a thick edge of thread, one turn beside the other, in the color of its slot. */
const badge = (cells: readonly Cell[], color: string) => `${lie(around(cells, Q, 3, 17), color, FINE, 3, dark(color, 0.5))}${flat(around(cells, Q, 11, 11), weave(light(color, 0.72), light(color, 0.5)), `stroke="${dark(color, 0.3)}" stroke-width="1.6"`)}<path d="${ticks(along(cells, 7, 14, 4.6), 3.4, 3.2, 1)}" stroke="${dark(color, 0.28)}" stroke-width="1.5" stroke-linecap="round"/><path d="${ticks(along(cells, 7, 14, 4.6).map(([x, y, a, b]) => [x + b * 1.7, y - a * 1.7, a, b] as const), 2.4, 2, 1)}" stroke="${light(color, 0.35)}" stroke-width="1.1" stroke-linecap="round"/>`;
/** The cloth of a patch. */
const clothFor = (helps: Helps, tinted: boolean) => weave('#fff3da', helps && tinted ? light(colorOf(helps), 0.5) : '#f3e3c2');
/** Woven patches on plain linen. tinted: the threads across have the color of the gear that a patch helps, too. */
const weave1 = (name: string, tinted: boolean) => (): SewnLook => ({
  name, pale: true, small: true, line: SOFT, thread: threadOf,
  ground: `${box(-11, 30, '#e6d6b4', `stroke="${SOFT}" stroke-width="3.6"`)}${thread(roundBox(-3, 24), '#b79f74', 2.8, '9 7')}`,
  pocket: cells => pouch(cells, weave('#cdb88d', '#c6b083'), '#a08a58', '#fff6e2'),
  back: (item, cells, helps) => {
    const slot = wornIn(item);
    if (slot) return badge(cells, SLOT_COLORS[slot]);
    return `${lie(around(cells, Q, 4, 13), '#fff3da', FINE, 3, SOFT)}${flat(around(cells, Q, 5.5, 11.5), clothFor(helps, tinted))}${sewn(workOf(item), cells, 11, 9, threadOf(helps), 3.2)}`;
  },
  seam: (helps, from, to) => {
    const far = 8.5, wide = 27, neck = 23, cloth = clothFor(helps, tinted), gear = to ?? from;
    const side = (way: number, slot: WearSlot | null) => {
      const x = way * far, up = `M0 ${-neck}Q${x * 0.45} ${-neck} ${x} ${-wide}`, down = `Q${x * 0.45} ${neck} 0 ${neck}`;
      return `<path d="${up}V${wide}${down}Z" fill="${slot ? SLOT_COLORS[slot] : cloth}"/><path d="${up}M${x} ${wide}${down}" fill="none" stroke="${slot ? dark(SLOT_COLORS[slot], 0.5) : SOFT}" stroke-width="${FINE}"/>`;
    };
    // The thread goes down through a hole on one side and comes up on the other, all along the seam. The arrow has the middle.
    const at = [-19.5, -13.5, 13.5, 19.5], color = gear ? dark(SLOT_COLORS[gear], 0.24) : threadOf(helps), d = at.map(y => `M-7.5 ${n1(y - 1.3)}L7.5 ${n1(y + 1.3)}`).join('');
    return `${side(-1, from)}${side(1, to)}<path d="M0 ${-neck + 1}V${neck - 1}" stroke="${INK}" stroke-opacity=".4" stroke-width="2.2"/><path d="M-2 ${-neck + 2}V${neck - 2}" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>`
      + `${at.flatMap(y => [-8, 8].map(x => `<circle cx="${x}" cy="${n1(y + x * 0.17)}" r="2.5" fill="${INK}" opacity=".45"/>`)).join('')}${thread(d, color, 4)}<path d="${d}" fill="none" stroke="${light(color, 0.45)}" stroke-width="1.2" stroke-linecap="round" transform="translate(0 -.9)"/>`;
  },
});

/** What the thread says, for a card beside the board. */
export function keyOf(): string {
  const strip = (work: Work, color: string) => { const id = `<svg viewBox="0 6 64 20" aria-hidden="true"><svg x="0" y="0" width="64" height="64" viewBox="0 0 64 64">${sewn(work, [[-1, 0], [0, 0], [1, 0]], 16, 4, color, 3.4)}</svg></svg>`; return id; };
  const stitches = (Object.keys(WORKS) as Work[]).map(work => `<span>${strip(work, '#6b4a34')}${WORKS[work]}</span>`).join('');
  const colors = `<h3>Color: what it helps</h3><p class="colors">${WEAR_SLOTS.map(slot => `<span><i style="background:${SLOT_COLORS[slot]}"></i>${WEAR[slot]}</span>`).join('')}<span><i style="background:${colorOf('you')}"></i>You</span></p>`;
  return `<section class="stitch-key"><div><h3>Stitch: what it does</h3><p>${stitches}</p>${colors}</div></section>`;
}

// ---- which one ----
const KEPT = 'board-look-3', MAKE = { weave: weave1('Woven', false), tint: weave1('Woven, colored threads', true), thread: thread1 };
type LookId = keyof typeof MAKE;
const IDS = Object.keys(MAKE) as LookId[];
const made = new Map<LookId, SewnLook>();
let at = -1;
/** The look that is shown, or null for the board as it was. */
export const sewnLook = (): SewnLook | null => (at < 0 ? null : lookAt(IDS[at]!));
function lookAt(id: LookId): SewnLook {
  let look = made.get(id);
  if (!look) made.set(id, look = MAKE[id]());
  return look;
}
function keep(n: number) {
  at = n;
  const root = document.documentElement;
  if (n < 0) delete root.dataset.boardLook; else root.dataset.boardLook = IDS[n]!;
  try { localStorage.setItem(KEPT, n < 0 ? '' : IDS[n]!); } catch { /* private browsing */ }
}
/** The switch at the foot of the board, for ?dev. changed: draws the board again. */
export function lookSwitch(changed: () => void): { element: HTMLElement; turn(by: number): void } {
  const element = document.createElement('div');
  element.className = 'look-switch';
  element.innerHTML = `<button type="button" data-by="-1" aria-label="Look before">‹</button><span role="status"></span><button type="button" data-by="1" aria-label="Next look">›</button>`;
  const say = () => { element.querySelector('span')!.innerHTML = at < 0 ? '<b>As it is now</b>' : `<b>${at + 1}. ${sewnLook()!.name}</b>`; };
  const turn = (by: number) => { keep((at + 1 + by + IDS.length + 1) % (IDS.length + 1) - 1); say(); changed(); };
  // Only the switch hears these, and not the board around it.
  element.addEventListener('pointerdown', e => e.stopPropagation());
  element.addEventListener('click', e => { const by = (e.target as HTMLElement).closest<HTMLElement>('[data-by]')?.dataset.by; if (by) turn(Number(by)); });
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* private browsing */ }
  // A page made for trying begins with the first look, because it is there to show them.
  keep(kept === null && __TRY__.includes('show=board') ? 0 : IDS.indexOf(kept as LookId));
  say();
  return { element, turn };
}
