// The old stone ruin near the start. Its tablet says what the game is about. What stands where is here, and
// client/view/ruin/ draws it. Reading the tablet changes nothing, so only the browser knows about it: ui/features/ruin.ts.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import type { Thing } from '../things';
import type { Feature } from './feature';

export interface Spot { x: number; z: number }
/** What the tablet says, line by line. client/view/ruin/letters.ts holds the shapes of these letters and of no others. */
export const TABLET = ['Solve the puzzles.', 'Forge the weapon.', 'Defeat the crusty one.'] as const;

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
const SOLID: readonly (readonly [x: number, z: number, radius: number])[] = [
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
];

/** Raise this when the ruin should stand elsewhere or other stones should be solid, and saved worlds build it again. */
const BUILT = 1;
/** The first of these with room for it. The start is at 64, 64. */
export const SPOTS: readonly Spot[] = [{ x: 55.5, z: 60.5 }, { x: 73, z: 52 }, { x: 80, z: 77.5 }, { x: 48.5, z: 77.5 }];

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
  const [first] = SPOTS, stands = ruinOf(adventure.thingsOf('ruin')), stones = [...adventure.thingsOf('ruin_stone')];
  if (!stands || !hasRoom(adventure.land, first!)) return false;
  return Math.hypot(stands.x - first!.x, stands.z - first!.z) > 0.1 || SOLID.some(([x, z]) => { const spot = fromRuin(first!, x, z); return !stones.some(s => Math.hypot(s.x - spot.x, s.z - spot.z) < 0.1); });
}
function build(adventure: Adventure) {
  for (const old of [...adventure.thingsOf('ruin'), ...adventure.thingsOf('ruin_stone')]) adventure.remove(old);
  adventure.remember('ruin:built', BUILT);
  const ruin = SPOTS.find(spot => hasRoom(adventure.land, spot));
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
    if (!adventure.land.map.wild || adventure.land.map.size < 128 || (adventure.recall('ruin:built') === BUILT && !pushedOut(adventure))) return;
    build(adventure);
  },
};
/** The ruin of this land, if it has one. */
export const ruinOf = (things: Iterable<Thing>): Thing | undefined => { for (const t of things) if (t.kind === 'ruin') return t; return undefined; };
