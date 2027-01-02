// What a patch is made of: its cloth says its element, by color and by how it is woven, so that nobody has to tell colors apart. Its edges say where it connects: loose threads on a side that is open, a thick folded hem on one that is closed. Two patches that connect are laced together.
// How the board calls this:
//   patchCloth(cellsOf(piece), elements, (x, y, way) => 'open' | 'closed' | 'sewn')   in place of `back(...)`, without the picture
//   laced(from, to)                                                                in place of `seam(...)`, in the same place and turn
// The new board uses it (features/new-board-try.ts, by way of woven-piece.ts). `?cloth=before` in the address shows the rough cloth there (WOVEN in address.ts).
// All that is a matter of taste is in FABRICS, ENDS, FRINGE, HEM and LACE.
import type { Cell, Element } from '../../rules/patchwork';
import { clothFor, dark, lie, light, LINE, thread, tiled } from './features/patchwork-cloth';

const Q = 64, n1 = (n: number) => n.toFixed(1);
/** base: its color as a whole. hem: where it is folded over. yarn: the two colors of its loose threads. stitch: the thread on it. */
interface Fabric { readonly base: string; readonly hem: string; readonly yarn: readonly [string, string]; readonly stitch: string; readonly paint?: (pen: CanvasRenderingContext2D, wide: number) => void; readonly wide?: number }
const line = (pen: CanvasRenderingContext2D, color: string, wide: number, ...points: readonly (readonly [number, number])[]) => { pen.strokeStyle = color; pen.lineWidth = wide; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
const fill = (pen: CanvasRenderingContext2D, color: string, wide: number) => { pen.fillStyle = color; pen.fillRect(0, 0, wide, wide); };
const PLAIN: Fabric = { base: '#f8e9ca', hem: '#dcc59a', yarn: ['#fff3da', '#d9bd8c'], stitch: '#a08c68' };
export const FABRICS: { readonly [E in Element]?: Fabric } = {
  // Flame stitch: upright stitches in steps, in bands from dark to bright.
  fire: { base: '#f0634a', hem: '#a93a3c', yarn: ['#ff9a68', '#c4402f'], stitch: '#ffe3b0', wide: Q / 3, paint: (pen, w) => {
    const bands = ['#b8383a', '#e2553f', '#f57a50', '#ffae62'], n = 10, one = w / n, tall = w / bands.length;
    for (let i = 0; i < n; i++) { const up = Math.min(i, n - i) / (n / 2) * tall * 2.2; for (let b = -1; b < 8; b++) { pen.fillStyle = bands[((b % 4) + 4) % 4]!; pen.fillRect(i * one, b * tall - up, one - 0.25, tall - 0.3); } }
  } },
  // Dark velvet with small moons.
  shadow: { base: '#3b2a68', hem: '#1f1640', yarn: ['#7a55bd', '#2b1d4d'], stitch: '#c9a5f2', wide: Q / 3, paint: (pen, w) => {
    fill(pen, '#3b2a68', w);
    for (const [x, y] of [[0.27, 0.27], [0.77, 0.77]] as const) { pen.fillStyle = '#a77fe0'; pen.beginPath(); pen.arc(x * w, y * w, w * 0.18, 0, 7); pen.fill(); pen.fillStyle = '#3b2a68'; pen.beginPath(); pen.arc(x * w + w * 0.09, y * w - w * 0.05, w * 0.16, 0, 7); pen.fill(); }
  } },
  // Pale gold, quilted in rays.
  radiance: { base: '#ffe7a0', hem: '#d99a3a', yarn: ['#fff3c0', '#f2b63d'], stitch: '#b8743c', wide: Q / 2, paint: (pen, w) => {
    fill(pen, '#ffeaa8', w);
    for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w], [w / 2, w / 2]] as const) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(pen, '#e3a035', 1.5, [x + Math.cos(a) * w * 0.1, y + Math.sin(a) * w * 0.1], [x + Math.cos(a) * w * (i % 2 ? 0.22 : 0.33), y + Math.sin(a) * w * (i % 2 ? 0.22 : 0.33)]); }
  } },
  // Rows of waves.
  wind: { base: '#b9ecdd', hem: '#3f9088', yarn: ['#e2f6e8', '#59b3a4'], stitch: '#1f5768', wide: Q / 3, paint: (pen, w) => {
    fill(pen, '#c4f0e2', w);
    for (const y of [0.25, 0.75]) line(pen, '#4ea898', 1.7, ...Array.from({ length: 13 }, (_, i) => [(i - 1) * w / 10, (y + 0.13 * Math.sin((i - 1) / 10 * Math.PI * 2)) * w] as const));
  } },
  // Bolts, all in one direction.
  lightning: { base: '#3d86e0', hem: '#1c3c96', yarn: ['#8fd0ff', '#1c4fb0'], stitch: '#fff3c0', wide: Q / 3, paint: (pen, w) => {
    fill(pen, '#3579d6', w);
    for (const [x, y] of [[0.3, 0.1], [0.8, 0.6], [0.3, 1.1], [0.8, -0.4]] as const) line(pen, '#e6f6ff', 1.7, [(x + 0.1) * w, y * w], [(x - 0.1) * w, (y + 0.22) * w], [(x + 0.1) * w, (y + 0.22) * w], [(x - 0.1) * w, (y + 0.44) * w]);
  } },
};
export const fabricOf = (element: Element | null): Fabric => (element ? FABRICS[element] : undefined) ?? PLAIN;
const clothOf = (element: Element | null) => { const f = fabricOf(element); return f.paint ? tiled(`fabric-${element}`, f.wide!, pen => f.paint!(pen, f.wide!)) : clothFor(null); };

/** What a side of a square does. open: something can connect there. closed: nothing can. sewn: something is connected, so `laced` belongs on it. */
export type Side = 'open' | 'closed' | 'sewn';
/** What the outer side of a square does. x, y: the square. way: 0 for the top, then clockwise. Asked only for sides at the patch's edge. */
export type SideOf = (x: number, y: number, way: number) => Side;
/** How far inside its square the cloth ends. */
const ENDS: Readonly<Record<Side, number>> = { open: 8, closed: 4, sewn: 1 };
/** Loose threads: how far apart, how wide, and how each of them in turn bends and how near it comes to the edge of the square. */
const FRINGE = { apart: 3.5, wide: 1.9, line: 3.5, bends: [1, -0.8, 0.5, -1.2, 0.9, -0.3, 1.2, -1, 0.6, -0.9, 0.7], ends: [2.6, 3.8, 1.8, 3.2, 2.2, 4, 2, 3.4, 1.8, 3.6] } as const;
/** The folded hem: how deep, and how far apart its stitches are. */
const HEM = { deep: 6.5, apart: 7.2 } as const;
const ROUND = 9, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

type Point = readonly [x: number, y: number];
type Turn = 'out' | 'in' | 'on';
/** One outer side of one square. next: the side that follows clockwise, and how the edge turns there. */
interface Edge { readonly x: number; readonly y: number; readonly way: number; readonly side: Side; next: Edge; before: Edge; turn: Turn }
/** All ways around the squares, clockwise. A patch with a hole has two. */
function edgesOf(cells: readonly Cell[], sideOf: SideOf): Edge[][] {
  const has = (x: number, y: number) => cells.some(c => c[0] === x && c[1] === y), name = (x: number, y: number, way: number) => `${x},${y},${way}`;
  const all = new Map<string, Edge>();
  for (const [x, y] of cells) DIRS.forEach(([dx, dy], way) => { if (!has(x + dx, y + dy)) all.set(name(x, y, way), { x, y, way, side: sideOf(x, y, way), turn: 'out' } as Edge); });
  for (const e of all.values()) {
    const [ox, oy] = DIRS[e.way]!, [dx, dy] = DIRS[(e.way + 1) % 4]!, on = has(e.x + dx, e.y + dy), into = on && has(e.x + dx + ox, e.y + dy + oy);
    e.turn = into ? 'in' : on ? 'on' : 'out';
    e.next = all.get(into ? name(e.x + dx + ox, e.y + dy + oy, (e.way + 3) % 4) : on ? name(e.x + dx, e.y + dy, e.way) : name(e.x, e.y, (e.way + 1) % 4))!;
    e.next.before = e;
  }
  const rings: Edge[][] = [], seen = new Set<Edge>();
  for (const first of all.values()) { if (seen.has(first)) continue; const ring: Edge[] = []; for (let e = first; !seen.has(e); e = e.next) { seen.add(e); ring.push(e); } rings.push(ring); }
  return rings;
}
/** From a side's own view, where it is the top of its square, to the board. */
const put = ({ x, y, way }: Edge, a: number, b: number): Point => { const [u, v] = way === 0 ? [a, b] : way === 1 ? [Q - b, a] : way === 2 ? [Q - a, Q - b] : [b, Q - a]; return [x * Q + u, y * Q + v]; };
const at = (e: Edge, a: number, b: number) => put(e, a, b).map(n1).join(' ');
/** Where the cloth ends. */
function edgeOf(ring: readonly Edge[]): string {
  const points = ring.flatMap(e => {
    const mine = ENDS[e.side], its = ENDS[e.next.side], sewn = e.side === 'sewn' || e.next.side === 'sewn';
    if (e.turn === 'on') return mine === its ? [] : [{ p: put(e, Q, mine), r: 2 }, { p: put(e, Q, its), r: 2 }];
    return [{ p: put(e, e.turn === 'out' ? Q - its : Q + its, mine), r: sewn ? 1 : e.turn === 'out' ? ROUND : ROUND * 0.6 }];
  });
  const toward = (from: Point, to: Point, r: number) => { const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, t = Math.min(r, long / 2) / long; return `${n1(from[0] + (to[0] - from[0]) * t)} ${n1(from[1] + (to[1] - from[1]) * t)}`; };
  return `${points.map(({ p, r }, i) => `${i ? 'L' : 'M'}${toward(p, points.at(i - 1)!.p, r)}Q${n1(p[0])} ${n1(p[1])} ${toward(p, points[(i + 1) % points.length]!.p, r)}`).join('')}Z`;
}
/** A name that is the same for the same edge, so that a board drawn again gives the same text. */
const nameOf = (edge: string) => { let h = 0; for (let i = 0; i < edge.length; i++) h = (h * 31 + edge.charCodeAt(i)) | 0; return `patch-cloth-${(h >>> 0).toString(36)}`; };
/** The lower right half in the cloth of a second element, sewn on along the slant. */
function halfOf(cells: readonly Cell[], edge: string, clip: string, element: Element): string {
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x0 = Math.min(...xs) * Q, y0 = Math.min(...ys) * Q, x1 = (Math.max(...xs) + 1) * Q, y1 = (Math.max(...ys) + 1) * Q;
  return `<clipPath id="${clip}-half"><path d="${edge}"/></clipPath><g clip-path="url(#${clip}-half)"><path d="M${x1} ${y0}V${y1}H${x0}Z" fill="${clothOf(element)}"/><path d="M${x1} ${y0}L${x0} ${y1}" stroke="${LINE}" stroke-width="2.2"/></g><path d="${edge}" fill="none" stroke="${LINE}" stroke-width="2.6"/>`;
}
/** The cloth of a patch on these squares, without its picture. With two elements, each has one half, from corner to corner. */
export function patchCloth(cells: readonly Cell[], elements: readonly Element[], sideOf: SideOf): string {
  const [element = null, second] = elements, f = fabricOf(element), other = second ? fabricOf(second) : f, rings = edgesOf(cells, sideOf), edge = rings.map(edgeOf).join(''), edges = rings.flat(), deep = ENDS.closed + HEM.deep, clip = nameOf(edge);
  // All of one color is one path, because every element more makes dragging slower.
  const loose: [string, string] = ['', ''];
  let hem = '', inner = '', shine = '', stitches = '';
  for (const e of edges) {
    // How far along this side what lies on it goes: on into the next square, or up to the corner.
    const goesOn = (to: Edge, turn: Turn) => turn === 'on' && to.side === e.side, from = goesOn(e.before, e.before.turn) ? 0 : 13, until = Q - (goesOn(e.next, e.turn) ? 0 : 13);
    if (e.side === 'open') {
      const many = Math.round((until - from) / FRINGE.apart), one = (until - from) / many;
      for (let n = 0; n < many; n++) { const x = from + (n + 0.5) * one, bend = FRINGE.bends[n % FRINGE.bends.length]!; loose[n % 2] += `M${at(e, x, 10)}Q${at(e, x - bend * 0.7, 6)} ${at(e, x + bend, FRINGE.ends[n % FRINGE.ends.length]!)}`; }
    } else if (e.side === 'closed') {
      const start = e.before.turn === 'in' ? -ENDS[e.before.side] : 0, end = e.turn === 'in' ? Q + (e.next.side === 'closed' ? deep : ENDS[e.next.side]) : Q;
      hem += `M${at(e, start, 0)}L${at(e, end, 0)}L${at(e, end, deep)}L${at(e, start, deep)}Z`;
      // Where two hems meet, one is folded over the other, with a slanting line from the corner.
      const mitred = (to: Edge, turn: Turn) => to.side === 'closed' && turn !== 'on' ? turn === 'out' ? deep : -deep : 0, a = mitred(e.before, e.before.turn), b = mitred(e.next, e.turn);
      inner += `M${at(e, a || start, deep)}L${at(e, b ? Q - b : end, deep)}${b ? `L${at(e, e.turn === 'out' ? Q : Q + ENDS.closed, e.turn === 'out' ? 0 : ENDS.closed)}` : ''}`;
      shine += `M${at(e, from, 6.6)}L${at(e, until, 6.6)}`;
      const many = Math.round((until - from) / HEM.apart), one = (until - from) / many;
      for (let n = 0; n < many; n++) { const x = from + (n + 0.5) * one - 0.9; stitches += `M${at(e, x, deep + 2.4)}L${at(e, x + 1.8, deep - 2.6)}`; }
    }
  }
  const yarns = loose[0] && `<g fill="none" stroke-linecap="round"><path d="${loose.join('')}" stroke="${LINE}" stroke-width="${FRINGE.line}"/>${loose.map((d, i) => `<path d="${d}" stroke="${(i ? other : f).yarn[second ? 0 : i]}" stroke-width="${FRINGE.wide}"/>`).join('')}</g>`;
  const hems = hem && `<clipPath id="${clip}"><path d="${edge}"/></clipPath><g clip-path="url(#${clip})" fill="none"><path d="${hem}" fill="${f.hem}"/><path d="${inner}" stroke="${dark(f.hem, 0.45)}" stroke-width="1.8"/><path d="${shine}" stroke="${light(f.hem, 0.35)}" stroke-width="1.4"/></g><path d="${edge}" fill="none" stroke="${LINE}" stroke-width="2.6"/>${thread(stitches, f.stitch, 1.9)}`;
  // The threads lie below the cloth, so that they come out of it.
  return `${yarns}${lie(edge, clothOf(element), LINE)}${second ? halfOf(cells, edge, clip, second) : ''}${hems}`;
}

/** What is laced: the cloth of an element, plain cloth (null), or gear, by its color. */
export type Laced = Element | null | { readonly gear: string };
/** The yarn between two pieces: its color, and how far up and down the seam it goes. */
const LACE = { yarn: '#fff3da', wide: 2.3, line: 4.4, at: [-13.5, -4.5, 4.5, 13.5], far: 6.5 } as const;
/** Two pieces laced together, around the middle of their seam, from left to right. `seam` of the board is drawn in the same place. */
export function laced(from: Laced, to: Laced): string {
  // Between the two rows of holes one cloth goes over into the other. Above and below, each keeps its own edge.
  // It takes away no more than the edges of both, because the weave would not go on here.
  const half = (way: number, of: Laced) => { const gear = of && typeof of === 'object'; return `<path d="M0 -20H${way * (gear ? 5 : 2.6)}V20H0Z" fill="${gear ? of.gear : clothOf(of)}"/>`; };
  const end = (of: Laced) => (of && typeof of === 'object' ? 3.5 : 1);
  const { at: rows, far } = LACE, holes = rows.flatMap(y => [-far, far].map(x => `<circle cx="${x}" cy="${y}" r="2.2" fill="#1d1830" opacity=".55"/>`)).join('');
  const yarn = rows.map((y, i) => `M${-far} ${y}H${far}${i < rows.length - 1 ? `M${-far} ${y}L${far} ${rows[i + 1]}M${far} ${y}L${-far} ${rows[i + 1]}` : ''}`).join('');
  return `${half(-1, from)}${half(1, to)}<path d="${[-20, 20].map(y => `M${-end(from)} ${y}H${end(to)}`).join('')}" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/><path d="M0 -19V19" stroke="#1d1830" stroke-opacity=".5" stroke-width="2"/>${holes}<path d="${yarn}" fill="none" stroke="${LINE}" stroke-width="${LACE.line}" stroke-linecap="round"/><path d="${yarn}" fill="none" stroke="${LACE.yarn}" stroke-width="${LACE.wide}" stroke-linecap="round"/>`;
}
/** A thin cream edge around a picture, so that it stands out from a strong cloth: put CUT into the board's <defs>, and filter="url(#patch-cut)" on the picture of each patch that has an element. */
export const CUT = '<filter id="patch-cut" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.5"/><feGaussianBlur stdDeviation=".5"/><feComponentTransfer result="a"><feFuncA type="linear" slope="4" intercept="-1"/></feComponentTransfer><feFlood flood-color="#fff3da"/><feComposite in2="a" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
