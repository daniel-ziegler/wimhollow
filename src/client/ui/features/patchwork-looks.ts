// Sewn looks for the patchwork board, to choose one from. Only ?dev shows them, with the switch at the foot of the page "Board". Everyone else sees the board as it was.
// A look says how the board's ground, its pockets and whatever lies on it are sewn. What they mean stays the same in all: the slot's color goes around what
// people wear, charms, connectors and hearts each have a cloth of their own, and patchwork.ts draws the arrows, the light and what is gray.
import { WEAR_SLOTS, type ItemId, type WearSlot } from '../../../rules/items';
import { FIELD, wornIn, type Cell } from '../../../rules/patchwork';
import { around, kindOf, SLOT_COLORS } from '../kinds';
import './patchwork-looks.css';

const Q = 64, S = FIELD * Q, INK = '#1d1830';
type Sort = 'charm' | 'connector' | 'heart';
export interface SewnLook {
  readonly name: string;
  /** Everything under the pockets. It never changes. */
  readonly ground: string;
  pocket(cells: readonly Cell[]): string;
  back(item: ItemId, cells: readonly Cell[]): string;
  /** The color of the stitches that hold an attached patch to its piece. */
  readonly thread: string;
  /** The ground is light, so what lights up on it is dark. */
  readonly pale?: true;
}

// ---- colors ----
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const dark = (c: string, t = 0.3) => mix(c, INK, t), light = (c: string, t = 0.3) => mix(c, '#fff6e0', t);
/** The same numbers every time, so that a quilt never changes. */
function dice(seed: number) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

// ---- cloth ----
let prints = '';
/** A printed cloth. Returns how to fill with it. */
function print(id: string, size: number, color: string, inside: string, turn = 0): string {
  prints += `<pattern id="sewn-${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${turn})"><rect width="${size}" height="${size}" fill="${color}"/>${inside}</pattern>`;
  return `url(#sewn-${id})`;
}
const dots = (id: string, c: string, d: string, size = 14, r = 2) => print(id, size, c, `<g fill="${d}"><circle cx="${size / 4}" cy="${size / 4}" r="${r}"/><circle cx="${size * 0.75}" cy="${size * 0.75}" r="${r}"/></g>`);
const gingham = (id: string, c: string, d: string, size = 12) => print(id, size, c, `<path d="M0 0H${size}V${size / 2}H0ZM0 0V${size}H${size / 2}V0Z" fill="${d}" fill-opacity=".5"/>`);
const stripes = (id: string, c: string, d: string, size = 10, turn = 0, wide = 0.4) => print(id, size, c, `<rect width="${size * wide}" height="${size}" fill="${d}"/>`, turn);
const sprigs = (id: string, c: string, flower: string, leaf: string, size = 22) => print(id, size, c, [[size * 0.27, size * 0.3], [size * 0.77, size * 0.8]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0q-1 5-5 6M0 1q3 1 5 5" fill="none" stroke="${leaf}" stroke-width="1.6" stroke-linecap="round"/><g fill="${flower}"><circle cx="-2" r="2"/><circle cx="2" r="2"/><circle cy="-2" r="2"/><circle cy="2" r="2"/></g></g>`).join(''));
const plaid = (id: string, c: string, d: string, e: string, size = 20) => print(id, size, c, `<path d="M0 5H${size}M5 0V${size}" stroke="${d}" stroke-width="6" stroke-opacity=".5"/><path d="M0 14H${size}M14 0V${size}" stroke="${e}" stroke-width="1.6"/>`);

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
const crosses = (line: readonly At[], r: number) => line.map(([x, y]) => `M${n1(x - r)} ${n1(y - r)}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}`).join('');
/** Cut with zigzag scissors. */
const pinked = (line: readonly At[], tall: number) => `M${line.map(([x, y, nx, ny], i) => { const [bx, by] = line[(i + 1) % line.length]!; return `${n1(x)} ${n1(y)}L${n1((x + bx) / 2 + nx * tall)} ${n1((y + by) / 2 + ny * tall)}`; }).join('L')}Z`;
const scalloped = (line: readonly At[]) => `M${n1(line[0]![0])} ${n1(line[0]![1])}${line.map(([x, y], i) => { const [bx, by] = line[(i + 1) % line.length]!, r = Math.hypot(bx - x, by - y) * 0.54; return `A${n1(r)} ${n1(r)} 0 0 1 ${n1(bx)} ${n1(by)}`; }).join('')}Z`;
/** Thread lies on the cloth, so it has a little shade below it. */
const thread = (d: string, color: string, wide = 2.6, dash = '') => ['stroke-opacity=".32" transform="translate(.7 1.5)"', ''].map((more, i) => `<path d="${d}" fill="none" stroke="${i ? color : INK}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${dash && `stroke-dasharray="${dash}"`} ${more}/>`).join('');
/** A piece of cloth that lies on the board: its shadow, its line of ink, itself. */
const lie = (d: string, fill: string, ink = 4, far = 4) => `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${ink}" opacity=".3" transform="translate(${far} ${far + 1})"/><path class="cloth" d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"/>`;
const flat = (d: string, fill: string, more = '') => `<path class="cloth" d="${d}" fill="${fill}" ${more}/>`;
const field = Array.from({ length: FIELD * FIELD }, (_, i): Cell => [i % FIELD, Math.floor(i / FIELD)]);
const middles = (draw: (x: number, y: number) => string) => field.map(([x, y]) => draw((x + 0.5) * Q, (y + 0.5) * Q)).join('');
const box = (inset: number, round: number, fill: string, more = '') => `<rect x="${inset}" y="${inset}" width="${S - 2 * inset}" height="${S - 2 * inset}" rx="${round}" fill="${fill}" ${more}/>`;
const inkBox = (inset: number, round: number, fill: string, wide = 5) => box(inset, round, fill, `stroke="${INK}" stroke-width="${wide}"`);
prints += `<clipPath id="sewn-inside"><rect width="${S}" height="${S}" rx="18"/></clipPath>`;
const inside = (what: string) => `<g clip-path="url(#sewn-inside)">${what}</g>`;
/** A sewn pocket in each square: its cloth, open at the top, with a hem. */
const bags = (cells: readonly Cell[], fill: string, hem: string, open: string, stitch: string, more: (x: number, y: number) => string = () => '') => cells.map(([cx, cy]) => {
  const x = cx * Q, y = cy * Q;
  return `<path d="M${x + 11} ${y + 11}H${x + 53}V${y + 24}H${x + 11}Z" fill="${open}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M${x + 9} ${y + 18}H${x + 55}V${y + 42}Q${x + 55} ${y + 55} ${x + 42} ${y + 55}H${x + 22}Q${x + 9} ${y + 55} ${x + 9} ${y + 42}Z" fill="${fill}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M${x + 9} ${y + 18}H${x + 55}V${y + 26}H${x + 9}Z" fill="${hem}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${more(x, y)}${thread(`M${x + 14} ${y + 31}V${y + 41}Q${x + 14} ${y + 50} ${x + 23} ${y + 50}H${x + 41}Q${x + 50} ${y + 50} ${x + 50} ${y + 41}V${y + 31}`, stitch, 1.8, '4.5 4')}`;
}).join('');
const slots = <T>(make: (slot: WearSlot, color: string) => T) => Object.fromEntries(WEAR_SLOTS.map(slot => [slot, make(slot, SLOT_COLORS[slot])])) as Record<WearSlot, T>;
const sortOf = (item: ItemId): Sort => { const kind = kindOf(item); return kind === 'connector' || kind === 'heart' ? kind : 'charm'; };

// ---- 1. squares of many prints, and a striped binding ----
function scrap(): SewnLook {
  const roll = dice(41), cloths = [
    sprigs('s-plum', '#74506f', '#e3a9bd', '#a98da0'), dots('s-teal', '#2f7072', '#8fc9b4', 13, 1.7), gingham('s-blue', '#4c639a', '#7f97c8', 14), sprigs('s-moss', '#5d7a52', '#f2d98d', '#94ab72'),
    stripes('s-rust', '#9a5a4b', '#b97a62', 9, 45), dots('s-ocher', '#a07a3c', '#e2c179', 16, 2.2), plaid('s-pine', '#2c5f63', '#3f7f7c', '#87b9a4', 22), sprigs('s-rose', '#a35d72', '#f4ced0', '#7d4560'),
  ];
  let before = -1;
  const row: number[] = [];
  const blocks = field.map(([x, y], i) => {
    let n = 0;
    do n = Math.floor(roll() * cloths.length); while (n === before || n === row[i - FIELD]);
    before = row[i] = n;
    const [l, t] = [x * Q, y * Q];
    return `<rect x="${l}" y="${t}" width="${Q}" height="${Q}" fill="${cloths[n]}"/><path d="M${l + Q} ${t}V${t + Q}H${l}L${l + 5} ${t + Q - 5}H${l + Q - 5}V${t + 5}Z" fill="${INK}" opacity=".22"/><path d="M${l} ${t + Q}V${t}H${l + Q}L${l + Q - 3} ${t + 3}H${l + 3}V${t + Q - 3}Z" fill="#fff6e0" opacity=".2"/>`;
  }).join('');
  const seams = Array.from({ length: FIELD - 1 }, (_, i) => `M${(i + 1) * Q} 0V${S}M0 ${(i + 1) * Q}H${S}`).join('');
  const quilting = field.map(([x, y]) => `M${x * Q + 9} ${y * Q + 9}h46v46h-46z`).join('');
  const bind = stripes('s-bind', '#d9604c', '#f7dfb4', 14, 45, 0.36);
  const rings = slots((s, c) => gingham(`s-${s}`, c, light(c, 0.55), 10));
  const kinds: Record<Sort, readonly [string, string]> = { charm: [sprigs('s-charm', '#fdf3dc', '#f8d9c6', '#e4e3c0', 24), '#c4524a'], connector: [plaid('s-connector', '#d9a866', '#c08a4a', '#f3d9a4', 16), '#6b3f2a'], heart: [dots('s-heart', '#f3a9ae', '#fff0ea', 12, 2.2), '#a83a55'] };
  const bag = gingham('s-bag', '#5fa9a0', '#a5dccb', 12);
  return {
    name: 'Scrap quilt', thread: '#fff3c0',
    ground: `${inkBox(-9, 28, bind)}${inkBox(1, 20, '#2c5f63', 3)}${inside(`${blocks}<rect width="${S}" height="${S}" fill="#1d2a48" opacity=".2"/><path d="${seams}" stroke="${INK}" stroke-width="2.4" opacity=".75"/>${`<path d="${quilting}" fill="none" stroke="#fff3d6" stroke-width="1.7" stroke-dasharray="5 4.2" stroke-linecap="round" opacity=".45"/>`}`)}${box(1, 20, 'none', `stroke="${INK}" stroke-width="3"`)}`,
    pocket: cells => `${lie(around(cells, Q, 4, 8), '#2f7f83', 3.4, 2)}${bags(cells, bag, '#f7e6bf', '#143c4c', '#fff6e0')}`,
    back(item, cells) {
      const slot = wornIn(item), edge = around(cells, Q, 3, 9);
      if (slot) return `${lie(edge, rings[slot])}${flat(around(cells, Q, 12, 6), '#fbf3dc', `stroke="${INK}" stroke-width="2"`)}${thread(around(cells, Q, 16, 4), SLOT_COLORS[slot], 2, '5 4')}`;
      const [cloth, sewn] = kinds[sortOf(item)];
      return `${lie(edge, cloth)}${thread(ticks(along(cells, 6, 8, 10.6), 6, 4, 1.5), sewn, 2.8)}`;
    },
  };
}

// ---- 2. a star of triangles in light cloth, and every piece framed like a block of its own ----
function star(): SewnLook {
  const cream = sprigs('t-cream', '#f4e8c8', '#ecd2a4', '#dfe0b8', 26), sky = dots('t-sky', '#b5dccd', '#e2f3e4', 12, 1.6), sea = dots('t-sea', '#6fb5a9', '#a9dccb', 11, 1.5), rose = sprigs('t-rose', '#f0a893', '#fbdcc6', '#d98875', 22), sun = dots('t-sun', '#f3ce78', '#fbe8b4', 12, 1.8), wine = dots('t-wine', '#b9617c', '#e5a5b0', 11, 1.5);
  const mid = (FIELD - 1) / 2, near = [wine, rose, sun, sky], far = [wine, cream, sea, cream];
  const blocks = field.map(([x, y]) => {
    const cx = x - mid, cy = y - mid, ring = Math.max(Math.abs(cx), Math.abs(cy)), l = x * Q, t = y * Q, r = l + Q, b = t + Q;
    if (!ring) return `<path d="M${l} ${t}H${r}V${b}H${l}Z" fill="${sun}"/><path d="M${l + 32} ${t}L${r} ${t + 32}L${l + 32} ${b}L${l} ${t + 32}Z" fill="${wine}"/>`;
    const base = `<path d="M${l} ${t}H${r}V${b}H${l}Z" fill="${far[ring]}"/>`;
    // On the axes a flying goose points out, beside them half a square points in.
    if (!cx || !cy) { const [dx, dy] = [Math.sign(cx), Math.sign(cy)], mx = l + 32, my = t + 32; return `${base}<path d="M${mx + dx * 32} ${my + dy * 32}L${mx - dx * 32 - dy * 32} ${my - dy * 32 + dx * 32}L${mx - dx * 32 + dy * 32} ${my - dy * 32 - dx * 32}Z" fill="${near[ring]}"/>`; }
    const px = cx > 0 ? l : r, py = cy > 0 ? t : b, qx = cx > 0 ? r : l, qy = cy > 0 ? b : t;
    return `${base}<path d="M${px} ${py}L${qx} ${py}L${px} ${qy}Z" fill="${near[ring]}"/>`;
  }).join('');
  const lines = field.map(([x, y]) => `M${x * Q} ${y * Q}h${Q}v${Q}`).join('');
  const stitch = [0.6, 1.6, 2.6, 3.6].map(n => { const c = S / 2, r = n * Q * 1.32; return `M${c} ${c - r}L${c + r} ${c}L${c} ${c + r}L${c - r} ${c}Z`; }).join('');
  // Small geese fly around the edge.
  const goose = 16, geese = [0, 90, 180, 270].map(turn => `<g transform="rotate(${turn} ${S / 2} ${S / 2})">${Array.from({ length: S / goose }, (_, i) => `<path d="M${i * goose} 0l${goose} -6.5l${-goose} -6.5z" fill="${i % 2 ? '#f7e6bf' : '#f2b63d'}"/>`).join('')}</g>`).join('');
  const frames = slots((s, c) => stripes(`t-${s}`, c, light(c, 0.22), 8, 45, 0.5));
  const kinds: Record<Sort, readonly [string, string, string]> = { charm: [dots('t-charm', '#2f7f83', '#8fd8c4', 9, 1.3), '#fffaeb', '#2f7f83'], connector: [stripes('t-connector', '#8a5240', '#b0714a', 7, 45, 0.5), '#f1cf98', '#8a5240'], heart: [gingham('t-heart', '#c94f86', '#f3b3c8', 9), '#fbd9dc', '#c94f86'] };
  const bag = stripes('t-bag', '#3f8f93', '#5fb0a8', 12, 0, 0.5);
  return {
    name: 'Star quilt', pale: true, thread: '#c4524a',
    ground: `${inkBox(-14, 24, '#8f3352')}${geese}${inside(`${blocks}<path d="${lines}" fill="none" stroke="#7a5130" stroke-width="1.4" opacity=".45"/><path d="${stitch}" fill="none" stroke="#7a5130" stroke-width="1.7" stroke-dasharray="5 4.4" stroke-linecap="round" opacity=".5"/>`)}${box(0, 18, 'none', `stroke="${INK}" stroke-width="3"`)}`,
    pocket: cells => `${lie(around(cells, Q, 4, 6), '#1f5768', 3.4, 2)}${bags(cells, bag, '#fbf3dc', '#123a4a', '#fbf3dc')}`,
    back(item, cells) {
      const slot = wornIn(item), [frame, inner, seam] = slot ? [frames[slot], '#fffaeb', dark(SLOT_COLORS[slot], 0.15)] : kinds[sortOf(item)], round = slot ? 4 : 3;
      return `${lie(around(cells, Q, 3, round + 2), frame)}${flat(around(cells, Q, slot ? 13 : 11, round), inner, `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`)}${thread(around(cells, Q, slot ? 17 : 15, 2), seam, 1.9, '4.5 4')}`;
    },
  };
}

// ---- 3. thick felt, cut with scissors and sewn on by hand ----
function felt(): SewnLook {
  const whole: Cell[] = field, wool = '#4c7d5a', deep = '#386349';
  const bloom = (x: number, y: number, r: number, c: string, d: string, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})">${Array.from({ length: 5 }, (_, i) => `<ellipse cy="${-r * 0.62}" rx="${r * 0.4}" ry="${r * 0.5}" transform="rotate(${i * 72})" fill="${c}" stroke="${dark(c, 0.45)}" stroke-width="1.8"/>`).join('')}<circle r="${r * 0.32}" fill="${d}" stroke="${dark(d, 0.4)}" stroke-width="1.8"/></g>`;
  const leaf = (x: number, y: number, long: number, turn: number, c = '#8fbf6a') => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 0Q${long * 0.45} ${-long * 0.42} ${long} 0Q${long * 0.45} ${long * 0.42} 0 0Z" fill="${c}" stroke="${dark(c, 0.45)}" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 0H${long - 6}" stroke="#f3e9b8" stroke-width="1.6" stroke-dasharray="4 3.4" stroke-linecap="round"/></g>`;
  const corner = `${leaf(30, 30, 40, 8)}${leaf(30, 30, 40, 82, '#6fae7d')}${leaf(32, 32, 30, 45, '#a9c96f')}${bloom(28, 28, 21, '#ef8d6f', '#ffdf86', 10)}`, corner2 = `${leaf(30, 30, 38, 4, '#6fae7d')}${leaf(30, 30, 38, 86)}${bloom(28, 28, 20, '#e27fa6', '#fff3c0', 30)}`;
  const grid = field.filter(([x, y]) => !((x === 0 || x === 6) && (y === 0 || y === 6))).map(([x, y]) => `M${x * Q + 28} ${y * Q + 28}l8 8m0 -8l-8 8`).join('');
  const kinds: Record<Sort, readonly [string, string]> = { charm: ['#fbeed0', '#e0704f'], connector: ['#d99c56', '#fff0cc'], heart: ['#f2909c', '#fff0ea'] };
  const blanket = (cells: readonly Cell[], gap: number, round: number, color: string, step = 12.8) => thread(`${around(cells, Q, gap, round)}${ticks(along(cells, gap, round, step), 0, 7.5)}`, color, 2.7);
  return {
    name: 'Cut felt', thread: '#ffe7a3',
    ground: `<path d="${scalloped(along(whole, -3, 24, 20.6))}" fill="#f3d9a4" stroke="${INK}" stroke-width="5"/>${inkBox(1, 24, wool, 3)}${thread(ticks(along(whole, 1, 24, 15), 1, 9), '#c4524a', 3)}${box(1, 24, 'none', 'stroke="#c4524a" stroke-width="3"')}
      ${corner}<g transform="translate(${S} ${S}) rotate(180)">${corner}</g><g transform="translate(${S} 0) rotate(90)">${corner2}</g><g transform="translate(0 ${S}) rotate(-90)">${corner2}</g><path d="${grid}" stroke="#8fc08a" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>`,
    pocket: cells => `${flat(around(cells, Q, 3, 15), deep, `stroke="${INK}" stroke-width="3"`)}${cells.map(([cx, cy]) => { const x = cx * Q, y = cy * Q; return `<path d="M${x + 12} ${y + 12}H${x + 52}V${y + 30}H${x + 12}Z" fill="#1c3b33"/><path d="M${x + 9} ${y + 19}Q${x + 32} ${y + 29} ${x + 55} ${y + 19}V${y + 41}Q${x + 55} ${y + 55} ${x + 41} ${y + 55}H${x + 23}Q${x + 9} ${y + 55} ${x + 9} ${y + 41}Z" fill="#7dbf9a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${thread(ticks(spread([[x + 9, y + 24], [x + 9, y + 43], [x + 13, y + 51], [x + 21, y + 55], [x + 43, y + 55], [x + 51, y + 51], [x + 55, y + 43], [x + 55, y + 22]], 8.6).map(([a, b, c, d]) => [a, b, -c, -d] as const), 0, 6), '#fff3c0', 2.3)}`; }).join('')}`,
    back(item, cells) {
      const slot = wornIn(item);
      if (slot) { const c = SLOT_COLORS[slot]; return `${lie(scalloped(along(cells, 5.5, 14, 11.6)), c)}${flat(around(cells, Q, 12, 12), '#fbf3dc', `stroke="${dark(c, 0.45)}" stroke-width="2"`)}${thread(around(cells, Q, 16, 9), c, 2.6, '6 5')}`; }
      const [cloth, sewn] = kinds[sortOf(item)];
      return `${lie(pinked(along(cells, 5.5, 13, 7.2), 3.4), cloth)}${blanket(cells, 9.5, 11, sewn)}`;
    },
  };
}

// ---- 4. indigo cloth, mended with white running stitches ----
function indigo(): SewnLook {
  const roll = dice(23), white = '#f4ecd8', blues = ['#24386b', '#2c4680', '#1f2f5a', '#365492', '#29416f'];
  // Each pattern is one thread that goes in and out. a: a tile of 32.
  const patterns = [
    'M0 4H32M0 12H32M0 20H32M0 28H32', 'M4 0V32M12 0V32M20 0V32M28 0V32', 'M16 11v10M11 16h10M0 11v10M32 11v10M11 0h10M11 32h10',
    'M0 16a16 16 0 0 1 32 0M8 16a8 8 0 0 1 16 0M-16 32a16 16 0 0 1 32 0M16 32a16 16 0 0 1 32 0M-8 32a8 8 0 0 1 16 0M24 32a8 8 0 0 1 16 0', 'M0 0L32 32M32 0L0 32M16 0L32 16L16 32L0 16Z', 'M0 8H8V0M8 32V24H24V8H32M24 0V8M0 24H8M24 24H32M24 24V32',
  ].map((d, i) => { prints += `<pattern id="sewn-i-${i}" width="32" height="32" patternUnits="userSpaceOnUse"><path d="${d}" fill="none" stroke="${white}" stroke-width="1.7" stroke-linecap="round" ${i === 2 ? '' : 'stroke-dasharray="4.4 3.6"'}/></pattern>`; return `url(#sewn-i-${i})`; });
  // Scraps of one to three squares, laid edge to edge.
  const taken = new Set<string>(), scraps: string[] = [];
  let last = -1;
  for (const [x, y] of field) {
    if (taken.has(`${x},${y}`)) continue;
    let wide = 1 + Math.floor(roll() * 2.6), tall = 1 + Math.floor(roll() * 2.2);
    while (x + wide > FIELD || Array.from({ length: wide }, (_, i) => taken.has(`${x + i},${y}`)).some(Boolean)) wide--;
    if (y + tall > FIELD) tall = FIELD - y;
    for (let i = 0; i < wide; i++) for (let j = 0; j < tall; j++) taken.add(`${x + i},${y + j}`);
    let n = 0;
    do n = Math.floor(roll() * patterns.length); while (n === last);
    last = n;
    const at = `x="${x * Q}" y="${y * Q}" width="${wide * Q}" height="${tall * Q}"`;
    scraps.push(`<rect ${at} fill="${blues[Math.floor(roll() * blues.length)]}" stroke="${INK}" stroke-width="2.4"/><rect ${at} fill="${patterns[n]}" opacity=".4"/>`);
  }
  const kinds: Record<Sort, readonly [string, string]> = { charm: ['#f6eedb', '#2c4680'], connector: ['#cfa877', '#4a2c22'], heart: ['#eba3a0', '#8f3352'] };
  /** Rows of stitches, one inside the other. */
  const rows = (cells: readonly Cell[], color: string) => `${thread(around(cells, Q, 8, 5), color, 2.2, '5.5 4')}${thread(around(cells, Q, 13, 3), color, 2.2, '5.5 4')}`;
  return {
    name: 'Indigo mending', thread: '#fff8e4',
    ground: `${inkBox(-9, 16, '#e9dcc0')}${thread(`M4 -4.5H${S - 4}M4 ${S + 4.5}H${S - 4}M-4.5 4V${S - 4}M${S + 4.5} 4V${S - 4}`, '#2c4680', 2.4, '9 6')}${inkBox(0, 6, blues[0]!, 3)}<g clip-path="url(#sewn-square)">${scraps.join('')}</g>${box(0, 6, 'none', `stroke="${INK}" stroke-width="3"`)}${middles((x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${white}" opacity=".8"/>`)}`,
    pocket: cells => `${lie(around(cells, Q, 4, 3), '#6f93c4', 3.2, 2)}${cells.map(([cx, cy]) => { const x = cx * Q, y = cy * Q; return `<path d="M${x + 10} ${y + 10}H${x + 54}V${y + 24}H${x + 10}Z" fill="#141f42"/><path d="M${x + 10} ${y + 20}H${x + 54}V${y + 54}H${x + 10}Z" fill="#8fb0d8" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${thread(`M${x + 14} ${y + 25}H${x + 50}M${x + 14} ${y + 32}H${x + 50}M${x + 14} ${y + 39}H${x + 50}M${x + 14} ${y + 46}H${x + 50}`, '#fff8e4', 1.9, '4.6 4')}`; }).join('')}`,
    back(item, cells) {
      const slot = wornIn(item);
      if (slot) { const c = SLOT_COLORS[slot]; return `${lie(around(cells, Q, 3, 5), c)}${thread(around(cells, Q, 7.5, 3), '#fff8e4', 2.2, '5.5 4')}${flat(around(cells, Q, 12.5, 3), '#f6eedb', `stroke="${INK}" stroke-width="2"`)}${thread(around(cells, Q, 16.5, 2), '#2c4680', 1.9, '5 4')}`; }
      const [cloth, sewn] = kinds[sortOf(item)];
      return `${lie(around(cells, Q, 4, 3), cloth)}${rows(cells, sewn)}`;
    },
  };
}
prints += `<clipPath id="sewn-square"><rect width="${S}" height="${S}" rx="6"/></clipPath>`;

// ---- 5. linen in a wooden hoop, with everything embroidered on it ----
function hoop(): SewnLook {
  const linen = print('h-linen', 8, '#ecdcb6', '<path d="M0 0H4V4H0ZM4 4H8V8H4Z" fill="#e6d4aa"/>'), shade = print('h-shade', 8, '#c9b384', '<path d="M0 0H4V4H0ZM4 4H8V8H4Z" fill="#c2ab7a"/>');
  const flower = (x: number, y: number, c: string, d = '#f2b63d') => `<g transform="translate(${x} ${y})" stroke-linecap="round">${Array.from({ length: 6 }, (_, i) => `<path d="M0 -4V-9" transform="rotate(${i * 60})" stroke="${dark(c, 0.35)}" stroke-width="6.4"/>`).join('')}${Array.from({ length: 6 }, (_, i) => `<path d="M0 -4V-9" transform="rotate(${i * 60})" stroke="${c}" stroke-width="4.4"/>`).join('')}<circle r="3.6" fill="${d}" stroke="${dark(d, 0.4)}" stroke-width="1.4"/></g>`;
  const leaves = (line: readonly At[]) => line.map(([x, y, nx, ny], i) => { const s = i % 2 ? 1 : -1, tx = -ny, ty = nx; return `M${n1(x)} ${n1(y)}Q${n1(x + nx * s * 9)} ${n1(y + ny * s * 9)} ${n1(x + nx * s * 10 + tx * 9)} ${n1(y + ny * s * 10 + ty * 9)}Q${n1(x + tx * 9)} ${n1(y + ty * 9)} ${n1(x)} ${n1(y)}Z`; }).join('');
  const vine = (d: (readonly [number, number])[]) => { const line = spread(d, 3), stem = `M${line.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L')}`, some = line.filter((_, i) => i % 6 === 3); return `${thread(stem, '#3a8152', 2.6)}<path d="${leaves(some)}" fill="#67a457" stroke="#2f6b45" stroke-width="1.5" stroke-linejoin="round"/>`; };
  const wave = (n: number, at: (t: number) => readonly [number, number]) => Array.from({ length: n + 1 }, (_, i) => at(i / n));
  const garden = [0, 180].map(turn => `<g transform="rotate(${turn} ${S / 2} ${S / 2})">${vine(wave(40, t => [20 + t * 200, 22 + Math.sin(t * 9) * 8]))}${vine(wave(40, t => [22 + Math.sin(t * 9 + 2) * 8, 20 + t * 200]))}${flower(24, 24, '#e2607a')}${flower(96, 16, '#8b78d8')}${flower(168, 28, '#f0885e')}${flower(16, 100, '#5a97d6')}${flower(30, 172, '#e27fa6')}</g>`).join('');
  const kinds: Record<Sort, readonly [string, string]> = { charm: ['#fffaeb', '#2f8f8a'], connector: ['#f0cd92', '#96603a'], heart: ['#fbd3d2', '#d24a68'] };
  /** A thick edge of threads, one beside the other. */
  const satin = (cells: readonly Cell[], gap: number, round: number, wide: number, color: string) => `<path d="${around(cells, Q, gap, round)}" fill="none" stroke="${INK}" stroke-width="${wide + 4}"/><path class="cloth" d="${around(cells, Q, gap, round)}" fill="none" stroke="${color}" stroke-width="${wide}"/><path d="${ticks(along(cells, gap, round, 4.2), wide / 2 - 0.5, wide / 2 - 0.5, 0.8)}" stroke="${dark(color, 0.3)}" stroke-width="1.2"/>`;
  return {
    name: 'Embroidery hoop', pale: true, thread: '#c4524a',
    ground: `${inkBox(-13, 62, '#c98d57')}${box(-10, 59, 'none', 'stroke="#e6b77d" stroke-width="3"')}${inkBox(-4, 54, '#8f5a38', 2.4)}
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M${S / 2 - 24} -22h14v16h-14zM${S / 2 + 10} -22h14v16h-14z" fill="#e6b77d"/><path d="M${S / 2 - 12} -18h24v7h-24z" fill="#f2b63d"/><path d="M${S / 2 + 24} -21h9v13h-9z" fill="#ffdf86"/></g>
      ${box(1, 20, linen, `stroke="${INK}" stroke-width="3"`)}${garden}<path d="${field.filter(([x, y]) => x && y).map(([x, y]) => `M${x * Q - 4} ${y * Q - 4}l8 8m0 -8l-8 8`).join('')}" stroke="#7fa7a0" stroke-width="2.2" stroke-linecap="round"/>`,
    pocket: cells => `${flat(around(cells, Q, 4, 12), shade)}${thread(around(cells, Q, 5, 11), '#1f5768', 3, '8 3.4')}${cells.map(([cx, cy]) => { const x = cx * Q, y = cy * Q; return `<path d="M${x + 13} ${y + 14}H${x + 51}V${y + 26}H${x + 13}Z" fill="#7d6744"/><path d="M${x + 12} ${y + 20}H${x + 52}V${y + 41}Q${x + 52} ${y + 52} ${x + 41} ${y + 52}H${x + 23}Q${x + 12} ${y + 52} ${x + 12} ${y + 41}Z" fill="${linen}" stroke="#1f5768" stroke-width="2.4"/>${thread(crosses(spread([[x + 18, y + 26], [x + 52, y + 26]], 9), 2.6), '#c4524a', 1.8)}${thread(`M${x + 32} ${y + 47}V${y + 38}M${x + 32} ${y + 44}l-6 -5M${x + 32} ${y + 44}l6 -5`, '#3a8152', 2)}`; }).join('')}`,
    back(item, cells) {
      const slot = wornIn(item), d = around(cells, Q, 4, 14), shadow = `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="4" opacity=".26" transform="translate(4 5)"/>`;
      if (slot) return `${shadow}${flat(d, '#fbf3dc')}${satin(cells, 8, 12, 9, SLOT_COLORS[slot])}${thread(around(cells, Q, 17, 6), light(SLOT_COLORS[slot], 0.15), 1.9, '1 5')}`;
      const [cloth, sewn] = kinds[sortOf(item)];
      return `${shadow}${flat(d, cloth)}${satin(cells, 7, 13, 6, sewn)}`;
    },
  };
}

// ---- 6. crooked scraps of velvet, with golden embroidery along every seam ----
function crazy(): SewnLook {
  type P = readonly [number, number];
  const roll = dice(137), gold = '#f2c35a', velvets = [
    '#5a2f5e', dots('c-wine', '#7c2f4b', '#a4506a', 14, 1.8), '#1f5a5c', stripes('c-night', '#2b3a6e', '#3a4c88', 10, 30), '#6e3a2f', sprigs('c-pine', '#27533f', '#5d8f6d', '#3d7054', 24), '#44407f', plaid('c-plum', '#4b3560', '#5f4577', '#7d5f95', 20), '#83502c', dots('c-sea', '#235e74', '#4b8fa0', 12, 1.6),
  ];
  const area = (p: readonly P[]) => Math.abs(p.reduce((n, [x, y], i) => { const [bx, by] = p[(i + 1) % p.length]!; return n + x * by - bx * y; }, 0)) / 2;
  const scraps: P[][] = [], seams: (readonly [P, P])[] = [];
  const cut = (p: P[]) => {
    if (area(p) < 11500) { scraps.push(p); return; }
    // Across its longest way, a bit crooked and not quite in the middle.
    let a = p[0]!, b = p[1]!;
    for (const c of p) for (const d of p) if (Math.hypot(c[0] - d[0], c[1] - d[1]) > Math.hypot(a[0] - b[0], a[1] - b[1])) { a = c; b = d; }
    const t = 0.4 + roll() * 0.2, m: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + (roll() - 0.5) * 1.1, nx = Math.cos(turn), ny = Math.sin(turn);
    const far = ([x, y]: P) => (x - m[0]) * nx + (y - m[1]) * ny, one: P[] = [], two: P[] = [], on: P[] = [];
    p.forEach((c, i) => { const d = p[(i + 1) % p.length]!, fc = far(c), fd = far(d); (fc < 0 ? one : two).push(c); if (fc < 0 !== fd < 0) { const s = fc / (fc - fd), e: P = [c[0] + (d[0] - c[0]) * s, c[1] + (d[1] - c[1]) * s]; one.push(e); two.push(e); on.push(e); } });
    seams.push([on[0]!, on[1]!]); cut(one); cut(two);
  };
  cut([[0, 0], [S, 0], [S, S], [0, S]]);
  /** Five ways to sew over a seam. */
  const fancy = ([a, b]: readonly [P, P], i: number) => {
    const line = spread([a, b], 11), spine = `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`, side = (k: number) => (k % 2 ? 1 : -1), color = [gold, '#f3e3bd', '#ef9a86', gold, '#8fd8c4'][i % 5]!;
    const d = [
      () => `${spine}${line.map(([x, y, nx, ny], k) => `M${n1(x)} ${n1(y)}q${n1(nx * side(k) * 3 - ny * 4)} ${n1(ny * side(k) * 3 + nx * 4)} ${n1(nx * side(k) * 9 - ny * 5)} ${n1(ny * side(k) * 9 + nx * 5)}`).join('')}`,
      () => crosses(line, 3.6),
      () => `${spine}${line.map(([x, y, nx, ny], k) => `M${n1(x)} ${n1(y)}l${n1(nx * (k % 3 === 1 ? 10 : 6))} ${n1(ny * (k % 3 === 1 ? 10 : 6))}`).join('')}`,
      () => `M${line.map(([x, y, nx, ny], k) => `${n1(x + nx * side(k) * 5)} ${n1(y + ny * side(k) * 5)}`).join('L')}`,
      () => `${spine}${line.filter((_, k) => k % 3 === 1).map(([x, y, nx, ny]) => [-1, 0, 1].map(f => `M${n1(x)} ${n1(y)}l${n1(nx * 9 - ny * f * 6)} ${n1(ny * 9 + nx * f * 6)}`).join('')).join('')}`,
    ][i % 5]!();
    return thread(d, color, 2);
  };
  const lace = '#f6ead0', kinds: Record<Sort, readonly [string, string]> = { charm: ['#fbf0d8', '#e0a63c'], connector: ['#d8a062', '#8a4b2c'], heart: ['#f0a3b0', '#b23a5e'] };
  /** Two threads twisted around each other. */
  const cord = (cells: readonly Cell[], gap: number, round: number, color: string) => `<path d="${around(cells, Q, gap, round)}" fill="none" stroke="${INK}" stroke-width="9.6"/><path class="cloth" d="${around(cells, Q, gap, round)}" fill="none" stroke="${color}" stroke-width="6"/><path d="${ticks(along(cells, gap, round, 6.6), 2.4, 2.4, 2.4)}" stroke="${dark(color, 0.5)}" stroke-width="1.8" stroke-linecap="round"/>`;
  return {
    name: 'Velvet and gold', thread: '#ffe08a',
    ground: `<path d="${scalloped(along(field, -4, 20, 15.8))}" fill="${lace}" stroke="${INK}" stroke-width="4"/>${along(field, -5.5, 20, 15.8).map(([x, y]) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="2" fill="#b98a6a"/>`).join('')}${inkBox(1, 18, '#3a2347', 3)}${inside(`${scraps.map((p, i) => `<path d="M${p.map(c => `${n1(c[0])} ${n1(c[1])}`).join('L')}Z" fill="${velvets[(i * 7 + (i >> 3)) % velvets.length]}" stroke="${INK}" stroke-width="2.4"/>`).join('')}${seams.map(fancy).join('')}`)}${box(1, 18, 'none', `stroke="${INK}" stroke-width="3"`)}${middles((x, y) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${gold}" stroke="${INK}" stroke-width="1.6"/>`)}`,
    pocket: cells => `${lie(around(cells, Q, 4, 10), '#6d4d86', 3.4, 2)}${cells.map(([cx, cy]) => { const x = cx * Q, y = cy * Q; return `<path d="M${x + 12} ${y + 11}H${x + 52}V${y + 26}H${x + 12}Z" fill="#2a1838"/><path d="M${x + 10} ${y + 19}H${x + 54}V${y + 41}Q${x + 54} ${y + 54} ${x + 41} ${y + 54}H${x + 23}Q${x + 10} ${y + 54} ${x + 10} ${y + 41}Z" fill="#a983c0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M${x + 10} ${y + 19}H${x + 54}V${y + 25}${Array.from({ length: 4 }, () => 'a5.5 5.5 0 0 1 -11 0').join('')}Z" fill="${lace}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>${thread(`M${x + 15} ${y + 36}V${y + 41}Q${x + 15} ${y + 49} ${x + 23} ${y + 49}H${x + 41}Q${x + 49} ${y + 49} ${x + 49} ${y + 41}V${y + 36}`, '#ffe08a', 1.9, '4.5 4')}`; }).join('')}`,
    back(item, cells) {
      const slot = wornIn(item), d = around(cells, Q, 5, 12), shadow = `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="6" opacity=".32" transform="translate(4 5)"/>`;
      if (slot) { const c = SLOT_COLORS[slot]; return `${shadow}${flat(d, c)}${flat(around(cells, Q, 17, 6), '#fbf3dc', `stroke="${INK}" stroke-width="2"`)}${cord(cells, 5.5, 11, '#f2c35a')}`; }
      const [cloth, sewn] = kinds[sortOf(item)];
      return `${shadow}${flat(d, cloth)}${cord(cells, 6, 11, sewn)}`;
    },
  };
}

// ---- which one ----
const KEPT = 'board-look', MAKE = { scrap, star, felt, indigo, hoop, crazy };
type LookId = keyof typeof MAKE;
const IDS = Object.keys(MAKE) as LookId[];
const made = new Map<LookId, SewnLook>();
/** A new count of a look's cloths goes into this drawing, which has no size of its own. */
const cloths = document.createElement('div');
cloths.className = 'sewn-cloths';
let at = -1;
/** The look that is shown, or null for the board as it was. */
export const sewnLook = (): SewnLook | null => (at < 0 ? null : lookAt(IDS[at]!));
function lookAt(id: LookId): SewnLook {
  let look = made.get(id);
  if (!look) { made.set(id, look = MAKE[id]()); cloths.innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs>${prints}</defs></svg>`; }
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
  document.body.append(cloths);
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* private browsing */ }
  // A page made for trying begins with the first look, because it is there to show them.
  keep(kept === null && __TRY__.includes('show=board') ? 0 : IDS.indexOf(kept as LookId));
  say();
  return { element, turn };
}
