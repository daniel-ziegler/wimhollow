// Bridges and stepping stones that people walk on over water. Browser and server both ask here, so it takes only + - * / and square roots.

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Somewhere above the water that people walk on. A bridge lies along (cos, -sin) and is highest in its middle. A stone is round. */
export interface Deck { readonly x: number; readonly z: number; readonly cos: number; readonly sin: number; /** Half its length, or 0 for a round stone. */ readonly long: number; /** Half its width. */ readonly wide: number; readonly high: number }
/** The decks that reach into each square of 8 tiles. It is asked some hundred times for each picture, and a land has many. */
const near = new WeakMap<readonly Deck[], { count: number; squares: Map<number, readonly Deck[]> }>();
const SQUARE = 8, reachOf = (d: Deck) => Math.max(4.6, d.long + d.wide), NONE: readonly Deck[] = [];
function decksNear(decks: readonly Deck[], x: number, z: number): readonly Deck[] {
  let known = near.get(decks);
  // While a land is being made, its list may still grow.
  if (!known || known.count !== decks.length) near.set(decks, known = { count: decks.length, squares: new Map() });
  const tx = Math.floor(x / SQUARE), tz = Math.floor(z / SQUARE), key = tx * 65536 + tz;
  let found = known.squares.get(key);
  if (!found) {
    found = decks.filter(d => { const r = reachOf(d); return d.x + r >= tx * SQUARE && d.x - r <= (tx + 1) * SQUARE && d.z + r >= tz * SQUARE && d.z - r <= (tz + 1) * SQUARE; });
    known.squares.set(key, found = found.length ? found : NONE);
  }
  return found;
}
/** How high the stone is that somebody stands on here, or 0 where there is none. beside: for the picture, from so far beside a bridge on it goes up to the floor bit by bit, so that nobody jumps who steps onto a ramp from the side. */
export function deckAt(decks: readonly Deck[] | undefined, x: number, z: number, beside = 0): number {
  if (!decks) return 0;
  let most = 0;
  for (const d of decksNear(decks, x, z)) {
    const dx = x - d.x, dz = z - d.z, reach = reachOf(d);
    if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
    if (d.long === 0) { const off = length(dx, dz); if (off < d.wide) most = Math.max(most, d.high * Math.min(1, 0.3 + (d.wide - off) * 5)); continue; }
    const t = (dx * d.cos - dz * d.sin) / d.long, across = dx * d.sin + dz * d.cos;
    const inside = d.wide + beside - Math.abs(across);
    if (t > -1 && t < 1 && inside > 0) most = Math.max(most, d.high * (1 - t * t) * (beside ? Math.min(1, inside / beside) : 1));
  }
  return most;
}
/** Whether the boards of a camp lie there, which are a row of round decks. */
export const onWalk = (decks: readonly Deck[] | undefined, x: number, z: number): boolean => !!decks && decksNear(decks, x, z).some(d => d.long === 0 && length(x - d.x, z - d.z) < d.wide);
/** How far past its ends and its sides a bridge changes where people can stand, in tiles: as far as the land was made dry for it. */
export const NEAR_DECK = { past: 2.4, aside: 2 } as const;
