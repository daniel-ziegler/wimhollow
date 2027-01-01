// How much of the land someone has explored, and the shape of all that there is to explore, for the big map. The shape is one flat color without a river, a path or a place in it, so that it gives nothing away.
import { middleOfSquare, pastOf, SQUARE, squareAt } from '../../../rules/features/map';
import type { Land } from '../../../rules/land';

/** Ground is looked for this many tiles apart. */
const EVERY = 2;
const COLOR = '#2f6a78';

export interface Explorable {
  /** Every square with ground that people can walk on, so that all of them can be explored. The sea and the cliffs don't count. */
  readonly squares: ReadonlySet<number>;
  /** Their shape, with one point for each tile, and where it begins along both sides, in tiles. */
  readonly shape: HTMLCanvasElement;
  readonly start: number;
}

/** Stops after every small part, because looking at all of the land would hold up the game. */
export function* explorableOn(land: Land): Generator<void, Explorable> {
  const { size, mountain } = land.map, past = mountain ? pastOf(mountain) : 0, squares = new Set<number>();
  const isGround = (x: number, z: number) => (land.beyond(x, z) ? land.hasRoom(x, z, 0.1) : land.dry(x, z) && !land.steep(x, z));
  for (let z = EVERY / 2 - past; z < size; z += EVERY) {
    // Asking what the ground is takes long, so a row is done in several parts.
    for (let x = EVERY / 2 - past, n = 1; x < size; x += EVERY, n++) { const square = squareAt(x, z); if (!squares.has(square) && isGround(x, z)) squares.add(square); if (n % 12 === 0) yield; }
    yield;
  }
  // Rivers, ponds and rocks would show as gaps in it, so whatever lies between two pieces of ground belongs to the shape too.
  const all = new Set(squares), across = [squareAt(SQUARE, 0), squareAt(0, SQUARE), squareAt(SQUARE, SQUARE), squareAt(SQUARE, -SQUARE)];
  for (let round = 0; round < 2; round++) {
    const had = new Set(all);
    for (const square of had) for (const by of across) for (const to of [square + by, square - by]) if (!had.has(to) && across.some(way => had.has(to + way) && had.has(to - way))) all.add(to);
    yield;
  }
  const shape = document.createElement('canvas'), pen = shape.getContext('2d')!;
  shape.width = shape.height = size + past;
  pen.fillStyle = COLOR;
  let done = 0;
  pen.beginPath();
  // Round pieces of the same size as those that are uncovered, see MapPicture.
  for (const square of all) {
    const { x, z } = middleOfSquare(square), radius = SQUARE * 0.78;
    pen.moveTo(x + past + radius, z + past); pen.arc(x + past, z + past, radius, 0, 7);
    if (++done % 300 === 0) { pen.fill(); pen.beginPath(); yield; }
  }
  pen.fill();
  return { squares, shape, start: -past };
}

/** What share of it these squares are, in words. The first steps already count, and it says 100% only once nothing is left. */
export function shareOf({ squares }: Explorable, seen: ReadonlySet<number>): string {
  let found = 0;
  for (const square of seen) if (squares.has(square)) found++;
  const share = squares.size ? (found / squares.size) * 100 : 0;
  return `${share < 10 ? (Math.floor(share * 10) / 10).toFixed(1) : Math.floor(share)}%`;
}
