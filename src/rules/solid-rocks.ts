// Rocks that stop people wherever they are drawn. A piece of scenery is one circle, which is smaller than its rock, so people could walk into its sides,
// and the largest rocks of the waterfall stopped nobody where they reach past the bank. Here every rock gets the circles that fill its outline.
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
/** The same on the land with the widest Hollow, where the trees at two of those are gone. */
export const GAPS_WIDER: typeof GAPS = [...GAPS.filter(([x, z]) => !((x === 180.2 && z === 212.4) || (x === 214.8 && z === 214.1))), [209, 111.2], [251.8, 114.2], [246, 174.4], [89.4, 230.4], [234.2, 241.2], [169.4, 243.8]];

/** The same land, where nobody walks into the sides of a rock. All scenery keeps its place and number. */
export function withSolidRocks(land: WorldMap, gaps = GAPS): WorldMap {
  const solids: Solid[] = [], by = land.wild?.falls ?? { x: 0, z: 0 };
  for (const s of land.scenery) {
    if (s.kind !== 'rock') continue;
    const inHollow = s.look !== undefined, which = clumpOf(s, inHollow);
    for (const [x, z, r] of feet.clumps[inHollow ? HOLLOW_CLUMPS[which]! : which]!) solids.push({ x: s.x + x! * s.size, z: s.z + z! * s.size, radius: r! * s.size, of: s.id });
  }
  for (const [rocks, circles] of [[FALLS, feet.falls], [AROUND_SPRING, feet.spring]] as const)
    rocks.forEach(({ u, v }, i) => { const at = fallsAt(u, v); for (const [x, z, r] of circles[i]!) solids.push({ x: at.x + by.x + x!, z: at.z + by.z + z!, radius: r! }); });
  for (const [x, z] of gaps) solids.push({ x, z, radius: 0.15 });
  return { ...land, solids };
}
