// The ground plan of walls and doors: straight along the edge of a tile, or, for walls, slanting from corner to corner or curved.
// Everything that asks where a wall is, which side of it something is on or where it ends asks here, for the rules and the drawing alike.
import type { Thing, ThingState } from './things';

interface Spot { x: number; z: number }
/**
 * The `form` in a wall's state. Saved, so never change the numbers.
 * A straight one lies on the edge of a tile and has 2 turns. A diagonal one goes through its tile from corner to corner and has 2.
 * A curve is a quarter of a circle: a small one, 1 tile from its middle, goes through one tile, and a large one, 2 tiles from its middle, through 3 of a block of 4. Both have 4 turns, and four of them make a circle.
 * A small curve and a diagonal stand in the middle of their tile, and a large curve on the corner in the middle of its block.
 * Both curves turned by 45 degrees have forms of their own: their ends are on one line of the grid, 1 or 2 tiles apart, so they are smaller in the way that a straight wall is shorter than a diagonal one.
 * They bend into the tile or the two tiles beside that line. The small one stands in the middle of its tile, and the large one on the corner between its two.
 */
export const STRAIGHT = 0, DIAGONAL = 1, CURVE = 2, LARGE_CURVE = 3, CURVE_45 = 4, LARGE_CURVE_45 = 5;
export const TURNS = [2, 2, 4, 4, 4, 4] as const;
export type Form = 0 | 1 | 2 | 3 | 4 | 5;
export const isLarge = (form: Form) => form === LARGE_CURVE || form === LARGE_CURVE_45;
/** Whether it is one of the two curves whose ends are on one line of the grid. */
export const isAslant = (form: Form) => form >= CURVE_45;
/** The same curve without the 45 degrees. */
export const plainOf = (form: Form): Form => (isAslant(form) ? form - 2 as Form : form);
/** Which way it goes from one end to the other, in eighths of a turn from 0 to 3, whether it bends between them or not. A door or a window fits a wall that has its own. */
export const angleOf = (form: Form, turn: number): number => (Math.abs(turn) % 2) * 2 + (form === STRAIGHT || isAslant(form) ? 0 : 1);
/** What a piece of each form costs, in straight ones. */
export const FORM_COSTS = [1, 1, 1, 3, 1, 2] as const;
export const isForm = (value: unknown): value is Form => value === 0 || value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
export const formOf = (state: ThingState): Form => (isForm(state.form) ? state.form : STRAIGHT);
export type Piece = Pick<Thing, 'x' | 'z' | 'state'>;

/** Turned by that many quarters, like a shape that is drawn. */
function turned(turn: number, x: number, z: number): readonly [number, number] {
  switch (((turn % 4) + 4) % 4) { case 1: return [z, -x]; case 2: return [-x, -z]; case 3: return [-z, x]; default: return [x, z]; }
}
const turnOf = ({ state }: Piece) => Math.floor(Number(state.turn)) || 0;
/** How far a curve is from the middle of its circle. That middle is half of this from its spot along both x and z, or with 45 degrees one tile along z. */
export const roundOf = (form: Form) => (isLarge(form) ? 2 : 1) * (isAslant(form) ? Math.SQRT1_2 : 1);
const LOCAL_ENDS = [[-0.5, 0, 0.5, 0], [-0.5, 0.5, 0.5, -0.5], [-0.5, 0.5, 0.5, -0.5], [-1, 1, 1, -1], [-0.5, -0.5, 0.5, -0.5], [-1, 0, 1, 0]] as const, S = Math.SQRT1_2;
/** Which way each form goes on from its two ends. */
const LOCAL_WAYS = [[1, 0, -1, 0], [S, -S, -S, S], [1, 0, 0, 1], [1, 0, 0, 1], [S, S, -S, S], [S, S, -S, S]] as const;

/** The two corners that it joins. */
export function endsOf(piece: Piece): readonly [Spot, Spot] {
  const [ax, az, bx, bz] = LOCAL_ENDS[formOf(piece.state)], turn = turnOf(piece), a = turned(turn, ax, az), b = turned(turn, bx, bz);
  return [{ x: piece.x + a[0], z: piece.z + a[1] }, { x: piece.x + b[0], z: piece.z + b[1] }];
}
/** The way it goes from each of them, 1 long. */
export function waysOf(piece: Piece): readonly [Spot, Spot] {
  const [ax, az, bx, bz] = LOCAL_WAYS[formOf(piece.state)], turn = turnOf(piece), a = turned(turn, ax, az), b = turned(turn, bx, bz);
  return [{ x: a[0], z: a[1] }, { x: b[0], z: b[1] }];
}
/** A spot as the curve sees it: from the middle of its circle, with the curve where both are above 0. */
function inCircle(piece: Piece, at: Spot): readonly [number, number] {
  const form = formOf(piece.state), half = roundOf(form) / 2, [x, z] = turned(-turnOf(piece), at.x - piece.x, at.z - piece.z);
  return isAslant(form) ? [(z + 1 + x) * S, (z + 1 - x) * S] : [x + half, z + half];
}
/** The way back: a spot seen from the middle of the circle, as it lies in a curve of this form with turn 0. */
export function fromCircle(form: Form, x: number, z: number): readonly [number, number] {
  const half = roundOf(form) / 2;
  return isAslant(form) ? [(x - z) * S, (x + z) * S - 1] : [x - half, z - half];
}
/** `count` + 1 spots along it, from one end to the other. */
export function pathOf(piece: Piece, count: number): Spot[] {
  const form = formOf(piece.state), [a, b] = endsOf(piece), round = roundOf(form), turn = turnOf(piece);
  return Array.from({ length: count + 1 }, (_, i) => {
    if (i === 0) return a;
    if (i === count) return b;
    const t = i / count;
    if (form < CURVE) return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    const angle = Math.PI / 2 * (1 - t), [x, z] = turned(turn, ...fromCircle(form, round * Math.cos(angle), round * Math.sin(angle)));
    return { x: piece.x + x, z: piece.z + z };
  });
}

/** The point of it that is nearest to a spot. */
export function nearestOnWall(piece: Piece, to: Spot): Spot {
  const form = formOf(piece.state), { x, z } = piece;
  if (form === STRAIGHT) {
    const along = (middle: number, at: number) => Math.max(middle - 0.5, Math.min(middle + 0.5, at));
    return turnOf(piece) % 2 ? { x, z: along(z, to.z) } : { x: along(x, to.x), z };
  }
  const [a, b] = endsOf(piece);
  if (form === DIAGONAL) {
    const dx = b.x - a.x, dz = b.z - a.z, t = ((to.x - a.x) * dx + (to.z - a.z) * dz) / 2;
    return t <= 0 ? a : t >= 1 ? b : { x: a.x + dx * t, z: a.z + dz * t };
  }
  const [cx, cz] = inCircle(piece, to), round = roundOf(form), far = Math.sqrt(cx * cx + cz * cz);
  if (cx <= 0 || cz <= 0) return cz > cx ? a : b;
  const back = turned(turnOf(piece), ...fromCircle(form, cx / far * round, cz / far * round));
  return { x: x + back[0], z: z + back[1] };
}
/** Whether a point that nearestOnWall() gave is one of its ends. */
export const isEnd = (piece: Piece, at: Spot) => endsOf(piece).some(e => e.x === at.x && e.z === at.z);

/** Which side of a slanting or curved wall a spot in its tiles is on. The inside of a curve is false. */
export function isAcross(piece: Piece, at: Spot): boolean {
  const form = formOf(piece.state);
  if (form === DIAGONAL) { const [x, z] = turned(-turnOf(piece), at.x - piece.x, at.z - piece.z); return x + z > 0; }
  const [x, z] = inCircle(piece, at), round = roundOf(form);
  return x * x + z * z > round * round;
}
/** The tiles that a slanting or curved wall goes through, each by its lowest x and z. A straight one goes between two and has none. */
export function tilesThrough(piece: Piece): readonly Spot[] {
  const form = formOf(piece.state);
  if (form === STRAIGHT) return [];
  if (!isLarge(form)) return [{ x: Math.floor(piece.x), z: Math.floor(piece.z) }];
  return (form === LARGE_CURVE ? [[0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const : [[-0.5, 0.5], [0.5, 0.5]] as const).map(([dx, dz]) => { const [x, z] = turned(turnOf(piece), dx, dz); return { x: Math.floor(piece.x + x), z: Math.floor(piece.z + z) }; });
}
/** How far a straight line from a spot gets until it meets the wall, or null if it never does. The way (dx, dz) is 1 long. */
export function meets(piece: Piece, from: Spot, dx: number, dz: number): number | null {
  const form = formOf(piece.state);
  if (form < CURVE) {
    const [a, b] = endsOf(piece), wx = b.x - a.x, wz = b.z - a.z, across = dx * wz - dz * wx;
    if (Math.abs(across) < 1e-9) return null;
    const ax = a.x - from.x, az = a.z - from.z, far = (ax * wz - az * wx) / across, on = (ax * dz - az * dx) / across;
    return far >= 0 && on >= -1e-6 && on <= 1 + 1e-6 ? far : null;
  }
  const [x, z] = inCircle(piece, from), [tx, tz] = turned(-turnOf(piece), dx, dz), [wx, wz] = isAslant(form) ? [(tz + tx) * S, (tz - tx) * S] : [tx, tz], round = roundOf(form), half = x * wx + z * wz, root = half * half - (x * x + z * z - round * round);
  if (root < 0) return null;
  for (const far of [-half - Math.sqrt(root), -half + Math.sqrt(root)]) if (far >= 0 && x + wx * far >= -1e-6 && z + wz * far >= -1e-6) return far;
  return null;
}
