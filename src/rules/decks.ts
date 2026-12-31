// Bridges and stepping stones that people walk on over water. Browser and server both ask here, so it takes only + - * / and square roots.

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Somewhere above the water that people walk on. A bridge lies along (cos, -sin) and is highest in its middle. A stone is round. */
export interface Deck { readonly x: number; readonly z: number; readonly cos: number; readonly sin: number; /** Half its length, or 0 for a round stone. */ readonly long: number; /** Half its width. */ readonly wide: number; readonly high: number }
/** How high the stone is that somebody stands on here, or 0 where there is none. */
export function deckAt(decks: readonly Deck[] | undefined, x: number, z: number): number {
  if (!decks) return 0;
  let most = 0;
  for (const d of decks) {
    const dx = x - d.x, dz = z - d.z;
    const reach = Math.max(4.6, d.long + d.wide);
    if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
    if (d.long === 0) { const off = length(dx, dz); if (off < d.wide) most = Math.max(most, d.high * Math.min(1, 0.3 + (d.wide - off) * 5)); continue; }
    const t = (dx * d.cos - dz * d.sin) / d.long, across = dx * d.sin + dz * d.cos;
    if (t > -1 && t < 1 && across > -d.wide && across < d.wide) most = Math.max(most, d.high * (1 - t * t));
  }
  return most;
}
/** How far past its ends and its sides a bridge changes where people can stand, in tiles: as far as the land was made dry for it. */
export const NEAR_DECK = { past: 2.4, aside: 2 } as const;
