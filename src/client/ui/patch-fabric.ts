// What a patch is made of: its cloth says its element, by color and by how it is woven, so that nobody has to tell colors apart. Its edges say where it connects: loose threads on a side that is open, a thick folded hem on one that is closed. Two patches that connect are laced together.
import type { Element } from '../../rules/patchwork';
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

/** What a side does, from the top on and clockwise. */
export type Side = 'open' | 'closed' | 'sewn';
export type Sides = readonly [top: Side, right: Side, bottom: Side, left: Side];
/** How far inside its square the cloth ends. */
const ENDS: Readonly<Record<Side, number>> = { open: 8, closed: 4, sewn: 1 };
const HEM = 6.5;
const TURNED = (i: number) => `rotate(${i * 90} ${Q / 2} ${Q / 2})`;
/** A patch on one square, whose corner at the top left is at 0, 0, without its picture. */
export function patchOn(element: Element | null, sides: Sides): string {
  const f = fabricOf(element), [t, r, b, l] = sides.map(s => ENDS[s]) as [number, number, number, number], R = Q - r, B = Q - b, c = 9, [tl, tr, br, bl] = [3, 0, 1, 2].map((a, i) => (sides[a] === 'sewn' || sides[i] === 'sewn' ? 1 : c)) as [number, number, number, number];
  const edge = `M${l + tl} ${t}H${R - tr}Q${R} ${t} ${R} ${t + tr}V${B - br}Q${R} ${B} ${R - br} ${B}H${l + bl}Q${l} ${B} ${l} ${B - bl}V${t + tl}Q${l} ${t} ${l + tl} ${t}Z`, clip = `patch-${element}-${sides.join('-')}`;
  // Loose threads, each bent a little in its own way. They lie below the cloth, so that they come out of it.
  const loose = sides.map((s, i) => s !== 'open' ? '' : (() => {
    const all = Array.from({ length: 11 }, (_, n) => { const x = 14.5 + n * 3.5, bend = [1, -0.8, 0.5, -1.2, 0.9, -0.3, 1.2, -1, 0.6, -0.9, 0.7][n]!, out = [2.6, 3.8, 1.8, 3.2, 2.2, 4, 2, 3.4, 1.8, 3.6, 2.6][n]!; return `M${n1(x)} 10Q${n1(x - bend * 0.7)} 6 ${n1(x + bend)} ${out}`; });
    return `<g transform="${TURNED(i)}" fill="none" stroke-linecap="round"><path d="${all.join('')}" stroke="${LINE}" stroke-width="3.5"/><path d="${all.filter((_, n) => n % 2).join('')}" stroke="${f.yarn[1]}" stroke-width="1.9"/><path d="${all.filter((_, n) => !(n % 2)).join('')}" stroke="${f.yarn[0]}" stroke-width="1.9"/></g>`;
  })()).join('');
  const hems = sides.map((s, i) => s !== 'closed' ? '' : `<g transform="${TURNED(i)}"><path d="M0 0H64V${4 + HEM}H0Z" fill="${f.hem}"/><path d="M0 ${4 + HEM}H64" stroke="${dark(f.hem, 0.45)}" stroke-width="1.8"/><path d="M0 6.6H64" stroke="${light(f.hem, 0.35)}" stroke-width="1.4"/></g>`).join('');
  const sewn = sides.map((s, i) => s !== 'closed' ? '' : `<g transform="${TURNED(i)}">${thread(Array.from({ length: 6 }, (_, n) => `M${14 + n * 7.2} ${4 + HEM + 2.4}l1.8 -5`).join(''), f.stitch, 1.9)}</g>`).join('');
  return `${loose}${lie(edge, clothOf(element), LINE)}<clipPath id="${clip}"><path d="${edge}"/></clipPath><g clip-path="url(#${clip})">${hems}</g><path d="${edge}" fill="none" stroke="${LINE}" stroke-width="2.6"/>${sewn}`;
}
/** Two patches laced together, around the middle of their seam, from left to right. */
export function laced(from: Element | null, to: Element | null, hemmed: readonly [boolean, boolean] = [false, false]): string {
  const d = (way: number, hemmed: boolean) => { const far = hemmed ? 28 : 24; return `M0 -22.5Q${way * 3} -22.5 ${way * 5} ${-far + 0.5}L${way * 8} ${-far}V${far}L${way * 5} ${far - 0.5}Q${way * 3} 22.5 0 22.5`; };
  const half = (way: number, e: Element | null, hemmed: boolean) => { const path = d(way, hemmed), [up, down] = path.split('V') as [string, string]; return `<path d="${path}Z" fill="${clothOf(e)}"/><path d="${up}M${way * 8} ${down}" fill="none" stroke="${LINE}" stroke-width="2.6"/>`; };
  const at = [-13.5, -4.5, 4.5, 13.5], holes = at.flatMap(y => [-6.5, 6.5].map(x => `<circle cx="${x}" cy="${y}" r="2.2" fill="#1d1830" opacity=".55"/>`)).join('');
  const yarn = at.map((y, i) => `M-6.5 ${y}H6.5${i < at.length - 1 ? `M-6.5 ${y}L6.5 ${y + 9}M6.5 ${y}L-6.5 ${y + 9}` : ''}`).join('');
  return `${half(-1, from, hemmed[0])}${half(1, to, hemmed[1])}<path d="M0 -21V21" stroke="#1d1830" stroke-opacity=".5" stroke-width="2"/>${holes}<path d="${yarn}" fill="none" stroke="${LINE}" stroke-width="4.4" stroke-linecap="round"/><path d="${yarn}" fill="none" stroke="#fff3da" stroke-width="2.3" stroke-linecap="round"/>`;
}
