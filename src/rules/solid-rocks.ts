// Rocks that stop people wherever they are drawn. A piece of scenery is one circle, which is smaller than its rock, so people could walk into its sides,
// and the largest rocks of the waterfall stopped nobody where they reach past the bank. Here every rock gets the circles that fill its outline.
import boulders from './boulder-feet.json';
import feet from './rock-feet.json';
import { chance } from './forest';
import type { Scenery, Solid, WorldMap } from './map';
import { AROUND_SPRING, FALLS, fallsAt } from './waterfall';

/** The clumps in client/view/forest/rocks.ts: the first ROCKS are for rocks, and the taller rest for those larger than LARGE. */
export const ROCKS = 3, LARGE = 1.12;
const CLUMPS = [0, 1, 2, 3, 4] as const;
/** The clumps that stand in the Mushroom Hollow. */
export const HOLLOW_CLUMPS = [0, 2, 3] as const;
/** Which clump a rock is drawn as: its place in CLUMPS, or in HOLLOW_CLUMPS for a rock of the Hollow. */
export function clumpOf({ id, size }: Scenery, inHollow: boolean): number {
  const fit = (inHollow ? HOLLOW_CLUMPS : CLUMPS).flatMap((clump, i) => ((clump >= ROCKS) === size > LARGE ? [i] : []));
  return fit[Math.floor(chance(id, 3, 8) * fit.length)]!;
}

/** Gaps between rocks, trees and water that nobody could get out of now. They are filled. */
const GAPS: readonly (readonly [number, number])[] = [[56.8, 33.3], [118.2, 46.3], [4.4, 49.7], [4.1, 49.9], [152.1, 123.3], [178.2, 135.8], [149.2, 147.3], [185.8, 157.9], [50.7, 180.3], [122.9, 210.2], [16.1, 211.2], [180.2, 212.4], [214.8, 214.1], [101.8, 217.4], [57, 33.6], [179.4, 49.2], [166.3, 52.8], [59.3, 90.2], [194.2, 94.7], [136.5, 121.1], [115.7, 167.3], [212.7, 209.7], [40.1, 222.2], [5.9, 50.1], [9.8, 161.9], [89.7, 209.9], [49.4, 93.8], [194.8, 94.5]];
/** The same on forest-13, where the Hollow lies further away. */
export const GAPS_FURTHER: typeof GAPS = [[4.4, 49.7], [4.1, 49.9], [168.1, 139.3], [201.8, 173.9], [138.9, 226.2], [194.2, 94.7], [115.7, 167.3], [40.1, 222.2], [5.9, 50.1], [9.8, 161.9], [89.7, 209.9], [49.4, 93.8], [194.8, 94.5], [225, 127.2], [89.4, 230.4], [243.2, 4.2], [263.2, 6.6], [286.2, 15.6], [286.4, 15.8], [254.4, 38.6], [266.2, 60], [147.8, 89.2], [134.8, 102.2], [281.4, 122], [121.8, 146], [122, 146.2], [290.8, 162.6], [250.6, 170.8], [274.1, 185.6], [292, 225.8], [252.4, 252.6], [286.4, 254.6], [299, 260.2], [276.2, 266.6], [4.4, 280], [210, 290.6], [226, 298]];

/** Circles that fill a round spot of any size. Land only looks one tile around, so none of them is wider than this. */
export const WIDEST = 0.7;
const TURN = [0.9238795, 0.3826834] as const; // the cosine and sine of 22.5 degrees
export function disc(x: number, z: number, radius: number, of: number): Solid[] {
  if (radius <= WIDEST) return [];
  const all: Solid[] = [{ x, z, radius: WIDEST, of, tall: true }];
  for (let r = radius - 0.62; r > 0.35; r -= 0.9) { let a = 1, b = 0; for (let i = 0; i < 16; i++) { if (r > 1.2 || i % 2 === 0) all.push({ x: x + a * r, z: z + b * r, radius: 0.62, of, tall: true }); [a, b] = [a * TURN[0] - b * TURN[1], a * TURN[1] + b * TURN[0]]; } }
  return all;
}
/** Rocks larger than this are the great boulders of the brook. */
const GREAT = 2.2;
/** The great boulders that each have a shape of their own, in the order of GREATS in client/view/forest/rocks.ts: how far one reaches from its middle at size 1, and the largest size it comes in, so that the tall ones don't hide too much. */
export const GREATS: readonly { readonly wide: number; readonly most: number }[] = [
  { wide: 0.86, most: 5.4 }, { wide: 0.72, most: 3.9 }, { wide: 0.92, most: 5.6 }, { wide: 0.84, most: 4.6 }, { wide: 0.84, most: 4.8 }, { wide: 0.84, most: 5 },
  { wide: 0.7, most: 4.6 }, { wide: 0.72, most: 4.2 }, { wide: 0.74, most: 4.8 }, { wide: 0.82, most: 4.8 }, { wide: 0.84, most: 5.2 }, { wide: 0.86, most: 5.6 },
];

/** The circles that fill the outline of a great boulder. */
export const greatSolids = (s: Pick<Scenery, 'id' | 'x' | 'z' | 'size'>, shape: number): Solid[] => boulders[shape]!.flatMap(([x, z, r]): Solid[] => { const at = { x: s.x + x! * s.size, z: s.z + z! * s.size }, radius = r! * s.size; return radius > WIDEST ? disc(at.x, at.z, radius, s.id) : [{ ...at, radius, of: s.id, ...(radius > 0.45 && { tall: true as const }) }]; });
/** The same land, where nobody walks into the sides of a rock. All scenery keeps its place and number. */
export function withSolidRocks(land: WorldMap, gaps = GAPS): WorldMap {
  const solids: Solid[] = [...land.solids ?? []], by = land.wild?.falls ?? { x: 0, z: 0 };
  for (const s of land.scenery) {
    if (s.kind !== 'rock') continue;
    if (s.shape !== undefined) {
      solids.push(...greatSolids(s, s.shape));
      continue;
    }
    const inHollow = s.look !== undefined, which = clumpOf(s, inHollow);
    for (const [x, z, r] of feet.clumps[inHollow ? HOLLOW_CLUMPS[which]! : which]!) if (s.size > GREAT && r! * s.size > WIDEST) solids.push(...disc(s.x + x! * s.size, s.z + z! * s.size, r! * s.size, s.id)); else solids.push({ x: s.x + x! * s.size, z: s.z + z! * s.size, radius: r! * s.size, of: s.id });
  }
  for (const [rocks, circles] of [[FALLS, feet.falls], [AROUND_SPRING, feet.spring]] as const)
    rocks.forEach(({ u, v, stood = [u, v] }, i) => { const at = fallsAt(...stood); for (const [x, z, r] of circles[i]!) solids.push({ x: at.x + by.x + x!, z: at.z + by.z + z!, radius: r! }); });
  for (const [x, z] of gaps) solids.push({ x, z, radius: 0.15 });
  return { ...land, solids };
}
