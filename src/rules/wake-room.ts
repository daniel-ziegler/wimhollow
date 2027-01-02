// The first room of the cave that new players might wake up in, for trying it out (/?test=wake-room). It is the first room on Becca's map of that cave: an old device that you wake up in, a sign that brings up a puzzle, a little door behind the puzzle, and a stone door to the next room, which isn't built.
// Places are in tiles from the middle of the room: r to the right on the screen, u toward the camera. What it looks like is painted ahead, see client/view/wake-room/.
import { fromCave, type CaveWalls } from './cave';
import type { Solid, WorldMap } from './map';
import { meadow } from './meadow';
import { WIDE_PLACES } from './wide-map';

type Spot = { x: number; z: number };
const MIDDLE = { x: 32, z: 32 };
export const inRoom = (r: number, u: number): Spot => fromCave(MIDDLE, r, u);
/** The other way round. */
export const fromRoom = ({ x, z }: Spot) => { const dx = x - MIDDLE.x, dz = z - MIDDLE.z, c = Math.cos(0.733), s = Math.sin(0.733); return { r: dx * c - dz * s, u: dx * s + dz * c }; };
/** The bed of the device, the small desk beside it, the puzzle, the little door behind it, the door to the next room and which way that faces, and where people are once they are through. */
export const AT = { bed: [-4.9, 1.5], desk: [-2.35, 3.75], puzzle: [1.8, -2.4], niche: [1.8, -6.0], side: [7.0, -3.35] } as const;
const SIDE_TURN = -0.55;
/** So much in front of the door to the next room, and so much to its side. */
const atDoor = (front: number, across: number) => inRoom(AT.side[0] + front * Math.sin(SIDE_TURN) + across * Math.cos(SIDE_TURN), AT.side[1] + front * Math.cos(SIDE_TURN) - across * Math.sin(SIDE_TURN));
/** The puzzle there, which everybody begins with in today's game too. */
export const BOARD = 'dawn';
/** What the little door gives: these recipes, and a workbench to put down. */
export const TEACHES = ['workbench', 'axe_stone', 'pick_stone'] as const;
/** Milliseconds: until the little door opens once the puzzle has sunk, and how long its crystal whirls before it gives what it has. */
export const ROOM_TIMES = { opens: 900, whirls: 1500 } as const;
/** From how far its crystal is in reach. */
export const NICHE_REACH = 2.3;
export const farFromNiche = (at: Spot) => { const { r, u } = fromRoom(at); return Math.hypot(r - AT.niche[0], Math.max(0, u - AT.niche[1] - 0.6)); };
/** Whether they have gone through the door to the next room. */
export function isThrough(at: Spot) { const { r, u } = fromRoom(at), dr = r - AT.side[0], du = u - AT.side[1]; return dr * Math.sin(SIDE_TURN) + du * Math.cos(SIDE_TURN) < -0.55 && Math.hypot(dr, du) < 2.5; }

/** How high people stand there: in the bed, on the steps around it, and on the floor. */
export function roomHigh(at: Spot): number {
  const { r, u } = fromRoom(at), dr = r - AT.bed[0], du = u - AT.bed[1], x = dr * Math.cos(0.3) - du * Math.sin(0.3), z = dr * Math.sin(0.3) + du * Math.cos(0.3), soft = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
  const far = Math.hypot(dr, du), step = 0.25 * soft(far, 2.95, 2.65) + 0.2 * soft(far, 2.3, 2.0);
  return Math.max(step, 0.95 * soft(Math.hypot(x / 1.35, z / 0.85), 1.25, 0.95));
}

/** Where the rock begins all around. */
const ROCK: readonly (readonly [number, number])[] = [[0.31,7.04],[0.92,7.01],[1.54,6.94],[2.15,6.82],[2.75,6.65],[3.34,6.42],[3.91,6.14],[4.48,5.84],[5.07,5.53],[5.65,5.18],[6.22,4.77],[6.74,4.29],[7.16,3.73],[7.5,3.11],[7.74,2.44],[7.9,1.75],[7.99,1.05],[8.03,0.35],[8.03,-0.35],[8.05,-1.06],[8.04,-1.78],[7.97,-2.51],[7.81,-3.23],[7.53,-3.92],[7.13,-4.55],[6.62,-5.08],[6.01,-5.51],[5.38,-5.87],[4.75,-6.18],[4.1,-6.43],[3.44,-6.61],[2.8,-6.75],[2.16,-6.86],[1.54,-6.94],[0.92,-7.0],[0.31,-7.03],[-0.31,-7.02],[-0.91,-6.94],[-1.51,-6.81],[-2.09,-6.64],[-2.68,-6.47],[-3.28,-6.29],[-3.89,-6.11],[-4.52,-5.89],[-5.14,-5.61],[-5.72,-5.24],[-6.23,-4.78],[-6.73,-4.29],[-7.26,-3.78],[-7.81,-3.24],[-8.36,-2.64],[-8.86,-1.96],[-9.25,-1.22],[-9.47,-0.41],[-9.49,0.41],[-9.37,1.23],[-9.13,2.02],[-8.8,2.78],[-8.4,3.48],[-7.92,4.12],[-7.4,4.72],[-6.85,5.25],[-6.26,5.74],[-5.64,6.15],[-4.99,6.51],[-4.33,6.8],[-3.65,7.01],[-2.95,7.13],[-2.26,7.17],[-1.58,7.14],[-0.93,7.09],[-0.31,7.05]];
/** What stands in the room, each as r, u and how wide. */
const STANDS: readonly (readonly [number, number, number])[] = [
  // The back of the device with its slab, its cells and the ribs around the bed.
  [-5.3, 0.1, 0.75], [-4.6, -0.05, 0.75], [-6.1, 0.1, 0.5], [-3.95, 0.15, 0.4], [-6.75, 3.1, 0.5], [-3.05, -0.3, 0.5], [-7.55, 0.8, 0.5], [-6.9, 2.1, 0.4], [-7.0, 1.3, 0.4], [-2.95, 1.05, 0.3],
  [-2.35, 3.75, 0.45],
  // The water, and the old wheel beside it.
  [4.7, 3.9, 0.9], [5.6, 3.9, 0.95], [6.6, 3.9, 0.9], [3.3, 4.9, 0.75],
  // The little door stands in front of the rock.
  [0.85, -6.0, 0.4], [1.8, -6.1, 0.55], [2.75, -6.0, 0.4],
  // Rocks.
  [-3.4, 7.4, 0.5], [3.3, 7.3, 0.5],
];
function solids(): Solid[] {
  const beside = (r: number, u: number) => Math.hypot(r - AT.side[0], u - AT.side[1]);
  return [
    ...ROCK.filter(([r, u]) => beside(r, u) > 1.9 || u > AT.side[1] + 1.2).map(([r, u]) => ({ ...inRoom(r * 0.985, u * 0.985), radius: 0.55 })),
    // Once more behind it, so that nobody is pushed out between two of them.
    ...ROCK.filter(([r, u]) => beside(r, u) > 2.6).map(([r, u]) => ({ ...inRoom(r * 1.09, u * 1.09), radius: 0.9 })),
    ...STANDS.map(([r, u, radius]) => ({ ...inRoom(r, u), radius })),
    // The sides of the door, and the short way behind it.
    ...[-1, 1].flatMap(s => [0.05, -0.35, -0.75, -1.15, -1.55, -1.95].flatMap(front => [{ ...atDoor(front, s * 1.45), radius: 0.42 }, { ...atDoor(front - 0.3, s * 2.3), radius: 0.9 }])), ...[-0.9, -0.45, 0, 0.45, 0.9].flatMap(across => [{ ...atDoor(-2.1, across), radius: 0.5 }, { ...atDoor(-2.9, across), radius: 0.8 }]),
  ];
}
/** The door to the next room, while it is shut. */
export const sideDoor = (): CaveWalls => ({ ...atDoor(0, 0), reach: 3, solids: [0, -0.5, -1].flatMap(front => [-0.9, -0.45, 0, 0.45, 0.9].map(across => ({ ...atDoor(front, across), radius: 0.45 }))) });

const AWAY = -500;
export function wakeRoom(): WorldMap {
  const land = meadow(), { x, z } = inRoom(...AT.puzzle);
  return { ...land, cave: true, wake: true, calm: true, spawn: inRoom(...AT.bed), solids: solids(), places: { hedge: { planted: 1, clearings: [{ x: AWAY, z: AWAY, reach: 1, stage: 0 }], trails: [], doors: [] }, ruin: [AWAY, AWAY], firstImps: [AWAY, AWAY],
    gardens: { [BOARD]: [x, z] } as unknown as typeof WIDE_PLACES.gardens, cairns: {} as typeof WIDE_PLACES.cairns, regions: [], without: ['first', 'pen', 'glen'] } };
}
