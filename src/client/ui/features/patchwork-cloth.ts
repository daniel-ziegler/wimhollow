// The cloth, the thread and the seams of the patchwork. Nothing on it is only for show: the kind of stitch says what a patch does (WORKS), and the color of
// thread and cloth says whose gear it helps right now. keyOf() explains that beside it. patchwork.ts draws the arrows, the light and what is gray.
import { WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../../rules/items';
import { cellsOf, FIELD, wornIn, type Cell, type Placed } from '../../../rules/patchwork';
import { around, SLOT_COLORS } from '../kinds';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
/** Outlines here are softer and thinner than ink. */
export const LINE = '#5d4349';
const FINE = 2.6;
/** What a patch helps where it lies: a piece of gear, or the person. Null while it helps nothing, and in the bag. */
export type Helps = WearSlot | 'you' | null;
// ---- what stitches and colors mean ----
type Work = 'stronger' | 'efficacy' | 'faster' | 'wider' | 'twice' | 'health' | 'grudge' | 'guards' | 'link';
const WORK: { readonly [I in ItemId]?: Work } = {
  bramble_thorn: 'stronger', grumpy_stone: 'stronger', ladybird: 'stronger', shy_snail: 'stronger', firefly: 'stronger', magpie_nest: 'stronger', sun_button: 'efficacy', sunflower: 'efficacy', beehive: 'efficacy', hot_coal: 'stronger',
  quick_feather: 'faster', queen_bee: 'faster', puffcap: 'wider', twin_cherry: 'twice', acorn_rattle: 'grudge', bluebell: 'guards',
  balm_leaf: 'health', cloth_heart: 'health', quilted_heart: 'health', gem_heart: 'health',
};
const workOf = (item: ItemId): Work => WORK[item] ?? 'link';
const WORKS: Record<Work, string> = {
  stronger: 'Stronger', efficacy: 'More Efficacy', faster: 'Faster', wider: 'Bigger reach', twice: 'Happens twice',
  health: 'Health', grudge: 'Grudge', guards: 'Less damage taken', link: 'Passes it on',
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
/** Thread lies on the cloth, so it has a little shade below it. */
const thread = (d: string, color: string, wide = 2.6, dash = '') => ['stroke-opacity=".32" transform="translate(.7 1.5)"', ''].map((more, i) => `<path d="${d}" fill="none" stroke="${i ? color : INK}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${dash && `stroke-dasharray="${dash}"`} ${more}/>`).join('');
/** A piece of cloth that lies on the board: its shadow, its line of ink, itself. */
const lie = (d: string, fill: string, line: string) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${FINE}" opacity=".2" transform="translate(3 4)"/><path class="cloth" d="${d}" fill="${fill}" stroke="${line}" stroke-width="${FINE}" stroke-linejoin="round"/>`;
const flat = (d: string, fill: string, more = '') => `<path class="cloth" d="${d}" fill="${fill}" ${more}/>`;
const box = (inset: number, round: number, fill: string, more = '') => `<rect x="${inset}" y="${inset}" width="${S - 2 * inset}" height="${S - 2 * inset}" rx="${round}" fill="${fill}" ${more}/>`;

/** The stitches along the edge of a patch, one kind for each thing that patches do. */
function sewn(work: Work, cells: readonly Cell[], gap: number, round: number, color: string, wide = 2.8): string {
  const at = (step: number, more = 0) => along(cells, gap + more, round, step), line = (more = 0) => around(cells, Q, gap + more, round);
  switch (work) {
    case 'stronger': { const p = at(5.4); return thread(`M${p.slice(0, p.length - p.length % 2).map(([x, y, nx, ny], i) => { const s = i % 2 ? 3.4 : -3.4; return `${n1(x + nx * s)} ${n1(y + ny * s)}`; }).join('L')}Z`, color, wide); }
    // Small suns.
    case 'efficacy': return thread(at(13).map(([x, y]) => [0, 1, 2].map(i => { const a = i / 3 * Math.PI, dx = Math.cos(a) * 4.4, dy = Math.sin(a) * 4.4; return `M${n1(x - dx)} ${n1(y - dy)}L${n1(x + dx)} ${n1(y + dy)}`; }).join('')).join(''), color, wide * 0.8);
    case 'faster': return thread(ticks(at(7.6), 3.2, 3.2, 3), color, wide);
    case 'wider': return thread(`${line(2.6)}${ticks(at(9.6, 2.6), 6.6, 0)}`, color, wide);
    case 'twice': return thread(`${line(-3)}${line(3.4)}`, color, wide, '7 5');
    case 'health': return thread(at(11.4).map(([x, y]) => `M${n1(x - 3.4)} ${n1(y)}h6.8M${n1(x)} ${n1(y - 3.4)}v6.8`).join(''), color, wide);
    case 'grudge': return thread(at(9.4).map(([x, y]) => `M${n1(x)} ${n1(y)}h.01`).join(''), color, 6);
    case 'guards': return thread(at(12).map(([x, y, nx, ny]) => `M${n1(x + ny * 4 + nx * 2.6)} ${n1(y - nx * 4 + ny * 2.6)}L${n1(x - nx * 2.8)} ${n1(y - ny * 2.8)}L${n1(x - ny * 4 + nx * 2.6)} ${n1(y + nx * 4 + ny * 2.6)}`).join(''), color, wide);
    case 'link': return at(10).map(([x, y, nx, ny]) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="4.9" ry="2.9" fill="none" stroke="${color}" stroke-width="${wide * 0.8}" transform="rotate(${n1(Math.atan2(nx, -ny) * 180 / Math.PI)} ${n1(x)} ${n1(y)})"/>`).join('');
  }
}
const roundBox = (i: number, r: number) => `M${i + r} ${i}H${S - i - r}Q${S - i} ${i} ${S - i} ${i + r}V${S - i - r}Q${S - i} ${S - i} ${S - i - r} ${S - i}H${i + r}Q${i} ${S - i} ${i} ${S - i - r}V${i + r}Q${i} ${i} ${i + r} ${i}Z`;

// ---- woven cloth ----
let looms: SVGSVGElement | null = null;
const woven = new Set<string>();
/** Cloth woven from two threads, one over and one under the other. It is one small picture that repeats, because thousands of drawn threads made the page slow. Every picture on the page can use it, so it is kept in one place of its own. */
function weave(down: string, across: string, size = 5): string {
  const id = `weave-${[down, across].map(c => c.slice(1)).join('-')}`;
  if (!woven.has(id)) {
    woven.add(id);
    if (!looms) {
      looms = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      looms.setAttribute('aria-hidden', 'true');
      looms.style.cssText = 'position:absolute;width:0;height:0';
      document.body.append(looms);
    }
    const tile = document.createElement('canvas'), pen = tile.getContext('2d')!;
    tile.width = tile.height = size * 2 * FINER; pen.scale(FINER, FINER);
    pen.fillStyle = dark(mix(down, across, 0.5), 0.1); pen.fillRect(0, 0, size * 2, size * 2);
    for (const [x, y, up] of [[0, 0, true], [size, 0, false], [0, size, false], [size, size, true]] as const) {
      const c = up ? down : across, w = size - 0.5;
      pen.fillStyle = c; pen.beginPath(); pen.roundRect(x + 0.25, y + 0.25, w, w, size * 0.3); pen.fill();
      pen.strokeStyle = light(c, 0.3); pen.lineWidth = size * 0.2; pen.lineCap = 'round'; pen.beginPath();
      if (up) { pen.moveTo(x + size * 0.32, y + size * 0.25); pen.lineTo(x + size * 0.32, y + size * 0.75); } else { pen.moveTo(x + size * 0.25, y + size * 0.32); pen.lineTo(x + size * 0.75, y + size * 0.32); }
      pen.stroke();
    }
    looms.insertAdjacentHTML('beforeend', `<pattern id="${id}" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse"><image href="${tile.toDataURL()}" width="${size * 2}" height="${size * 2}"/></pattern>`);
  }
  return `url(#${id})`;
}
/** How many dots of that picture there are for each point, for sharp screens. */
const FINER = 4;
/** Gear is a badge: woven cloth with a thick edge of thread, one turn beside the other, in the color of its slot. */
const badge = (cells: readonly Cell[], color: string) => `${lie(around(cells, Q, 3, 17), color, dark(color, 0.5))}${flat(around(cells, Q, 11, 11), weave(light(color, 0.67), light(color, 0.55)), `stroke="${dark(color, 0.3)}" stroke-width="1.6"`)}<path d="${ticks(along(cells, 7, 14, 4.6), 3.4, 3.2, 1)}" stroke="${dark(color, 0.28)}" stroke-width="1.5" stroke-linecap="round"/><path d="${ticks(along(cells, 7, 14, 4.6).map(([x, y, a, b]) => [x + b * 1.7, y - a * 1.7, a, b] as const), 2.4, 2, 1)}" stroke="${light(color, 0.35)}" stroke-width="1.1" stroke-linecap="round"/>`;
/** The cloth of a patch. The threads across have the color of the gear that it helps. */
const clothFor = (helps: Helps) => { const across = helps ? light(colorOf(helps), 0.55) : '#f3e3c2'; return weave(mix('#fff3da', across, 0.25), mix('#fff3da', across, 0.8)); };

/** Lines on top of each other, wide and faint to narrow and bright, which look like light. */
const shine = (d: string, color: string, wide: number, bright = 0.06) => Array.from({ length: 8 }, (_, i) => `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${bright}" stroke-width="${n1(wide * (1 - i / 8))}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
const STAR = 'M0 -7Q.9 -.9 7 0Q.9 .9 0 7Q-.9 .9 -7 0Q-.9 -.9 0 -7Z';
/** Everything under the pockets: magic cloth, the color of the sky at dusk, with a hem of light. It never changes, so it is drawn once. It stays blank, so that the pieces are what people see. */
export const GROUND = `<defs><radialGradient id="dusk" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#5d5aa6"/><stop offset=".6" stop-color="#454184"/><stop offset="1" stop-color="#322e66"/></radialGradient></defs>`
  + `${shine(roundBox(-11, 30), '#b7a4ff', 26, 0.045)}${box(-11, 30, 'url(#dusk)', `stroke="#241f47" stroke-width="3.6"`)}${shine(roundBox(-3, 24), '#ffd98a', 14, 0.04)}${thread(roundBox(-3, 24), '#ffdf9a', 2.8, '9 7')}`
  + [[-3, -3], [S + 3, -3], [-3, S + 3], [S + 3, S + 3]].map(([x, y]) => `<path d="${STAR}" transform="translate(${x} ${y}) scale(1.7)" fill="#fff3cf" stroke="#241f47" stroke-width="1.2"/>`).join('');
/** Little lights that rise from it: where, how large, and when each begins. They are HTML, so that they cost nothing to move. */
export const MOTES = Array.from({ length: 8 }, (_, i) => `<i style="left:${(i * 61 + 7) % 97}%;top:${(i * 37 + 22) % 92}%;--big:${[8, 13, 10][i % 3]}px;animation-delay:${-(i * 1.7) % 8}s"></i>`).join('');
/** How clearly each space shows on the light cloth, from faint to strong. "plain" shows none of them until something is in hand. */
export const SPACE_LOOKS = { plain: 'Plain', seams: 'Seams', squares: 'Squares', pockets: 'Soft pockets' } as const;
export type SpaceLook = keyof typeof SPACE_LOOKS;
const LINEN = '#efe8da', LINEN_DARK = '#e3d8c3', LINEN_THREAD = '#b5a587';
/** The spaces for patches: light cloth with one line of thread around all that touch. Each space shows on it, but quieter than any patch. held: something is in hand that goes there. */
export function linen(cells: readonly Cell[], look: SpaceLook, held = false): string {
  const has = new Set(cells.map(c => c.join())), lines = look === 'seams' || look === 'plain' && held;
  const between = !lines ? '' : cells.flatMap(([x, y]) => [...(has.has(`${x + 1},${y}`) ? [`M${(x + 1) * Q} ${y * Q + 9}v${Q - 18}`] : []), ...(has.has(`${x},${y + 1}`) ? [`M${x * Q + 9} ${(y + 1) * Q}h${Q - 18}`] : [])]).join('');
  const each = look !== 'squares' && look !== 'pockets' ? '' : cells.map(([cx, cy]) => {
    const x = cx * Q, y = cy * Q, square = `<rect x="${x + 6}" y="${y + 6}" width="${Q - 12}" height="${Q - 12}" rx="11" fill="${LINEN_DARK}" ${look === 'pockets' ? `stroke="${LINEN_THREAD}" stroke-opacity=".7" stroke-width="1.8"` : ''}/>`;
    return look === 'squares' ? square : `${square}<path d="M${x + 14} ${y + 16}Q${x + 32} ${y + 21} ${x + 50} ${y + 16}" fill="none" stroke="${LINEN_THREAD}" stroke-width="3" stroke-linecap="round"/><path d="M${x + 13} ${y + 25}V${y + 42}Q${x + 13} ${y + 51} ${x + 22} ${y + 51}H${x + 42}Q${x + 51} ${y + 51} ${x + 51} ${y + 42}V${y + 25}" fill="none" stroke="${LINEN_THREAD}" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>`;
  }).join('');
  return `${lie(around(cells, Q, -6, 16), LINEN, LINE)}${each}${between && `<path d="${between}" stroke="${LINEN_THREAD}" stroke-width="2.6" stroke-dasharray="${look === 'seams' ? '6 5' : '2 7'}" stroke-linecap="round"/>`}<path d="${around(cells, Q, -0.5, 12)}" fill="none" stroke="#a08c6c" stroke-width="2.4" stroke-dasharray="7 5.5" stroke-linecap="round"/>`;
}
/** The light around the copies of what you wear, below every piece. It is one drawing that patchwork.css blurs, so that lights which meet melt into each other and never add up. It is a layer of its own, because blurring it again with every change is slow. */
export const auras = (pieces: readonly Placed[]) => pieces.map(p => { const slot = wornIn(p.item), color = slot && light(SLOT_COLORS[slot], 0.3); return color ? `<path d="${around(cellsOf(p), Q, 3, 17)}" fill="${color}" stroke="${color}" stroke-width="14"/>` : ''; }).join('');
/** A line of light around a piece, for what is pointed at or in hand. */
export const halo = (cells: readonly Cell[]) => `<g class="halo" fill="none" stroke="#ffe08a" stroke-linejoin="round">${[[16, 0.22], [10, 0.4], [5, 1]].map(([wide, bright]) => `<path d="${around(cells, Q, 3, 14)}" stroke-width="${wide}" stroke-opacity="${bright}"/>`).join('')}</g>`;
/** Dusk over a piece that steps back, so that nothing below it shows through. */
export const veil = (cells: readonly Cell[]) => `<path class="veil" d="${around(cells, Q, 2.5, 14)}" fill="#3b3776" fill-opacity=".66"/>`;
/** A copy that just appeared: light sews once around it. */
export const appears = (cells: readonly Cell[]) => `${[14, 6].map(wide => `<path class="light" pathLength="100" stroke-width="${wide}" stroke-opacity="${wide > 6 ? 0.35 : 1}" d="${around(cells, Q, 2, 17)}"/>`).join('')}${cells.map(([x, y], i) => `<path class="spark" style="animation-delay:${0.25 + i * 0.12}s" d="${STAR}" transform="translate(${x * Q + (i % 2 ? 52 : 12)} ${y * Q + (i % 2 ? 50 : 14)}) scale(1.8)"/>`).join('')}`;
/** The cloth of a piece, without its picture. */
export function back(item: ItemId, cells: readonly Cell[], helps: Helps = null): string {
  const slot = wornIn(item);
  if (slot) return badge(cells, SLOT_COLORS[slot]);
  return `${lie(around(cells, Q, 4, 13), '#fff3da', LINE)}${flat(around(cells, Q, 5.5, 11.5), clothFor(helps))}${sewn(workOf(item), cells, 11, 9, threadOf(helps), 3.2)}`;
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

/** What the thread says, for a card beside the board. */
export function keyOf(): string {
  const strip = (work: Work, color: string) => { const id = `<svg viewBox="0 6 64 20" aria-hidden="true"><svg x="0" y="0" width="64" height="64" viewBox="0 0 64 64">${sewn(work, [[-1, 0], [0, 0], [1, 0]], 16, 4, color, 3.4)}</svg></svg>`; return id; };
  const stitches = (Object.keys(WORKS) as Work[]).map(work => `<span>${strip(work, '#6b4a34')}${WORKS[work]}</span>`).join('');
  const colors = `<h3>Color: what it helps</h3><p class="colors">${WEAR_SLOTS.map(slot => `<span><i style="background:${SLOT_COLORS[slot]}"></i>${WEAR[slot]}</span>`).join('')}<span><i style="background:${colorOf('you')}"></i>You</span></p>`;
  return `<section class="stitch-key"><div><h3>Stitch: what it does</h3><p>${stitches}</p>${colors}</div></section>`;
}
