// The cloth, the thread and the seams of the patchwork. The color of thread and cloth says whose gear a patch helps right now. The stitch is the same on every patch and means nothing.
// patchwork.ts draws the arrows, the light and what is gray.
import type { ItemId, WearSlot } from '../../../rules/items';
import { cellsOf, elementOf, FIELD, WAYS, wornIn, type Cell, type Element, type Placed } from '../../../rules/patchwork';
import { cutOut, signsOn } from '../element-shapes';
import { around, SLOT_COLORS } from '../kinds';
import { ELEMENTS, NIGHT, outlineOf, trimOf, typeOf } from '../patch-shapes';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
/** Outlines here are softer and thinner than ink. */
export const LINE = '#5d4349';
const FINE = 2.6;
/** What a patch helps where it lies: a piece of gear, or the person. Null while it helps nothing, and in the bag. */
export type Helps = WearSlot | 'you' | null;
/** What helps the person and no piece of gear is sewn on in gold. */
const colorOf = (helps: Helps) => (helps === 'you' ? '#d99a1f' : helps ? SLOT_COLORS[helps] : '#a08c68');
/** Its thread, a bit deeper than the cloth of the gear, so that it shows on cream. */
const threadOf = (helps: Helps) => dark(colorOf(helps), 0.14);

// ---- colors ----
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
export const dark = (c: string, t = 0.3) => mix(c, INK, t);
export const light = (c: string, t = 0.3) => mix(c, '#fff6e0', t);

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
/** Thread lies on the cloth, so it has a little shade below it. */
export const thread = (d: string, color: string, wide = 2.6, dash = '') => ['stroke-opacity=".32" transform="translate(.7 1.5)"', ''].map((more, i) => `<path d="${d}" fill="none" stroke="${i ? color : INK}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${dash && `stroke-dasharray="${dash}"`} ${more}/>`).join('');
/** A piece of cloth that lies on the board: its shadow, its line of ink, itself. */
export const lie = (d: string, fill: string, line: string) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${FINE}" opacity=".2" transform="translate(3 4)"/><path class="cloth" d="${d}" fill="${fill}" stroke="${line}" stroke-width="${FINE}" stroke-linejoin="round"/>`;
const flat = (d: string, fill: string, more = '') => `<path class="cloth" d="${d}" fill="${fill}" ${more}/>`;
const box = (inset: number, round: number, fill: string, more = '') => `<rect x="${inset}" y="${inset}" width="${S - 2 * inset}" height="${S - 2 * inset}" rx="${round}" fill="${fill}" ${more}/>`;

const roundBox = (i: number, r: number) => `M${i + r} ${i}H${S - i - r}Q${S - i} ${i} ${S - i} ${i + r}V${S - i - r}Q${S - i} ${S - i} ${S - i - r} ${S - i}H${i + r}Q${i} ${S - i} ${i} ${S - i - r}V${i + r}Q${i} ${i} ${i + r} ${i}Z`;

// ---- woven cloth ----
let looms: SVGSVGElement | null = null;
const woven = new Set<string>();
/** One small picture that repeats, because thousands of drawn threads made the page slow. Every picture on the page can use it, so it is kept in one place of its own. */
export function tiled(id: string, wide: number, paint: (pen: CanvasRenderingContext2D) => void): string {
  if (!woven.has(id)) {
    woven.add(id);
    if (!looms) {
      looms = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      looms.setAttribute('aria-hidden', 'true');
      looms.style.cssText = 'position:absolute;width:0;height:0';
      document.body.append(looms);
    }
    // Drawn by the processor: getting a picture back from the graphics chip held the game up for 50 milliseconds.
    const tile = document.createElement('canvas'), pen = tile.getContext('2d', { willReadFrequently: true })!;
    tile.width = tile.height = wide * FINER; pen.scale(FINER, FINER);
    paint(pen);
    looms.insertAdjacentHTML('beforeend', `<pattern id="${id}" width="${wide}" height="${wide}" patternUnits="userSpaceOnUse"><image href="${tile.toDataURL()}" width="${wide}" height="${wide}"/></pattern>`);
  }
  return `url(#${id})`;
}
/** Cloth woven from two threads, one over and one under the other. */
const weave = (down: string, across: string, size = 5) => tiled(`weave-${[down, across].map(c => c.slice(1)).join('-')}`, size * 2, pen => {
  pen.fillStyle = dark(mix(down, across, 0.5), 0.1); pen.fillRect(0, 0, size * 2, size * 2);
  for (const [x, y, up] of [[0, 0, true], [size, 0, false], [0, size, false], [size, size, true]] as const) {
    const c = up ? down : across, w = size - 0.5;
    pen.fillStyle = c; pen.beginPath(); pen.roundRect(x + 0.25, y + 0.25, w, w, size * 0.3); pen.fill();
    pen.strokeStyle = light(c, 0.3); pen.lineWidth = size * 0.2; pen.lineCap = 'round'; pen.beginPath();
    if (up) { pen.moveTo(x + size * 0.32, y + size * 0.25); pen.lineTo(x + size * 0.32, y + size * 0.75); } else { pen.moveTo(x + size * 0.25, y + size * 0.32); pen.lineTo(x + size * 0.75, y + size * 0.32); }
    pen.stroke();
  }
});
/** Cloth full of cross-stitches in nearly its own color. Eight of them fit in a space, so that they line up from one to the next. */
const crossed = (color: string) => tiled(`crossed-${color.slice(1)}`, 8, pen => {
  pen.fillStyle = color; pen.fillRect(0, 0, 8, 8);
  pen.lineCap = 'round';
  // The second thread lies over the first, so it is lighter.
  for (const [thread, wide, x1, y1, x2, y2] of [[dark(color, 0.17), 1.5, 6.3, 1.7, 1.7, 6.3], [dark(color, 0.1), 1.7, 1.7, 1.7, 6.3, 6.3], [light(color, 0.6), 0.6, 1.9, 1.6, 6.1, 5.8]] as const) { pen.strokeStyle = thread; pen.lineWidth = wide; pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke(); }
});
/** How many dots of that picture there are for each point, for sharp screens. */
const FINER = 4;
/** Gear is a badge: woven cloth with a thick edge of thread, one turn beside the other, in the color of its slot. Its cloth is as deep as its edge, because everything else on the board is light: that tells gear from patches and from free spaces. */
const badge = (cells: readonly Cell[], color: string) => `${lie(around(cells, Q, 3, 17), color, dark(color, 0.5))}${flat(around(cells, Q, 11, 11), weave(dark(color, 0.12), dark(color, 0.22)), `stroke="${dark(color, 0.3)}" stroke-width="1.6"`)}<path d="${ticks(along(cells, 7, 14, 4.6), 3.4, 3.2, 1)}" stroke="${dark(color, 0.28)}" stroke-width="1.5" stroke-linecap="round"/><path d="${ticks(along(cells, 7, 14, 4.6).map(([x, y, a, b]) => [x + b * 1.7, y - a * 1.7, a, b] as const), 2.4, 2, 1)}" stroke="${light(color, 0.35)}" stroke-width="1.1" stroke-linecap="round"/>`;
/** The cloth of gear that runs on below the patches connected to it, as one piece. */
export const gearCloth = (cells: readonly Cell[], color: string) => `${lie(around(cells, Q, -5, 19), color, dark(color, 0.5))}<path d="${around(cells, Q, -1, 16)}" fill="none" stroke="#ffe3c4" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>`;
/** The cloth of a patch. The threads across have the color of the gear that it helps. */
export const clothFor = (helps: Helps) => { const across = helps ? light(colorOf(helps), 0.55) : '#f3e3c2'; return weave(mix('#fff3da', across, 0.25), mix('#fff3da', across, 0.8)); };

/** Light cloth with threads of a color across. */
export const tintedCloth = (color: string) => weave(mix('#fffaf0', color, 0.24), mix('#fffaf0', color, 0.36));
/** The cloth of a cell of the battery (patchwork-battery.ts). thread: the color of its stitches, or none. */
export const cellCloth = (cells: readonly Cell[], fill: string, color: string | null) => `${lie(around(cells, Q, 4, 13), '#fff3da', LINE)}${flat(around(cells, Q, 5.5, 11.5), fill)}${color ? thread(around(cells, Q, 11, 9), color, 3.2, '8 6.5') : ''}`;

/** Lines on top of each other, wide and faint to narrow and bright, which look like light. */
const shine = (d: string, color: string, wide: number, bright = 0.06) => Array.from({ length: 8 }, (_, i) => `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${bright}" stroke-width="${n1(wide * (1 - i / 8))}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
const STAR = 'M0 -7Q.9 -.9 7 0Q.9 .9 0 7Q-.9 .9 -7 0Q-.9 -.9 0 -7Z';
/** Everything under the pockets: magic cloth, the color of the sky at dusk, with a hem of light. It never changes, so it is drawn once. It stays blank, so that the pieces are what people see. */
export const GROUND = `<defs><radialGradient id="dusk" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#5d5aa6"/><stop offset=".6" stop-color="#454184"/><stop offset="1" stop-color="#322e66"/></radialGradient></defs>`
  + `${shine(roundBox(-11, 30), '#b7a4ff', 26, 0.045)}${box(-11, 30, 'url(#dusk)', `stroke="#241f47" stroke-width="3.6"`)}${shine(roundBox(-3, 24), '#ffd98a', 14, 0.04)}${thread(roundBox(-3, 24), '#ffdf9a', 2.8, '9 7')}`
  + [[-3, -3], [S + 3, -3], [-3, S + 3], [S + 3, S + 3]].map(([x, y]) => `<path d="${STAR}" transform="translate(${x} ${y}) scale(1.7)" fill="#fff3cf" stroke="#241f47" stroke-width="1.2"/>`).join('');
/** Little lights that rise from it: where, how large, and when each begins. They are HTML, so that they cost nothing to move. */
export const MOTES = Array.from({ length: 8 }, (_, i) => `<i style="left:${(i * 61 + 7) % 97}%;top:${(i * 37 + 22) % 92}%;--big:${[8, 13, 10][i % 3]}px;animation-delay:${-(i * 1.7) % 8}s"></i>`).join('');
const LINEN = '#efe8da', LINEN_DARK = '#e3d8c3';
/** The spaces for patches: light cloth full of small cross-stitches, with one line of thread around all that touch. Each space is a square on it in a slightly darker shade, quieter than any patch. */
export const linen = (cells: readonly Cell[]) => `${lie(around(cells, Q, -6, 16), crossed(LINEN), LINE)}${cells.map(([x, y]) => `<rect x="${x * Q + 6}" y="${y * Q + 6}" width="${Q - 12}" height="${Q - 12}" rx="11" fill="${crossed(LINEN_DARK)}"/>`).join('')}<path d="${around(cells, Q, -0.5, 12)}" fill="none" stroke="#a08c6c" stroke-width="2.4" stroke-dasharray="7 5.5" stroke-linecap="round"/>`;
/** The light around the copies of what you wear, below every piece. It is one drawing that patchwork.css blurs, so that lights which meet melt into each other and never add up. It is a layer of its own, because blurring it again with every change is slow. */
export const auras = (pieces: readonly Placed[]) => pieces.map(p => { const slot = wornIn(p.item), color = slot && light(SLOT_COLORS[slot], 0.3); return color ? `<path d="${around(cellsOf(p), Q, 3, 17)}" fill="${color}" stroke="${color}" stroke-width="14"/>` : ''; }).join('');
/** A line of light around a piece, for what is pointed at or in hand. */
export const halo = (cells: readonly Cell[]) => `<g class="halo" fill="none" stroke="#ffe08a" stroke-linejoin="round">${[[16, 0.22], [10, 0.4], [5, 1]].map(([wide, bright]) => `<path d="${around(cells, Q, 3, 14)}" stroke-width="${wide}" stroke-opacity="${bright}"/>`).join('')}</g>`;
/** What is picked: black and white dashes that run around it without a gap where they begin (pathLength is a whole number of them), a little off the cloth. Nothing sewn looks like that, so nobody takes it for a part of the patchwork. alone: the rest steps back. */
export const picks = (cells: readonly Cell[], alone = false) => { const d = around(cells, Q, -6, 18), whole = FIELD * Q + 6, sides = cells.reduce((n, [x, y]) => n + WAYS.filter(([dx, dy]) => !cells.some(c => c[0] === x + dx && c[1] === y + dy)).length, 0); return `${alone ? `<path class="rest" d="M-6 -6H${whole}V${whole}H-6Z${d}" fill="#120d2c" fill-opacity=".4" fill-rule="evenodd"/>` : ''}<g class="picks" fill="none" stroke-linejoin="round"><path d="${d}" stroke="#1d1836" stroke-width="8"/><path class="ants" pathLength="${Math.round((sides * Q + 20) / 22) * 22}" d="${d}" stroke="#fff" stroke-width="4.5"/></g>`; };
/** The edge of a piece that has spirit energy. patchwork.css gives it its color and lets it run. */
/** From the back to the front: its dark edge, its color, and what runs in it. */
export const LAYERS = ['glow', 'line', 'run'] as const;
export type Layer = (typeof LAYERS)[number];
/** An element shines by itself. */
export const edgeLit = (item: ItemId, cells: readonly Cell[], layer: Layer) => elementOf(item) ? '' : `<path class="${layer}" ${layer === 'run' ? `pathLength="${cells.length * 40}"` : ''} d="${outlineOf(item, cells, Q, 5)}"/>`;
/** Where it goes over to the piece beside it, drawn around the middle of their seam, from left to right. */
export const bridge = (layer: Layer) => `<path class="${layer}" d="M-9 -24H9M-9 24H9"/>`;
/** What joins an element patch to something that it changes, around the middle of their seam and pointing to the right. */
export const connector = (color: string) => { const d = 'M-15 -6.5H2V-15L19 0L2 15V6.5H-15Q-19 0 -15 -6.5Z'; return `<path d="${d}" fill="${color}" stroke="#241f47" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="${color}" stroke="#fffbe8" stroke-width="2.4" stroke-linejoin="round"/>`; };
/** Dusk over a piece that steps back, so that nothing below it shows through. */
export const veil = (cells: readonly Cell[]) => `<path class="veil" d="${around(cells, Q, 2.5, 14)}" fill="#3b3776" fill-opacity=".66"/>`;
/** A copy that just appeared: light sews once around it. */
export const appears = (cells: readonly Cell[]) => `${[14, 6].map(wide => `<path class="light" pathLength="100" stroke-width="${wide}" stroke-opacity="${wide > 6 ? 0.35 : 1}" d="${around(cells, Q, 2, 17)}"/>`).join('')}${cells.map(([x, y], i) => `<path class="spark" style="animation-delay:${0.25 + i * 0.12}s" d="${STAR}" transform="translate(${x * Q + (i % 2 ? 52 : 12)} ${y * Q + (i % 2 ? 50 : 14)}) scale(1.8)"/>`).join('')}`;
/** An element is no square: it is its own shape, cut out of felt. A greater one is three that are sewn together, with a golden edge. Its squares have a breath of its color, so that people see which ones it takes, and can be taken hold of everywhere. */
function elementBack(element: Element, cells: readonly Cell[]): string {
  const signs = signsOn(cells, Q), greater = cells.length > 1, { edge, cloth } = ELEMENTS[element];
  return `<path class="cloth" d="${around(cells, Q, 5, 12)}" fill="${edge}" fill-opacity=".3" stroke="${dark(edge, 0.25)}" stroke-opacity=".75" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/><g transform="translate(2.5 3.5)" opacity=".25">${cutOut(element, signs, 4, INK)}</g>${cutOut(element, signs, greater ? 6 : 5, cloth)}${cutOut(element, signs, greater ? 3.8 : 3, greater ? '#ffc93d' : '#fff3da')}`;
}
/** The cloth of a piece, without its picture. */
export function back(item: ItemId, cells: readonly Cell[], helps: Helps = null): string {
  const slot = wornIn(item);
  if (slot) return badge(cells, SLOT_COLORS[slot]);
  const type = typeOf(item), edge = outlineOf(item, cells, Q, 4), trim = trimOf(item, cells, Q, LINE);
  if (type === 'element') return elementBack(elementOf(item)!, cells);
  if (type === 'spell') return `${lie(edge, NIGHT.cloth, dark(NIGHT.cloth, 0.6))}${thread(around(cells, Q, 10, 11, 'cut'), helps ? light(colorOf(helps), 0.45) : NIGHT.edge, 2, '6 5.5')}${trim}`;
  return `${lie(edge, clothFor(helps), LINE)}${thread(around(cells, Q, 11, 9, type === 'chain' ? 'cut' : 'round'), threadOf(helps), 2.2, '6 5.5')}${trim}`;
}
/** Where a patch does harm to what it touches: no thread, but a ragged red tear with a minus on it. Drawn as `seam` is. */
export function torn(): string {
  const edge = (way: number) => [-27, -18, -9, 0, 9, 18, 27].map((y, i) => `${way * (i % 2 ? 9 : 3.5)} ${y}`), d = `M${edge(-1).join('L')}L${edge(1).reverse().join('L')}Z`;
  return `<path d="${d}" fill="#d5281f" stroke="${INK}" stroke-width="${FINE}" stroke-linejoin="round"/><circle r="12.5" fill="#d5281f" stroke="${INK}" stroke-width="${FINE}"/><circle r="10" fill="none" stroke="#ffb3a8" stroke-width="1.6"/><path d="M-5.5 0H5.5" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/>`;
}
/** Where a patch is attached, its cloth and that of the piece beside it become one. Drawn around the middle of the seam, from left to right. from, to: the slot of each, if it is gear. */
export function seam(helps: Helps, from: WearSlot | null, to: WearSlot | null): string {
  const far = 8.5, wide = 27, neck = 23, cloth = clothFor(helps), gear = to ?? from;
  const side = (way: number, slot: WearSlot | null) => {
    const x = way * far, up = `M0 ${-neck}Q${x * 0.45} ${-neck} ${x} ${-wide}`, down = `Q${x * 0.45} ${neck} 0 ${neck}`;
    return `<path d="${up}V${wide}${down}Z" fill="${slot ? SLOT_COLORS[slot] : cloth}"/><path d="${up}M${x} ${wide}${down}" fill="none" stroke="${slot ? dark(SLOT_COLORS[slot], 0.5) : LINE}" stroke-width="${FINE}"/>`;
  };
  // The thread goes down through a hole on one side and comes up on the other, all along the seam. The arrow has the middle.
  const at = [-19.5, -13.5, 13.5, 19.5], color = gear ? dark(SLOT_COLORS[gear], 0.24) : threadOf(helps), d = at.map(y => `M-7.5 ${n1(y - 1.3)}L7.5 ${n1(y + 1.3)}`).join('');
  return `${side(-1, from)}${side(1, to)}<path d="M0 ${-neck + 1}V${neck - 1}" stroke="${INK}" stroke-opacity=".4" stroke-width="2.2"/><path d="M-2 ${-neck + 2}V${neck - 2}" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>`
    + `${at.flatMap(y => [-8, 8].map(x => `<circle cx="${x}" cy="${n1(y + x * 0.17)}" r="2.5" fill="${INK}" opacity=".45"/>`)).join('')}${thread(d, color, 4)}<path d="${d}" fill="none" stroke="${light(color, 0.45)}" stroke-width="1.2" stroke-linecap="round" transform="translate(0 -.9)"/>`;
}
