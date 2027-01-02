// The old stone ruin near the start. Its tablet has a notice from before the Hollow fell, in Becca's words, and says nothing about what to do: Wim does that. What stands where is here, and
// client/view/ruin/ draws it. Reading the tablet changes nothing, so only the browser knows about it: ui/features/ruin.ts.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import { nearestOn, solidRadius, type Thing } from '../things';
import type { Feature } from './feature';

export interface Spot { x: number; z: number }
/** What the tablet says, line by line. client/view/ruin/letters.ts has every letter, digit and common mark. */
export const TABLET = ['What a wondrous moon', 'fest we had this year.', 'The city has never', 'bustled so brightly.', 'We lit it by hand, no', 'spirit tech. Alodine', 'was so pleased.'] as const;

// Around the ruin's middle, x runs right along the back wall and z toward whoever reads the tablet.
/** The ruin is turned this much, in radians, so that the camera sees its front and a little of one side. */
export const TURN = 0.373;
const COS = 0.9312, SIN = 0.3644;
export const fromRuin = (ruin: Spot, x: number, z: number): Spot => ({ x: ruin.x + x * COS + z * SIN, z: ruin.z - x * SIN + z * COS });
export const toRuin = (ruin: Spot, { x, z }: Spot): Spot => { const dx = x - ruin.x, dz = z - ruin.z; return { x: dx * COS - dz * SIN, z: dx * SIN + dz * COS }; };

/** The walls that still stand, from one end to the other. */
export const WALLS = {
  left: { from: [-3.9, -2], to: [-1.75, -2] }, right: { from: [1.75, -2], to: [3.7, -2] }, side: { from: [3.7, -1.7], to: [3.7, 1.5] },
} as const;
/** Heaps of rubble: x, z, how far they reach, how high, and how many stones. */
export const HEAPS = [[-3.1, -1, 1, 0.6, 26], [2.7, -1.15, 0.65, 0.35, 12], [-3.4, 1.5, 0.7, 0.35, 14], [3.3, 2.3, 0.55, 0.3, 10]] as const;
export const GATE = { x: 1.45, z: -2 } as const;
/** The bottom of the tablet's front. */
export const AT_TABLET = { x: 0, z: 0 } as const;
/** How far it reaches from its middle. */
const REACH = { left: 4.6, right: 4.5, back: 2.6, front: 2.9 };

/** Round spots that nobody walks through: x, z and radius. */
type Solid = readonly [x: number, z: number, radius: number];
/** Those that came later. Ruins that stood before get them too, see addStones. */
const LATER: readonly Solid[] = [
  // The other side of those steps.
  [4.62, 0.74, 0.3], [4.62, 0.37, 0.3], [4.62, -0.05, 0.31], [4.62, -0.44, 0.31],
  // The back of the tablet's foot.
  [-0.7, -0.33, 0.29], [0, -0.33, 0.29], [0.7, -0.33, 0.29],
  // A wedge of the arch behind the tablet, and one end of the wedge in front of it.
  [-1.83, -0.95, 0.33], [1.55, 0.82, 0.2],
  // Stones at the edges of the heaps, and single ones that reach up to the shins or higher. Lower ones are stepped over.
  [-4.1, -0.93, 0.27], [-2.32, -0.55, 0.24], [-3, 1.95, 0.26], [-3.72, 1.12, 0.24], [3, 2.62, 0.24], [-3.27, 0.57, 0.3], [-2.66, 1.8, 0.2], [2.6, 0.12, 0.27],
  // Gaps between those that are too narrow to get out of.
  [3.08, 0.1, 0.24], [3.08, -0.42, 0.24], [-2.82, 0.02, 0.2],
  // Behind the heap at the right, where people stood hidden and only one way led out.
  [2.88, 0.68, 0.3], [2.5, 0.72, 0.2],
];
const SOLID: readonly Solid[] = [
  ...Object.values(WALLS).flatMap(({ from: [x0, z0], to: [x1, z1] }) => {
    const n = Math.ceil((Math.abs(x1 - x0) + Math.abs(z1 - z0)) / 0.5);
    return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0.34] as const);
  }),
  ...HEAPS.map(([x, z, wide]) => [x, z, wide * 0.7] as const),
  [-GATE.x, GATE.z, 0.5], [GATE.x, GATE.z, 0.5],
  // The tablet, and the big stones that fell from the arch.
  [-0.55, 0, 0.45], [0, 0.1, 0.55], [0.55, 0, 0.45], [-2.15, 0.4, 0.5], [1.85, 0.8, 0.36],
  // Steps behind the side wall that lead nowhere now.
  [4.15, 0.6, 0.42], [4.15, -0.1, 0.42],
  ...LATER,
];

/** Raise this when the ruin should stand elsewhere, and saved worlds build it again. */
const BUILT = 1;
/** Says that a ruin has LATER. */
const STONES = 'ruin:stones';
/** The first of these with room for it. The start is at 64, 64. */
export const SPOTS: readonly Spot[] = [{ x: 55.5, z: 60.5 }, { x: 73, z: 52 }, { x: 80, z: 77.5 }, { x: 48.5, z: 77.5 }];
/** On land with places of its own it has one there. */
const spotsOn = ({ map: { places } }: Land): readonly Spot[] => (places ? [{ x: places.ruin[0], z: places.ruin[1] }, ...SPOTS] : SPOTS);

const covers = (ruin: Spot, spot: Spot, more = 0) => {
  const { x, z } = toRuin(ruin, spot);
  return x > -REACH.left - more && x < REACH.right + more && z > -REACH.back - more && z < REACH.front + more;
};
/** Whether no tree stands there, no water is there and nobody has put anything there. Things to pick up and the ruin itself don't count. */
export function hasRoom({ map, objects, things, felled }: Land, ruin: Spot): boolean {
  return !map.scenery.some(s => !felled.has(s.id) && covers(ruin, s, s.radius)) && ![...objects.values()].some(o => covers(ruin, { x: o.x + 0.5, z: o.z + 0.5 }, 0.5))
    && ![...things.values()].some(t => t.kind !== 'pickup' && t.kind !== 'ruin' && t.kind !== 'ruin_stone' && covers(ruin, t, 0.5));
}

/** Whether something on an older land took the ruin's first spot, or pushed some of its stones aside, and that spot is free now. */
function pushedOut(adventure: Adventure) {
  const [first] = spotsOn(adventure.land), stands = ruinOf(adventure.thingsOf('ruin')), stones = [...adventure.thingsOf('ruin_stone')];
  if (!stands || !hasRoom(adventure.land, first!)) return false;
  return Math.hypot(stands.x - first!.x, stands.z - first!.z) > 0.1 || SOLID.some(([x, z]) => { const spot = fromRuin(first!, x, z); return !stones.some(s => Math.hypot(s.x - spot.x, s.z - spot.z) < 0.1); });
}
/** Makes the later stones solid in a ruin that people have put things around, except where something of theirs is. Otherwise it is built again. */
function addStones(adventure: Adventure, ruin: Spot) {
  const there = [...adventure.things.values()].filter(t => t.kind !== 'pickup' && t.kind !== 'ruin' && t.kind !== 'ruin_stone' && covers(ruin, t, 1));
  for (const [x, z, wide] of LATER) {
    const spot = fromRuin(ruin, x, z);
    if (!there.some(t => { const near = nearestOn(t, spot); return Math.hypot(near.x - spot.x, near.z - spot.z) < wide + Math.max(0.3, solidRadius(t)); })) adventure.add('ruin_stone', spot.x, spot.z, { wide });
  }
}
function build(adventure: Adventure) {
  for (const old of [...adventure.thingsOf('ruin'), ...adventure.thingsOf('ruin_stone')]) adventure.remove(old);
  adventure.remember('ruin:built', BUILT); adventure.remember(STONES, true);
  const ruin = spotsOn(adventure.land).find(spot => hasRoom(adventure.land, spot));
  if (!ruin) return;
  for (const lying of adventure.thingsOf('pickup')) if (covers(ruin, lying, 0.3)) adventure.remove(lying);
  // Only the paving, so that grass grows up to the walls. Each call clears three tiles by three.
  for (const x of [-1.2, 0, 1.2]) for (const z of [-0.6, 0.6, 1.8]) { const spot = fromRuin(ruin, x, z); adventure.clearGround(spot.x, spot.z); }
  adventure.add('ruin', ruin.x, ruin.z);
  for (const [x, z, wide] of SOLID) { const spot = fromRuin(ruin, x, z); adventure.add('ruin_stone', spot.x, spot.z, { wide }); }
}

export const ruin: Feature = {
  open(adventure) {
    // The spots were picked for this land.
    if (!adventure.land.map.wild || adventure.land.map.size < 128) return;
    const stands = ruinOf(adventure.thingsOf('ruin'));
    if (adventure.recall('ruin:built') !== BUILT || pushedOut(adventure)) build(adventure);
    else if (stands && !adventure.recall(STONES)) { addStones(adventure, stands); adventure.remember(STONES, true); }
  },
};
/** The ruin of this land, if it has one. */
export const ruinOf = (things: Iterable<Thing>): Thing | undefined => { for (const t of things) if (t.kind === 'ruin') return t; return undefined; };
