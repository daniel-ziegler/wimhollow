// The picture of the whole land for the map: flat colors, drawn once. Only the parts that you have seen are copied to the picture that shows.
import { AREAS, GRANDS, type AreaId } from '../../../rules/areas-map';
import { middleOfSquare, pastOf, SQUARE } from '../../../rules/features/map';
import { noise } from '../../../rules/forest';
import { INLAND, type Coast } from '../../../rules/coast';
import type { SceneryKind, Tile, WorldMap } from '../../../rules/map';
import { MIST, mistAt } from '../../../rules/features/mist';
import { mountainOf, onMountain } from '../../../rules/mountain';
import { fromMarket, marketOf, type MarketShape } from '../../../rules/market';
import { mountainPath } from '../../../rules/mountain-path';
import { waterIn } from '../../view/mountain/areas';
import { highIn, snowIn } from '../../view/mountain/ground';

/** Points for each tile. Fewer look blurred once the map is zoomed in, and with more the largest land would not fit into the memory of a phone. */
const fineOf = (map: WorldMap) => (map.mountain === 'climb' ? 4 : 5);
const COLORS = {
  grass: '#4c9854', hollow: '#7656a6', path: '#debc8a', shore: '#e2f6e8', water: '#3e9c9c', mist: '#b4c6de', sea: ['#7fc6b6', '#3f9ea2', '#2a7f95', '#1f6884'], sand: '#efd9a8',
  cloud: '#dfe6f0', cliff: '#7f8bab', cliffs: '#3f8250', meadow: '#5cab74', snow: '#ffffff',
  oak: ['#22624c', '#3a8152'], hollowtree: ['#70307c', '#b566ae'], mushroom: ['#5a58bd', '#8b78d8'],
} as const;
/** What stands out from above. Bushes, rocks and the like are too small to see. Each has the size of its top, in tiles. */
/** The ground of the areas, and what stands there. */
const GROUNDS: Record<AreaId, string> = { giants: '#2f6b48', birches: '#7f8fc0', flowers: '#86c860', brook: '#5aa25a', caps: '#8a62b4', glow: '#4a55ad', shelves: '#6b4a92', puffs: '#9a5cb8' };
const TOPS_OF: { readonly [A in AreaId]?: readonly string[] } = {
  giants: ['#7a5040', '#8a5c48'], birches: ['#b5d465', '#8fc05a'], flowers: ['#fbf6ea', '#e85a44', '#e8709c', '#7a6fd6'], caps: ['#d4587a', '#8a62bf', '#3c8c98', '#e09a68'], glow: ['#7ff0d8', '#86c8ff', '#b6a0ff'], shelves: ['#d3a8c4', '#e0b0cc'], puffs: ['#fbeacc', '#ee7f7c', '#d45a9c', '#4fb0b8'],
};
const TOPS: Partial<Record<SceneryKind, { colors: readonly [string, string]; wide: number }>> = {
  oak: { colors: COLORS.oak, wide: 2.3 }, pine: { colors: COLORS.oak, wide: 1.6 }, hollowtree: { colors: COLORS.hollowtree, wide: 2.3 }, mushroom: { colors: COLORS.mushroom, wide: 1.3 },
};

function canvas(size: number) {
  const made = document.createElement('canvas');
  made.width = made.height = size;
  return made;
}
/** Many round spots of one color, in one go. */
function spots(pen: CanvasRenderingContext2D, color: string, all: readonly (readonly [x: number, z: number, radius: number])[]) {
  pen.fillStyle = color;
  pen.beginPath();
  for (const [x, z, radius] of all) { pen.moveTo(x + radius, z); pen.arc(x, z, radius, 0, 7); }
  pen.fill();
}

/** Snow, meadows, cliffs and the clouds below, from what the mountain's ground is like. */
function paintMountain(pen: CanvasRenderingContext2D, map: WorldMap) {
  const fine = 0.5, { size } = map, shape = mountainOf(map), PAST = pastOf(map.mountain);
  for (let z = -PAST; z < 120; z += fine) for (let x = -PAST; x < size; x += fine) {
    if (!shape.isBeyond(x, z)) continue;
    const { u, v } = onMountain(x, z), high = highIn(u, v);
    pen.fillStyle = COLORS[high < -1.5 ? 'cloud' : shape.roomIn(u, v) <= 0 ? (waterIn(map, u, v) ? 'water' : 'cliff') : snowIn(u, v) ? 'snow' : 'meadow'];
    pen.fillRect(x, z, fine * 1.5, fine * 1.5);
  }
}

/** The ruined market: the green tops of its cliffs, and the open ground between them. */
function paintMarket(pen: CanvasRenderingContext2D, shape: MarketShape) {
  const { x, z } = fromMarket(0, 0), fine = 0.5, { has, room } = marketOf(shape), far = shape === 'large' ? 130 : 80;
  for (let b = z - far; b < z + far; b += fine) for (let a = x - far; a < x + far; a += fine) if (has(a, b)) { pen.fillStyle = room(a, b) > 0 ? COLORS.meadow : COLORS.cliffs; pen.fillRect(a, b, fine * 1.4, fine * 1.4); }
}

/** The sea around an island, deeper further out, with its beaches, and the mist where the mountain begins. */
function paintSea(pen: CanvasRenderingContext2D, map: WorldMap, coast: Coast) {
  const { size } = map, FINE = fineOf(map), fine = 1 / FINE, depths = [0.8, 3, 7], more = fine * 0.4;
  for (let tz = 0; tz < size; tz++) for (let tx = 0; tx < size; tx++) {
    // Most tiles are all land or all deep sea, and only those near the edge are looked at point by point.
    const middle = coast.land(tx + 0.5, tz + 0.5);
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
/** Mist lies over everything that is under it. */
function paintMist(pen: CanvasRenderingContext2D, map: WorldMap) {
  pen.fillStyle = COLORS.mist;
  // Uneven on both sides, as its billows are in the world.
  for (let z = -12; z < 110; z += 0.5) for (let x = -12; x < 180; x += 0.5) {
    const deep = Math.min(x, z);
    if (deep > 24) { x = 180; continue; }
    const wave = 26 * (noise(x / 13 + 40, z / 13 + 40, 879) - 0.5) + 8 * (noise(x / 5 + 40, z / 5 + 40, 880) - 0.5);
    if (deep < 8 + wave && deep > -5 + wave * 0.5 && mistAt(map, Math.min(x, x - deep + 4), Math.min(z, z - deep + 4)) > 0) pen.fillRect(x, z, 0.7, 0.7);
  }
}

/** The land that goes on past the first edges of the map, and the clouds that its coast falls off into there. */
function paintApron(pen: CanvasRenderingContext2D, map: WorldMap) {
  const coast = map.wild!.coast!, fine = 0.5;
  for (let z = -100; z < 80; z += fine) for (let x = -100; x < 190; x += fine) {
    const land = coast.land(x, z), past = x < 0 || z < 0;
    if (land > 0 ? !past : !past && coast.misty(x, z) < 0.55) continue;
    pen.fillStyle = land > 0 ? COLORS.grass : coast.misty(x, z) < 0.55 ? COLORS.sea[3] : COLORS.cloud; pen.fillRect(x, z, fine * 1.4, fine * 1.4);
  }
}

/** On land with the mountain the picture begins this many tiles before the land. */
const before = (map: WorldMap) => (map.mountain ? pastOf(map.mountain) : 0);

function paint(map: WorldMap, pathed: boolean): HTMLCanvasElement {
  const { size, wild } = map, FINE = fineOf(map), picture = canvas((size + before(map)) * FINE), pen = picture.getContext('2d')!;
  pen.scale(FINE, FINE);
  pen.translate(before(map), before(map));
  pen.fillStyle = COLORS.grass;
  pen.fillRect(0, 0, size, size);
  if (wild?.hollow) {
    const violet: [number, number, number][] = [];
    for (let z = 1; z < size; z += 2) for (let x = 1; x < size; x += 2) if (wild.hollow(x, z) > 0.5) violet.push([x, z, 1.7]);
    spots(pen, COLORS.hollow, violet);
  }
  // The areas with a look of their own.
  if (wild?.area) {
    const here = AREAS.map((): [number, number, number][] => []);
    for (let z = 1; z < size; z += 2) for (let x = 1; x < size; x += 2) here[wild.area(x, z)]?.push([x, z, 1.7]);
    AREAS.forEach(({ id }, n) => spots(pen, GROUNDS[id], here[n]!));
  }
  const tiles = (wanted: readonly Tile[], radius: number) => map.tiles.flatMap((tile, i) => (wanted.includes(tile) && !(tile === 'water' && wild?.coast && wild.coast.land(i % size + 0.5, Math.floor(i / size) + 0.5) < 1.6) ? [[i % size + 0.5, Math.floor(i / size) + 0.5, radius] as const] : []));
  spots(pen, COLORS.path, tiles(['path', 'bridge'], 0.95));
  if (pathed) spots(pen, COLORS.path, mountainPath(map).map(([x, z]) => [x, z, 1.15]));
  spots(pen, COLORS.shore, tiles(['water'], 1.3));
  spots(pen, COLORS.water, tiles(['water'], 0.8));
  // An area that reaches past the land's own tiles, beside the sea.
  if (wild?.coast && map.mountain) { const PAST = pastOf(map.mountain); pen.clearRect(-PAST, -PAST, PAST + size, PAST); pen.clearRect(-PAST, 0, PAST, size); }
  if (wild?.coast) paintSea(pen, map, wild.coast);
  if (map.market) paintMarket(pen, map.market);
  // The light comes from the left of the screen, which is this way on the land.
  for (const layer of [0, 1] as const) for (const [kind, top] of Object.entries(TOPS))
    spots(pen, top.colors[layer], map.scenery.filter(s => s.kind === kind).map(s => [s.x - layer * 0.35, s.z + layer * 0.1, top.wide * s.size * (layer ? 0.62 : 1)]));
  for (const s of map.scenery) if (s.kind === 'grand') {
    const { area, foot, room } = GRANDS[s.look!]!, of = TOPS_OF[area];
    if (foot > 0 && of) spots(pen, of[s.look! % of.length]!, [[s.x, s.z, Math.max(0.9, foot > 1 ? foot : room * 0.7)]]);
  }
  if (wild?.apron) paintApron(pen, map); else if (wild?.coast) paintMist(pen, map); else if (wild) { pen.strokeStyle = COLORS.mist; pen.lineWidth = MIST.begins; pen.strokeRect(0, 0, size, size); }
  if (map.mountain) paintMountain(pen, map);
  return picture;
}

/** The land as far as you have seen it. The rest is clear. */
export class MapPicture {
  readonly shown: HTMLCanvasElement;
  /** In tiles: where it begins, along both sides. */
  readonly start: number;
  /** Points for each tile. */
  readonly fine: number;
  private readonly whole: HTMLCanvasElement;

  constructor(readonly map: WorldMap, /** With the path to the mountain. */ readonly pathed = false) {
    this.fine = fineOf(map); this.whole = paint(map, pathed); this.start = -before(map);
    this.shown = canvas(this.whole.width);
  }

  /** Copies more of it, in round pieces that overlap, so that the edge of what you know looks like a cloud. */
  reveal(squares: readonly number[]) {
    if (!squares.length) return;
    const FINE = this.fine;
    const pen = this.shown.getContext('2d')!;
    pen.save();
    pen.beginPath();
    for (const square of squares) {
      const at = middleOfSquare(square), x = at.x - this.start, z = at.z - this.start, radius = SQUARE * 0.78 * FINE;
      pen.moveTo(x * FINE + radius, z * FINE);
      pen.arc(x * FINE, z * FINE, radius, 0, 7);
    }
    pen.clip();
    pen.drawImage(this.whole, 0, 0);
    pen.restore();
  }
  forget() { this.shown.getContext('2d')!.clearRect(0, 0, this.shown.width, this.shown.height); }
}
