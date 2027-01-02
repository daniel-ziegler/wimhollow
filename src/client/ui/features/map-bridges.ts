// The bridges on the map: each a small bridge of planks between two rails, turned as it lies in the world. Those over water come from the land itself, so one that is moved or new shows by itself.
// The boardwalks of camps in the water are planks with a narrow edge. They come from the camps, and where two meet they become one.
// They are drawn with the signs and not into the picture of the land, because there they would be too thin to see on a map that shows much of it.
import { onSite } from '../../../rules/camps-land';
import { GROUNDS } from '../../../rules/isles-land';
import type { WorldMap } from '../../../rules/map';
import { CLIMB_BRIDGE, fromMountain, mountainOf } from '../../../rules/mountain';

type Pen = CanvasRenderingContext2D;
/** Its middle, which way it lies as a deck does (rules/decks.ts), and half its length, in tiles. */
export interface MapBridge { readonly x: number; readonly z: number; readonly cos: number; readonly sin: number; readonly long: number }
/** In tiles: its whole width with both rails. In points on the screen: how long it is at least, and how far apart its planks are at least. */
const BRIDGE = { wide: 3, least: 11, plank: 3.6 } as const;
/** So wide it is at least, in points. With the whole land on the map it gets thinner, or the many bridges of a river would cover it. */
const leastWide = (k: number) => Math.min(9, 4.5 + k * 2);
const COLORS = { ink: '#1d1830', floor: '#f0c98d', gap: '#c48d58', rail: '#9a5836' } as const;

/** The bridges between the areas of the larger mountain, from end to end in its own tiles. They are painted into its pictures (`cross` in concept/biome-climb-….js), so the rules don't list them. */
const ON_THE_CLIMB: readonly (readonly [u: number, v: number, toU: number, toV: number])[] = [
  [CLIMB_BRIDGE.foot.u, CLIMB_BRIDGE.foot.v, CLIMB_BRIDGE.ends.u, CLIMB_BRIDGE.ends.v],
  [39.3, -19.2, 61.8, -17.7], [81.5, -21.4, 93, -36.6], [115, -42, 127.5, -39.5], [210.5, -84, 195.6, -137.4],
];

/** Every bridge of a land. Stepping stones and the walks of camps are round decks, and not among them: see `walksOf`. */
export function bridgesOf(map: WorldMap): MapBridge[] {
  const found: MapBridge[] = (map.wild?.decks ?? []).filter(d => d.long > 0);
  if (map.mountain === 'climb') for (const [u, v, toU, toV] of ON_THE_CLIMB) {
    const a = fromMountain(u, v), b = fromMountain(toU, toV), long = Math.hypot(b.x - a.x, b.z - a.z), at = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    // Only where people really can walk, if the mountain is ever painted anew.
    if (mountainOf(map).roomAt(at.x, at.z) > 0) found.push({ ...at, cos: (b.x - a.x) / long, sin: (a.z - b.z) / long, long: long / 2 });
  }
  return found;
}

/** One bridge, from left to right around 0, 0. k: points for each tile. */
export function drawBridge(pen: Pen, { long }: Pick<MapBridge, 'long'>, k: number) {
  const half = Math.max(long * k, BRIDGE.least / 2), side = Math.max(BRIDGE.wide * k, leastWide(k)) / 2, line = Math.max(1.3, side * 0.3), flare = side * 0.5, bend = Math.min(half * 0.6, side * 1.5);
  // It opens at both ends, as bridges do on old maps.
  const rail = (s: 1 | -1, way: 1 | -1) => {
    const first = -half * way, out = s * (side + flare), y = s * side;
    pen.lineTo(first, out); pen.quadraticCurveTo(first + bend * 0.4 * way, y, first + bend * way, y); pen.lineTo(-first - bend * way, y); pen.quadraticCurveTo(-first - bend * 0.4 * way, y, -first, out);
  };
  pen.lineCap = pen.lineJoin = 'round';
  const both = () => { pen.beginPath(); rail(-1, 1); pen.moveTo(-half, side + flare); rail(1, 1); };
  both(); pen.strokeStyle = COLORS.ink; pen.lineWidth = line + Math.max(2, line); pen.stroke();
  pen.beginPath(); rail(-1, 1); rail(1, -1); pen.closePath(); pen.fillStyle = COLORS.floor; pen.fill();
  const planks = Math.max(3, Math.round(half * 2 / Math.max(BRIDGE.plank, side * 0.6)));
  pen.beginPath();
  for (let i = 1; i < planks; i++) { const x = -half + half * 2 * i / planks; pen.moveTo(x, -side); pen.lineTo(x, side); }
  pen.strokeStyle = COLORS.gap; pen.lineWidth = Math.max(0.7, line * 0.35); pen.lineCap = 'butt'; pen.stroke(); pen.lineCap = 'round';
  both(); pen.strokeStyle = COLORS.rail; pen.lineWidth = line; pen.stroke();
}

/** One straight piece of a boardwalk, from end to end, and its middle. */
export interface MapWalk { readonly x: number; readonly z: number; readonly from: { readonly x: number; readonly z: number }; readonly to: { readonly x: number; readonly z: number } }
/** Every boardwalk of the camps of a land. */
export const walksOf = (map: WorldMap): MapWalk[] => (map.camps ?? []).flatMap(site => (GROUNDS[site.id].boards ?? []).map(([a, b, c, d]) => ({ ...onSite(site, [(a + c) / 2, (b + d) / 2]), from: onSite(site, [a, b]), to: onSite(site, [c, d]) })));

/** In points on the screen. */
export type Stretch = readonly [x: number, y: number, toX: number, toY: number];
/** All boardwalks at once, so that no edge lies across another one. k: points for each tile. */
export function drawWalks(pen: Pen, walks: readonly Stretch[], k: number) {
  if (!walks.length) return;
  // As wide as people can walk on them. Some lie side by side, three tiles apart, so they may grow less than bridges when much of the land shows.
  const wide = Math.max(2.3 * k, Math.min(4, 2 + k)), edge = Math.max(0.8, wide * 0.13), ink = Math.max(0.8, wide * 0.1), apart = Math.max(BRIDGE.plank * 0.8, wide * 0.3);
  pen.lineCap = 'butt'; pen.lineJoin = 'round';
  const all = (past: number, color: string, line: number) => {
    pen.beginPath();
    for (const [x, y, toX, toY] of walks) { const long = Math.hypot(toX - x, toY - y) || 1, a = (toX - x) / long * past, b = (toY - y) / long * past; pen.moveTo(x - a, y - b); pen.lineTo(toX + a, toY + b); }
    pen.strokeStyle = color; pen.lineWidth = line; pen.stroke();
  };
  all(edge + ink, COLORS.ink, wide + (edge + ink) * 2); all(edge, COLORS.rail, wide + edge * 2); all(0, COLORS.floor, wide);
  pen.beginPath();
  for (const [x, y, toX, toY] of walks) {
    const long = Math.hypot(toX - x, toY - y) || 1, a = (toX - x) / long, b = (toY - y) / long, planks = Math.round(long / apart), half = wide / 2;
    for (let i = 1; i < planks; i++) { const at = long * i / planks; pen.moveTo(x + a * at - b * half, y + b * at + a * half); pen.lineTo(x + a * at + b * half, y + b * at - a * half); }
  }
  pen.strokeStyle = COLORS.gap; pen.lineWidth = Math.max(0.6, edge * 0.5); pen.stroke();
}
