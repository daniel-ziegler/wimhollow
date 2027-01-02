// The picture of the whole land for the map: flat colors, drawn once. Only the parts that you have seen are copied to the picture that shows.
import { AREAS, GRANDS, type AreaId } from '../../../rules/areas-map';
import { middleOfSquare, pastOf, SQUARE } from '../../../rules/features/map';
import { noise } from '../../../rules/forest';
import { INLAND, type Coast } from '../../../rules/coast';
import type { SceneryKind, Tile, WorldMap } from '../../../rules/map';
import { MIST, mistAt } from '../../../rules/features/mist';
import { fromMountain, mountainOf, onMountain } from '../../../rules/mountain';
import { fromMarket, marketOf } from '../../market-place';
import type { MarketShape } from '../../../rules/market';
import { mountainPath } from '../../../rules/mountain-path';
import { onOlderPath } from '../../view/forest/older-path';
import marketTrees from '../../view/market/trees-divided.json';
import { waterIn, woodsOn } from '../../view/mountain/areas';
import { highIn, snowIn } from '../../view/mountain/ground';
import { cloudOf } from './map-whole';

/** Points for each tile. Fewer look blurred once the map is zoomed in, and with more the largest land would not fit into the memory of a phone. */
const fineOf = (map: WorldMap) => (map.mountain === 'climb' ? 4 : 5);
const COLORS = {
  grass: '#4c9854', hollow: '#7656a6', path: '#debc8a', shore: '#e2f6e8', water: '#3e9c9c', mist: '#b4c6de', sea: ['#7fc6b6', '#3f9ea2', '#2a7f95', '#1f6884'], sand: '#efd9a8',
  cloud: '#dfe6f0', cliff: '#7f8bab', cliffs: '#3f8250', meadow: '#5cab74', snow: '#ffffff',
  oak: ['#22624c', '#3a8152'], fir: ['#1f5a56', '#38807a'], hollowtree: ['#70307c', '#b566ae'], mushroom: ['#5a58bd', '#8b78d8'],
} as const;
/** Areas on the mountain whose trees aren't firs. */
const WOODS: Record<string, readonly [string, string]> = { larch: ['#b06f28', '#e0a23c'] };
/** What stands out from above. Bushes, rocks and the like are too small to see. Each has the size of its top, in tiles. */
/** The ground of the areas, and what stands there. */
const GROUNDS: Record<AreaId, string> = { giants: '#2f6b48', birches: '#7f8fc0', flowers: '#86c860', brook: '#5aa25a', caps: '#8a62b4', glow: '#4a55ad', shelves: '#6b4a92', puffs: '#9a5cb8' };
const TOPS_OF: { readonly [A in AreaId]?: readonly string[] } = {
  giants: ['#7a5040', '#8a5c48'], birches: ['#b5d465', '#8fc05a'], flowers: ['#fbf6ea', '#e85a44', '#e8709c', '#7a6fd6'], caps: ['#d4587a', '#8a62bf', '#3c8c98', '#e09a68'], glow: ['#7ff0d8', '#86c8ff', '#b6a0ff'], shelves: ['#d3a8c4', '#e0b0cc'], puffs: ['#fbeacc', '#ee7f7c', '#d45a9c', '#4fb0b8'],
};
const TOPS: Partial<Record<SceneryKind, { colors: readonly [string, string]; wide: number }>> = {
  oak: { colors: COLORS.oak, wide: 2.3 }, pine: { colors: COLORS.oak, wide: 1.6 }, hollowtree: { colors: COLORS.hollowtree, wide: 2.3 }, mushroom: { colors: COLORS.mushroom, wide: 1.3 },
};

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** One that the processor draws, because it is so large: 82 MB on the largest land. */
function canvas(size: number) {
  const made = document.createElement('canvas');
  made.width = made.height = size; made.getContext('2d', { willReadFrequently: true });
  return made;
}
/** Many round spots of one color. Some hundred in one go, because filling thousands stops the picture. */
function* spots(pen: Pen, color: string, all: readonly (readonly [x: number, z: number, radius: number])[]) {
  for (let from = 0; from < all.length; from += 300) {
    if (from) yield;
    pen.fillStyle = color;
    pen.beginPath();
    for (let i = from; i < Math.min(all.length, from + 300); i++) { const [x, z, radius] = all[i]!; pen.moveTo(x + radius, z); pen.arc(x, z, radius, 0, 7); }
    pen.fill();
  }
}

/** Snow, meadows, cliffs and the clouds below, from what the mountain's ground is like. */
function* paintMountain(pen: Pen, map: WorldMap) {
  const fine = 0.5, { size } = map, shape = mountainOf(map), PAST = pastOf(map.mountain);
  // Points beside each other in the same color are drawn as one.
  let color: string | null = null, from = 0;
  const draw = (to: number, z: number) => { if (color) { pen.fillStyle = color; pen.fillRect(from, z, to - from + fine * 0.5, fine * 1.5); } };
  for (let z = -PAST, done = 0; z < 120; z += fine) {
    for (let x = -PAST; x < size; x += fine) {
      if (++done % 200 === 0) yield;
      let here: string | null = null;
      if (shape.isBeyond(x, z)) {
        const { u, v } = onMountain(x, z), high = highIn(u, v);
        here = COLORS[high < -1.5 ? 'cloud' : shape.roomIn(u, v) <= 0 ? (waterIn(map, u, v) ? 'water' : 'cliff') : snowIn(u, v) ? 'snow' : 'meadow'];
      }
      if (here === color) continue;
      draw(x, z);
      color = here; from = x;
    }
    draw(size, z); color = null;
    yield;
  }
}

/** The trees on its areas. Dark below and light above, as those of the forest. */
function* paintWoods(pen: Pen, map: WorldMap) {
  for (const { area, trees } of woodsOn(map)) for (const layer of [0, 1] as const)
    yield* spots(pen, (WOODS[area] ?? COLORS.fir)[layer]!, trees.map(({ u, v, wide }) => { const { x, z } = fromMountain(u, v); return [x - layer * 0.35, z + layer * 0.1, wide * 0.36 * (layer ? 0.62 : 1)]; }));
}

/** The ruined market: the green tops of its cliffs, and the open ground between them. */
function* paintMarket(pen: Pen, shape: MarketShape) {
  const { x, z } = fromMarket(0, 0), fine = 0.5, { has, room } = marketOf(shape), far = shape === 'large' ? 130 : 80;
  for (let b = z - far; b < z + far; b += fine) { yield; for (let a = x - far; a < x + far; a += fine) if (has(a, b)) { pen.fillStyle = room(a, b) > 0 ? COLORS.meadow : COLORS.cliffs; pen.fillRect(a, b, fine * 1.4, fine * 1.4); } }
  // Its trees are painted into its pictures, so where they stand was written down from the drawing (concept/market/README.md).
  if (shape === 'large') for (const layer of [0, 1] as const) yield* spots(pen, COLORS.oak[layer], marketTrees.map(([r, u, size]) => { const at = fromMarket(r!, u!); return [at.x - layer * 0.35, at.z + layer * 0.1, 2.1 * size! * (layer ? 0.62 : 1)]; }));
}

/** The sea around an island, deeper further out, with its beaches, and the mist where the mountain begins. */
function* paintSea(pen: Pen, map: WorldMap, coast: Coast) {
  const { size } = map, FINE = fineOf(map), fine = 1 / FINE, depths = [0.8, 3, 7], more = fine * 0.4, first = map.wild!.apron ? APRON : 0;
  let done = 0;
  for (let tz = first; tz < size; tz++) {
    for (let tx = first; tx < size; tx++) {
    // Most tiles are all land or all deep sea, and only those near the edge are looked at point by point.
    const middle = coast.land(tx + 0.5, tz + 0.5);
    if (++done % 40 === 0) yield;
    if (middle > INLAND) { tx += 6; continue; }
    if (middle > 13 || (middle > 5 && coast.sand(tx + 0.5, tz + 0.5) < -4)) continue;
    if (middle < -12) { pen.fillStyle = COLORS.sea[3]; pen.fillRect(tx, tz, 1 + more, 1 + more); continue; }
    for (let b = 0; b < FINE; b++) {
      // Points beside each other in the same color are drawn as one.
      let color: string | null = null, from = 0;
      for (let a = 0; a <= FINE; a++) {
        let here: string | null = null;
        if (a < FINE) {
          const x = tx + a * fine, z = tz + b * fine, land = coast.land(x, z);
          if (land <= 0) { const deep = depths.findIndex(d => -land < d); here = COLORS.sea[deep < 0 ? 3 : deep]!; } else if (coast.sand(x, z) > 0) here = COLORS.sand;
          if (here === color) continue;
        }
        if (color) { pen.fillStyle = color; pen.fillRect(tx + from * fine, tz + b * fine, (a - from) * fine + more, fine + more); }
        color = here; from = a;
      }
    }
  }
  }
}
/** Mist lies over everything that is under it. */
function paintMist(pen: Pen, map: WorldMap) {
  pen.fillStyle = COLORS.mist;
  // Uneven on both sides, as its billows are in the world.
  for (let z = -12; z < 110; z += 0.5) for (let x = -12; x < 180; x += 0.5) {
    const deep = Math.min(x, z);
    if (deep > 24) { x = 180; continue; }
    const wave = 26 * (noise(x / 13 + 40, z / 13 + 40, 879) - 0.5) + 8 * (noise(x / 5 + 40, z / 5 + 40, 880) - 0.5);
    if (deep < 8 + wave && deep > -5 + wave * 0.5 && mistAt(map, Math.min(x, x - deep + 4), Math.min(z, z - deep + 4)) > 0) pen.fillRect(x, z, 0.7, 0.7);
  }
}

/** How far the land goes on past the first edges of the map at most. */
const APRON = -100;
/** The ground that goes on past the first edges of the map, before anything that grows there. How far it goes differs from side to side, so all of the picture is looked at. */
function* paintApron(pen: Pen, map: WorldMap) {
  const coast = map.wild!.coast!, fine = 0.5;
  pen.fillStyle = COLORS.grass;
  // Far from the coast, on land or in the sea, a few tiles are taken at once.
  for (let z = APRON; z < map.size; z += fine) {
    for (let x = APRON, wide = fine, end = z < 0 ? map.size : 0; x < end; x += wide) {
      const land = coast.land(x, z);
      wide = Math.abs(land) > 8 ? 4 : fine;
      if (land > 0) pen.fillRect(x, z, Math.min(wide, end - x) + fine * 0.4, fine * 1.4);
    }
    yield;
  }
}
/** The clouds that its coast falls off into beside the mountain. */
function* paintClouds(pen: Pen, map: WorldMap) {
  const coast = map.wild!.coast!, fine = 0.5;
  pen.fillStyle = COLORS.cloud;
  for (let z = -before(map); z < 140; z += fine) {
    let from: number | null = null;
    for (let x = -before(map); x <= 190; x += fine) {
      const cloud = x < 190 && coast.land(x, z) <= 0 && cloudOf(coast, x, z) >= 0.55;
      if (cloud) from ??= x; else if (from !== null) { pen.fillRect(from, z, x - from + fine * 0.4, fine * 1.4); from = null; }
      if (x % 40 === 0) yield;
    }
    yield;
  }
}

/** On land with the mountain the picture begins this many tiles before the land. */
const before = (map: WorldMap) => (map.mountain ? pastOf(map.mountain) : 0);
/** How many points the picture has on each side. */
export const pointsOf = (map: WorldMap) => (map.size + before(map)) * fineOf(map);

/** It stops after every small part, for whoever paints it while the game runs. */
/** The whole land. A worker has no page, and gives a picture of its own to paint on. */
export function* paint<C extends HTMLCanvasElement | OffscreenCanvas = HTMLCanvasElement>(map: WorldMap, pathed: boolean, on = canvas as (size: number) => C): Generator<void, C> {
  const { size, wild } = map, FINE = fineOf(map), picture = on(pointsOf(map)), pen = picture.getContext('2d') as Pen;
  pen.scale(FINE, FINE);
  pen.translate(before(map), before(map));
  pen.fillStyle = COLORS.grass;
  pen.fillRect(0, 0, size, size);
  if (wild?.hollow) {
    const violet: [number, number, number][] = [];
    for (let z = 1; z < size; z += 2) { for (let x = 1; x < size; x += 2) if (wild.hollow(x, z) > 0.5) violet.push([x, z, 1.7]); yield; }
    yield* spots(pen, COLORS.hollow, violet);
  }
  // The areas with a look of their own.
  if (wild?.area) {
    const here = AREAS.map((): [number, number, number][] => []);
    for (let z = 1; z < size; z += 2) { for (let x = 1; x < size; x += 2) here[wild.area(x, z)]?.push([x, z, 1.7]); yield; }
    for (const [n, { id }] of AREAS.entries()) { yield* spots(pen, GROUNDS[id], here[n]!); yield; }
  }
  function* tiles(wanted: readonly Tile[]) {
    const found: { x: number; z: number }[] = [];
    for (let z = 0, looked = 0; z < size; z++) for (let x = 0; x < size; x++) {
      const tile = map.tiles[z * size + x]!;
      if (!wanted.includes(tile) || (tile === 'path' && onOlderPath(map, x + 0.5, z + 0.5))) continue;
      if (++looked % 60 === 0) yield;
      if (!(tile === 'water' && wild?.coast && wild.coast.land(x + 0.5, z + 0.5) < 1.6)) found.push({ x: x + 0.5, z: z + 0.5 });
    }
    return found;
  }
  const wide = (all: readonly { x: number; z: number }[], radius: number) => all.map(({ x, z }) => [x, z, radius] as const);
  yield* spots(pen, COLORS.path, wide(yield* tiles(['path', 'bridge']), 0.95));
  yield;
  if (pathed) yield* spots(pen, COLORS.path, mountainPath(map).map(([x, z]) => [x, z, 1.15]));
  const water = yield* tiles(['water']);
  yield* spots(pen, COLORS.shore, wide(water, 1.3));
  yield;
  yield* spots(pen, COLORS.water, wide(water, 0.8));
  yield;
  // An area that reaches past the land's own tiles, beside the sea.
  if (wild?.coast && map.mountain) { const PAST = pastOf(map.mountain); pen.clearRect(-PAST, -PAST, PAST + size, PAST); pen.clearRect(-PAST, 0, PAST, size); }
  if (wild?.apron) yield* paintApron(pen, map);
  if (wild?.coast) yield* paintSea(pen, map, wild.coast);
  if (wild?.apron) yield* paintClouds(pen, map);
  if (map.market) yield* paintMarket(pen, map.market);
  yield;
  // The light comes from the left of the screen, which is this way on the land.
  for (const layer of [0, 1] as const) for (const [kind, top] of Object.entries(TOPS)) {
    yield* spots(pen, top.colors[layer], map.scenery.filter(s => s.kind === kind).map(s => [s.x - layer * 0.35, s.z + layer * 0.1, top.wide * s.size * (layer ? 0.62 : 1)]));
    yield;
  }
  for (const s of map.scenery) if (s.kind === 'grand') {
    const { area, foot, room } = GRANDS[s.look!]!, of = TOPS_OF[area];
    if (foot > 0 && of) yield* spots(pen, of[s.look! % of.length]!, [[s.x, s.z, Math.max(0.9, foot > 1 ? foot : room * 0.7)]]);
  }
  if (wild?.coast) { if (!wild.apron) paintMist(pen, map); } else if (wild) { pen.strokeStyle = COLORS.mist; pen.lineWidth = MIST.begins; pen.strokeRect(0, 0, size, size); }
  if (map.mountain) { yield* paintMountain(pen, map); yield* paintWoods(pen, map); }
  return picture;
}

/** The picture is kept in square pieces with this many points on each side. As one it took 82 MB of the graphics chip's memory, and the part of it that shows as much again, however little that was. */
const PIECE = 464;
/** Each piece goes on this far under those beside it, so that no line shows between them. */
const RIM = 8;
/** How many points one piece has on each side, with what goes on under the others. */
export const PIECE_SIZE = PIECE + 2 * RIM;
const acrossOf = (map: WorldMap) => Math.ceil(pointsOf(map) / PIECE);
export const piecesOn = (map: WorldMap) => acrossOf(map) ** 2;
type Corner = readonly [x: number, y: number];
/** Where in the whole picture a piece begins. */
export const cornerOf = (map: WorldMap, piece: number): Corner => { const across = acrossOf(map); return [(piece % across) * PIECE - RIM, Math.floor(piece / across) * PIECE - RIM]; };
/** How far around its middle a square shows, in points. */
const showsOf = (map: WorldMap) => SQUARE * 0.78 * fineOf(map);
const pointOf = (map: WorldMap, square: number): Corner => { const at = middleOfSquare(square), fine = fineOf(map), start = before(map); return [(at.x + start) * fine, (at.z + start) * fine]; };
/** The pieces that these squares lie on, each with its squares. */
export function byPiece(map: WorldMap, squares: readonly number[]) {
  const all = new Map<number, number[]>(), across = acrossOf(map), far = showsOf(map) + RIM, held = (p: number) => Math.max(0, Math.min(across - 1, Math.floor(p / PIECE)));
  for (const square of squares) {
    const [x, y] = pointOf(map, square);
    for (let b = held(y - far); b <= held(y + far); b++) for (let a = held(x - far); a <= held(x + far); a++) { const n = b * across + a, had = all.get(n); if (had) had.push(square); else all.set(n, [square]); }
  }
  return all;
}

type Source = HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
/** Copies these squares onto a piece, in round parts that overlap, so that the edge of what you know looks like a cloud. from: where in the whole picture the source begins, and on: where the piece does. */
export function reveal(pen: Pen, source: Source, map: WorldMap, squares: readonly number[], from: Corner, on: Corner) {
  // A few squares at a time: with thousands of round parts in one go, the browser draws nothing at all.
  for (let i = 0; i < squares.length; i += 24) revealFew(pen, source, map, squares.slice(i, i + 24), from, on);
}
function revealFew(pen: Pen, source: Source, map: WorldMap, squares: readonly number[], from: Corner, on: Corner) {
  const radius = showsOf(map);
  pen.save();
  pen.beginPath();
  // Only what lies around them is copied.
  let left = Infinity, top = Infinity, right = 0, bottom = 0;
  for (const square of squares) {
    const [a, b] = pointOf(map, square), x = a - on[0], y = b - on[1];
    pen.moveTo(x + radius, y);
    pen.arc(x, y, radius, 0, 7);
    left = Math.min(left, x - radius); top = Math.min(top, y - radius); right = Math.max(right, x + radius); bottom = Math.max(bottom, y + radius);
  }
  pen.clip();
  // Within the piece, and within what there is to copy.
  const dx = on[0] - from[0], dy = on[1] - from[1];
  left = Math.max(0, -dx, Math.floor(left)); top = Math.max(0, -dy, Math.floor(top));
  const wide = Math.min(PIECE_SIZE, source.width - dx, Math.ceil(right)) - left, high = Math.min(PIECE_SIZE, source.height - dy, Math.ceil(bottom)) - top;
  if (wide > 0 && high > 0) pen.drawImage(source, left + dx, top + dy, wide, high, left, top, wide, high);
  pen.restore();
}

/** The land as far as you have seen it. The rest is clear. */
export class MapPicture {
  /** What shows, only where something does. */
  private readonly pieces = new Map<number, CanvasRenderingContext2D>();
  /** Squares that still wait for their piece to be unpacked. */
  private readonly waits = new Map<number, number[]>();
  private busy = false;

  /** Paints it in small parts, one for each time that it is asked to go on, and then shows these squares of it in the same way. */
  static *slowly(map: WorldMap, pathed: boolean, seen: () => readonly number[]): Generator<void, MapPicture> {
    const made = new MapPicture(map, pathed, yield* paint(map, pathed)), done = new Set<number>();
    for (;;) {
      yield;
      // Asked again each time, because people walk on meanwhile.
      const next = seen().filter(square => !done.has(square)).slice(0, 24);
      if (!next.length) { void made.pack(); return made; }
      made.reveal(next);
      for (const square of next) done.add(square);
    }
  }
  /** All of it at once, behind the loading screen. */
  static atOnce(map: WorldMap, pathed: boolean) {
    const painting = paint(map, pathed); let part = painting.next(); while (!part.done) part = painting.next();
    const made = new MapPicture(map, pathed, part.value); void made.pack(); return made;
  }
  /** whole: as it was painted, or packed in pieces. */
  constructor(readonly map: WorldMap, /** With the path to the mountain. */ readonly pathed: boolean, private whole: HTMLCanvasElement | readonly Blob[], /** More of it shows. */ private readonly changed = () => {}) {}

  /** Keeps it in packed pieces from now on, which take about a hundredth of the space. */
  private async pack() {
    const { whole, map } = this, packed: Blob[] = [];
    if (!(whole instanceof HTMLCanvasElement)) return;
    const one = canvas(PIECE_SIZE), pen = one.getContext('2d')!;
    for (let n = 0; n < piecesOn(map); n++) {
      const [x, y] = cornerOf(map, n); pen.clearRect(0, 0, PIECE_SIZE, PIECE_SIZE); pen.drawImage(whole, -x, -y);
      const blob = await new Promise<Blob | null>(done => one.toBlob(done));
      if (!blob) return;
      packed.push(blob);
    }
    this.whole = packed; whole.width = whole.height = 0;
  }
  private piece(n: number) {
    let pen = this.pieces.get(n);
    if (!pen) { const made = document.createElement('canvas'); made.width = made.height = PIECE_SIZE; this.pieces.set(n, pen = made.getContext('2d')!); }
    return pen;
  }
  /** What a worker has made of a piece already. */
  take(n: number, shown: ImageBitmap) { this.piece(n).drawImage(shown, 0, 0); shown.close(); }

  /** Shows more of it, a moment later where it has to be unpacked. */
  reveal(squares: readonly number[]) {
    for (const [n, its] of byPiece(this.map, squares)) {
      if (this.whole instanceof HTMLCanvasElement) reveal(this.piece(n), this.whole, this.map, its, [0, 0], cornerOf(this.map, n));
      else this.waits.set(n, [...this.waits.get(n) ?? [], ...its]);
    }
    if (!this.busy && this.waits.size) void this.unpack();
  }
  private async unpack() {
    this.busy = true;
    for (let next; (next = this.waits.entries().next().value);) {
      const [n, squares] = next, corner = cornerOf(this.map, n);
      try {
        const image = await createImageBitmap((this.whole as readonly Blob[])[n]!);
        // All of it may have been forgotten meanwhile, and more may have come.
        reveal(this.piece(n), image, this.map, this.waits.get(n) ?? [], corner, corner); image.close();
      } catch (error) { console.warn('A piece of the map is missing', error, squares.length); }
      this.waits.delete(n); this.changed();
    }
    this.busy = false;
  }
  forget() { this.pieces.clear(); this.waits.clear(); }

  /** In tiles. isNear: whether something this far around a spot can be seen now. */
  draw(pen: CanvasRenderingContext2D, isNear: (at: { x: number; z: number }, far: number) => boolean) {
    const fine = fineOf(this.map), start = before(this.map), long = PIECE_SIZE / fine;
    for (const [n, { canvas: its }] of this.pieces) {
      const [a, b] = cornerOf(this.map, n), x = a / fine - start, z = b / fine - start;
      if (isNear({ x: x + long / 2, z: z + long / 2 }, long * 0.71)) pen.drawImage(its, x, z, long, long);
    }
  }
}
