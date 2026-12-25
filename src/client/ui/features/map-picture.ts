// The picture of the whole land for the map: flat colors, drawn once. Only the parts that you have seen are copied to the picture that shows.
import { middleOfSquare, SQUARE } from '../../../rules/features/map';
import type { SceneryKind, Tile, WorldMap } from '../../../rules/map';
import { MIST } from '../../../rules/features/mist';

/** Points for each tile. */
export const FINE = 3;
const COLORS = {
  grass: '#4c9854', hollow: '#7656a6', path: '#debc8a', shore: '#e2f6e8', water: '#3e9c9c', mist: '#b4c6de',
  oak: ['#22624c', '#3a8152'], hollowtree: ['#70307c', '#b566ae'], mushroom: ['#5a58bd', '#8b78d8'],
} as const;
/** What stands out from above. Bushes, rocks and the like are too small to see. Each has the size of its top, in tiles. */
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

function paint(map: WorldMap): HTMLCanvasElement {
  const { size, wild } = map, picture = canvas(size * FINE), pen = picture.getContext('2d')!;
  pen.scale(FINE, FINE);
  pen.fillStyle = COLORS.grass;
  pen.fillRect(0, 0, size, size);
  if (wild?.hollow) {
    const violet: [number, number, number][] = [];
    for (let z = 1; z < size; z += 2) for (let x = 1; x < size; x += 2) if (wild.hollow(x, z) > 0.5) violet.push([x, z, 1.7]);
    spots(pen, COLORS.hollow, violet);
  }
  const tiles = (wanted: readonly Tile[], radius: number) => map.tiles.flatMap((tile, i) => (wanted.includes(tile) ? [[i % size + 0.5, Math.floor(i / size) + 0.5, radius] as const] : []));
  spots(pen, COLORS.path, tiles(['path', 'bridge'], 0.95));
  spots(pen, COLORS.shore, tiles(['water'], 1.3));
  spots(pen, COLORS.water, tiles(['water'], 0.8));
  // The light comes from the left of the screen, which is this way on the land.
  for (const layer of [0, 1] as const) for (const [kind, top] of Object.entries(TOPS))
    spots(pen, top.colors[layer], map.scenery.filter(s => s.kind === kind).map(s => [s.x - layer * 0.35, s.z + layer * 0.1, top.wide * s.size * (layer ? 0.62 : 1)]));
  if (wild) { pen.strokeStyle = COLORS.mist; pen.lineWidth = MIST.begins; pen.strokeRect(0, 0, size, size); }
  return picture;
}

/** The land as far as you have seen it. The rest is clear. */
export class MapPicture {
  readonly shown: HTMLCanvasElement;
  private readonly whole: HTMLCanvasElement;

  constructor(readonly map: WorldMap) {
    this.whole = paint(map);
    this.shown = canvas(this.whole.width);
  }

  /** Copies more of it, in round pieces that overlap, so that the edge of what you know looks like a cloud. */
  reveal(squares: readonly number[]) {
    if (!squares.length) return;
    const pen = this.shown.getContext('2d')!;
    pen.save();
    pen.beginPath();
    for (const square of squares) {
      const { x, z } = middleOfSquare(square), radius = SQUARE * 0.78 * FINE;
      pen.moveTo(x * FINE + radius, z * FINE);
      pen.arc(x * FINE, z * FINE, radius, 0, 7);
    }
    pen.clip();
    pen.drawImage(this.whole, 0, 0);
    pen.restore();
  }
  forget() { this.shown.getContext('2d')!.clearRect(0, 0, this.shown.width, this.shown.height); }
}
