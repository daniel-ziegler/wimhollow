// How somebody fights with a short blade in each hand: low, quick, and one hand always follows the other. The hands cut in turn, one cut by itself and then three at once, both blades go around twice with the whole body, side by side with one just behind the other, and as they come around the last time both fists go back for the stab that ends it. The right click pushes a figure of them out with both arms. Pressed again, they come out of nowhere where it stands, in two turns the other way around, the first low and the second rising.
// Every part of the body and of both arms has a few places that it goes through (KEYS), and one curve through them, which goes on from wherever the swing before left it and as fast. So nothing stops between two cuts.
// Less than 0 is the side of the sword arm, here the first hand. The other hand has numbers of its own, beside those that every weapon has (`Body` in body.ts).
import { bodyOf, heldOf, PARTS, still, type Body } from './body';
import { through } from './whip';
import type { Blade, More } from '../../game';
import type { Stance } from '../features/combat';

/** A moment of a swing. */
export interface Moment { stance: Stance; blade: Blade; spin?: number; hop: number; more?: More | null }
const EXTRA = ['oYaw', 'oElev', 'oRoll', 'spin'] as const;
type Extra = (typeof EXTRA)[number];
type Both = Body & Record<Extra, number>;
type Part = keyof Both;
const ALL: readonly Part[] = [...PARTS, ...EXTRA];

/** Low on bent knees, the first blade ahead and the other one turned around in the fist, so that it lies along the forearm and points back. */
const GUARD: Both = { ...still(), twist: -0.35, lean: 0.16, drop: 3.4, bend: 0.3, headLean: -0.2, headYaw: 0.1, z: 0.6, lz: -2.6, rz: 2.8, lx: -1.2, rx: 1.2, lturn: -0.35, rturn: 0.25, yaw: -0.25, elev: 0.22, roll: 0, far: 1.05, armYaw: -0.75, armElev: -0.3, freeYaw: 0.7, freeElev: -0.2, freeFar: 1.05, free: 1, oYaw: 2.1, oElev: 0.05, oRoll: 0, spin: 0 };
type Key = readonly [ms: number, at: Partial<Both>];
const TURN = Math.PI * 2;
/** Both fists drawn back to the hips, with the points ahead. */
const DRAWN: Partial<Both> = { twist: -0.15, lean: -0.02, bend: 0.1, drop: 4.6, z: -2.4, headLean: 0, headYaw: 0, headSide: 0, armYaw: -1.9, armElev: -0.42, far: 0.95, yaw: -0.2, elev: 0.02, freeYaw: 1.9, freeElev: -0.42, freeFar: 0.95, oYaw: 0.2, oElev: 0.02, lz: -3.6, rz: 2, lx: -1.2, rx: 1.2 };
/** All the way out with both. */
const THRUST: Partial<Both> = { twist: 0.08, lean: 0.42, bend: 0.2, drop: 5.2, z: 4, headLean: -0.4, armYaw: -0.1, armElev: -0.04, far: 1.7, yaw: 0.05, elev: 0, freeYaw: 0.1, freeElev: -0.04, freeFar: 1.7, oYaw: -0.05, oElev: 0, lz: -5, rz: 6 };
/** The ways of the four cuts and into the turn, before `snapped` and COILED give them their time. */
const BEFORE: readonly (readonly Key[])[] = [
  // The first hand, level, from its own side to the other.
  [[30, { twist: -0.75, drop: 3, lean: 0.1, z: -0.4, armYaw: -1.5, armElev: 0.05, far: 1.1, yaw: -2.35, elev: 0.35, lz: -3.4, rz: 2.6 }], [95, { twist: 0.35, drop: 4.2, lean: 0.28, z: 2, armYaw: -0.05, armElev: -0.02, far: 1.5, yaw: 0.05, elev: 0.02, lz: 1.5, rz: -1.5 }],
    [145, { twist: 0.8, drop: 4, lean: 0.24, z: 2, armYaw: 0.75, armElev: -0.12, far: 1.25, yaw: 1.75, elev: -0.1, freeYaw: 1.35, freeElev: 0, freeFar: 1.15, oYaw: 2.3, oElev: 0.3, lz: 3.4, rz: -3 }], [205, { twist: 0.85, drop: 3.4, armYaw: 0.8, armElev: -0.3, far: 1.05, yaw: 2, freeYaw: 1.5, freeElev: 0.05, freeFar: 1.12, oYaw: 2.45, oElev: 0.35, headYaw: 0 }]],
  // The other hand, back the same way.
  [[30, { twist: 0.8, drop: 3.2, freeYaw: 1.5, freeElev: 0.05, freeFar: 1.12, oYaw: 2.4, oElev: 0.35 }], [95, { twist: -0.35, drop: 4.4, lean: 0.28, z: 2.2, freeYaw: 0.05, freeElev: -0.02, freeFar: 1.5, oYaw: -0.05, oElev: 0.02, armYaw: 0.35, armElev: -0.5, far: 0.95, yaw: 1.1, elev: -0.1, lz: -1.5, rz: 1.5 }],
    [145, { twist: -0.8, drop: 4.4, lean: 0.24, z: 2.2, freeYaw: -0.75, freeElev: -0.12, freeFar: 1.25, oYaw: -1.75, oElev: -0.1, armYaw: -0.8, armElev: -0.5, far: 1.05, yaw: -1.4, elev: -0.18, lz: -3, rz: 3.4 }], [205, { twist: -0.85, drop: 4.8, freeYaw: -0.8, freeElev: -0.3, freeFar: 1.05, oYaw: -2, armYaw: -1.4, armElev: -0.5, far: 1.1, yaw: -2.2, elev: -0.18, headYaw: 0 }]],
  // Again the first, but from low beside the hip up over the other shoulder.
  [[30, { twist: -0.9, drop: 5.2, lean: 0.24, armYaw: -1.45, armElev: -0.5, far: 1.12, yaw: -2.3, elev: -0.18 }], [95, { twist: 0.3, drop: 3, lean: 0.16, z: 2.4, armYaw: -0.05, armElev: 0.02, far: 1.55, yaw: 0.1, elev: 0.2, freeYaw: -0.1, freeElev: -0.5, freeFar: 0.95, oYaw: -1, oElev: -0.12, lz: 1.5, rz: -1.5 }],
    [145, { twist: 0.75, drop: 1.4, lean: 0.06, z: 1.8, armYaw: 0.65, armElev: 0.6, far: 1.3, yaw: 1.35, elev: 0.95, freeYaw: 0.9, freeElev: -0.5, freeFar: 1.05, oYaw: 1.5, oElev: -0.18, lz: 3.4, rz: -3 }], [205, { twist: 0.85, drop: 3, armYaw: 0.75, armElev: 0.35, far: 1.1, yaw: 1.7, elev: 0.75, freeYaw: 1.4, freeElev: -0.5, freeFar: 1.1, oYaw: 2.2, oElev: -0.18 }]],
  // And the other hand up as well, while the first opens wide for the turn.
  [[30, { twist: 0.9, drop: 5, lean: 0.24, freeYaw: 1.45, freeElev: -0.5, freeFar: 1.12, oYaw: 2.3, oElev: -0.18 }], [95, { twist: -0.3, drop: 3, lean: 0.16, z: 2.2, freeYaw: 0.05, freeElev: 0.02, freeFar: 1.55, oYaw: -0.1, oElev: 0.2, armYaw: 0, armElev: -0.1, far: 1, yaw: 0.6, elev: 0.3, lz: -1.5, rz: 1.5 }],
    [150, { twist: -0.75, drop: 1.8, lean: 0.06, z: 1.4, freeYaw: -0.65, freeElev: 0.6, freeFar: 1.3, oYaw: -1.35, oElev: 0.95, armYaw: -1, armElev: -0.1, far: 1.15, yaw: -1.3, elev: 0.1, lz: -3, rz: 3.4 }], [225, { twist: -0.95, drop: 4.4, freeYaw: -0.55, freeElev: 0.1, freeFar: 1.1, oYaw: -1.2, oElev: 0.3, armYaw: -1.35, armElev: 0, far: 1.35, yaw: -1.9, elev: 0.02 }]],
  // Around with everything: the first blade comes past the front, and then the other.
  [[40, { spin: 0.12, twist: -0.85, drop: 4.8, armYaw: -1.45, armElev: 0, far: 1.45, yaw: -1.95, elev: 0 }], [125, { spin: 1.45, twist: -0.1, drop: 4.2, lean: 0.14, bend: 0.2, z: 0.5, armYaw: -1.35, armElev: 0, far: 1.65, yaw: -1.5, elev: -0.02, freeYaw: 0.9, freeElev: 0, freeFar: 1.3, oYaw: 0.7, oElev: 0, lz: 2, rz: -2, headYaw: 0.6 }],
    [195, { spin: 2.95, twist: 0.1, drop: 3.6, hop: 0.6, freeYaw: 1.35, freeFar: 1.6, oYaw: 1.3, oElev: 0, armYaw: -1.4, yaw: -1.6 }]],
  [[100, { spin: 4.85, twist: 0.1, drop: 4, lean: 0.14, hop: 0.6, freeYaw: 1.35, freeElev: 0, freeFar: 1.65, oYaw: 1.45, oElev: -0.02, armYaw: -1.45, armElev: -0.05, far: 1.5, yaw: -1.6, elev: 0, lz: -2, rz: 2, headYaw: 0.4 }], [170, { spin: 6.1, twist: 0.05, hop: 0, armYaw: -1.6, armElev: -0.2, far: 1.2, yaw: -1.1, freeYaw: 1.6, freeElev: -0.2, freeFar: 1.25, oYaw: 1.1, headYaw: 0 }], [215, { spin: TURN, ...DRAWN, armYaw: -1.75, freeYaw: 1.75, yaw: -0.6, oYaw: 0.6 }]],
];
/** The same cuts, but the blade waits drawn back, is through within three pictures, and rests. The knees and the hips work and the back stays quiet, so the head does too. */
const snapped = (keys: readonly Key[], wind: Partial<Both>): readonly Key[] => {
  const [[, back], [, through], [, past], [, rest]] = keys as [Key, Key, Key, Key], calm = (at: Partial<Both>, z = 0): Partial<Both> => ({ ...at, ...(at.drop !== undefined && { drop: 3.6 + (at.drop - 3.6) * 0.5 }), ...(at.lean !== undefined && { lean: 0.2 + (at.lean - 0.2) * 0.5 }), ...(z && { z }) });
  return [[56, calm({ ...back, ...wind }, -0.8)], [90, calm({ ...through, ...((through.armYaw ?? 9) < 0.2 && (through.far ?? 0) > 1.3 ? { far: 1.68 } : { freeFar: 1.68 }) }, 2.6)], [110, calm(past, 3.2)], [160, calm(rest, 2.8)]];
};
/** The right click's turns go the other way around, so both blades are out on the other hand's side, the first just behind the second. Down low, just over the ground. */
const LOW: Partial<Both> = { twist: 0.3, lean: 0.24, bend: 0.15, drop: 6, z: 0.4, hop: 0, armYaw: 0.8, armElev: -0.32, far: 1.66, yaw: 1.22, elev: -0.03, freeYaw: 1.35, freeElev: -0.42, freeFar: 1.68, oYaw: 1.55, oElev: -0.06, headYaw: -0.3, lz: -3.4, rz: 3.4, lx: -1.6, rx: 1.6 };
/** And up out of it, on the toes, with both blades rising. */
const RISING: Partial<Both> = { ...LOW, lean: 0.06, bend: -0.1, drop: 1.6, hop: 3, armElev: 0.1, elev: 0.14, freeElev: 0.02, oElev: 0.08, lz: -1, rz: 1 };
const CUTS: readonly (readonly Key[])[] = [snapped(BEFORE[0]!, { twist: -0.95, armYaw: -1.75, yaw: -2.6 }), snapped(BEFORE[1]!, { twist: 0.95, freeYaw: 1.7, oYaw: 2.6 }), snapped(BEFORE[2]!, { twist: -1, armYaw: -1.65, yaw: -2.6 }), snapped(BEFORE[3]!, { twist: 1, freeYaw: 1.65, oYaw: 2.55 })];
/** Between two quick cuts there is no rest, and after them the blades hang in the air for a breath. */
const hung = (keys: readonly Key[], ms: number, more: Partial<Both>): readonly Key[] => [...keys, [ms, { ...keys.at(-1)![1], ...more }]];
/** Coiled up before the turns: low, with both blades wound back to the side of the sword arm. */
const COILED: Partial<Both> = { spin: -0.7, twist: -1.1, lean: 0.24, bend: 0.15, drop: 6.4, z: -1.4, hop: 0, armYaw: -1.85, armElev: -0.12, far: 1.3, yaw: -2.2, elev: -0.02, freeYaw: -0.7, freeElev: 0.02, freeFar: 1.2, oYaw: -1.75, oElev: 0.06, headYaw: 0.5, lz: 2.6, rz: -3 };
/** Both blades out on the same side as they turn over the other shoulder, the first right behind the second, as if they were one. */
const PAIR: Partial<Both> = { twist: -0.3, lean: 0.16, bend: 0.12, drop: 4.8, z: 0.8, armYaw: -1.35, armElev: -0.12, far: 1.72, yaw: -1.55, elev: -0.03, freeYaw: -0.8, freeElev: 0.05, freeFar: 1.7, oYaw: -1.22, oElev: 0.03, headYaw: 0.3, lx: -1.4, rx: 1.4 };
/** What each move goes through, at which milliseconds. The times fit `time` and `contact` in rules/features/dagger-rounds.ts. */
const KEYS: readonly (readonly Key[])[] = [
  // One, and a breath with the blades hanging in the air. Then three without a rest.
  hung(CUTS[0]!, 270, { drop: 3.2, z: 1.2 }), CUTS[1]!, CUTS[2]!, hung(CUTS[3]!, 215, { drop: 4.8, z: 0.4 }),
  // A coil, and both blades whip through the front together with a step into it. They bite there, and the turn goes on around.
  [[90, COILED], [146, { ...COILED, spin: -0.95, drop: 6.8 }], [182, { ...PAIR, spin: 0.1, lz: 1, rz: -1 }], [210, { ...PAIR, spin: 1.25, lean: 0.36, drop: 6, z: 3, headYaw: 0, lz: -3.4, rz: 4 }], [300, { ...PAIR, spin: 4, hop: 1.4, drop: 4.2, z: 1.6, lz: 2, rz: -2 }]],
  // All the way around once more, deeper and further forward. Then the elbows fold in as the turn goes on.
  [[50, { ...PAIR, spin: 5.3, hop: 1.2, drop: 4.6, z: 1.4 }], [110, { ...PAIR, spin: 7.5, hop: 0, lean: 0.42, drop: 6.8, z: 3.8, headYaw: 0, lz: -3.8, rz: 4.4 }], [155, { ...PAIR, spin: 8.8, twist: 0, lean: 0.3, drop: 6.2, z: 2.4, freeYaw: -0.3, oYaw: -0.6, far: 1.5, freeFar: 1.45 }], [215, { ...DRAWN, spin: 10.2, drop: 5.6, z: 0, lean: 0.14, armYaw: -1.5, yaw: -0.9, far: 1.1, freeYaw: 0.7, oYaw: 0.1, freeFar: 1.1 }]],
  // They come around over the shoulder with both fists going back, and as they face ahead again it all goes out into the first stab, with the other right behind it.
  [[90, { ...DRAWN, spin: -1.3, z: -1.8, drop: 5.8, lean: 0.06, freeYaw: 1.6 }], [185, { ...DRAWN, spin: -0.45, z: -3.4, drop: 6.4, armYaw: -2.05, freeYaw: 2.05 }], [264, { ...DRAWN, spin: 0.08, z: -4, drop: 6.6, armYaw: -2.12, freeYaw: 2.12 }], [312, { ...THRUST, spin: 0, twist: 0.3, z: 3.6, freeYaw: 0.9, freeElev: -0.2, freeFar: 1.35, oYaw: 0.08 }], [330, { ...THRUST, spin: 0, twist: 0.18, z: 4.4, freeYaw: 0.5, freeElev: -0.12, freeFar: 1.55, oYaw: 0.04 }]],
  [[20, { ...THRUST, z: 5, lean: 0.42, armYaw: -0.14, far: 1.7, yaw: 0.08, freeYaw: 0.06, freeFar: 1.8, oYaw: -0.05 }], [190, { ...THRUST, z: 5.2, lean: 0.42, armYaw: -0.14, far: 1.62, yaw: 0.12, freeYaw: 0.08, freeFar: 1.72, oYaw: -0.08 }], [340, { twist: -0.05, z: 2.4, drop: 4.4, lean: 0.28, armYaw: -0.7, far: 1.3, yaw: -0.9, elev: 0.1, freeYaw: 0.7, freeFar: 1.3, oYaw: 0.9, oElev: 0.1, lz: -3.6, rz: 4 }]],
  // The figure goes out of them: both blades crossed before the chest, and both arms flung open after it.
  [[34, { twist: 0, lean: 0.05, bend: 0.25, drop: 4.8, z: -1.6, armYaw: 0.5, armElev: -0.05, far: 0.95, yaw: 0.9, elev: 0.5, freeYaw: -0.5, freeElev: -0.05, freeFar: 0.95, oYaw: -0.9, oElev: 0.5 }], [80, { twist: 0, lean: 0.34, bend: 0.1, drop: 5, z: 3.4, headLean: -0.3, armYaw: -0.75, armElev: 0, far: 1.65, yaw: -0.9, elev: 0.05, freeYaw: 0.75, freeElev: 0, freeFar: 1.65, oYaw: 0.9, oElev: 0.05, lz: -4, rz: 4.6 }], [170, { lean: 0.28, z: 3, armYaw: -1, far: 1.5, yaw: -1.3, freeYaw: 1, freeFar: 1.5, oYaw: 1.3 }]],
  // Out of the dark, twice around the other way, in one go.
  [[115, { ...LOW, twist: 1, spin: 0.75, z: -1, drop: 6.6, far: 1.4, freeFar: 1.4 }], [165, { ...LOW, spin: -0.1 }], [215, { ...LOW, spin: -1.25, lean: 0.36, z: 2.6, headYaw: 0, lz: 4, rz: -3.4 }], [290, { ...LOW, drop: 4, hop: 1, spin: -4.6 }]],
  [[35, { ...RISING, hop: 2.2, spin: -6.1 }], [75, { ...RISING, spin: -7.5, headYaw: 0 }], [135, { ...RISING, hop: 1.6, spin: -10.4 }], [205, { ...LOW, drop: 5, spin: -TURN * 2, twist: -0.2, armYaw: -0.3, freeYaw: 1.1, armElev: -0.25, freeElev: -0.25, elev: 0.1, oElev: 0.1, far: 1.3, freeFar: 1.3, headYaw: 0 }], [330, { drop: 4, armYaw: -1, armElev: -0.25, far: 1.2, yaw: -0.9, elev: 0.15, freeYaw: 1, freeElev: -0.2, freeFar: 1.2, oYaw: 1.6, oElev: 0.08, lz: -3, rz: 3 }]],
];
/** How much sooner than the blades the rest goes, in milliseconds: first hips and feet, then the arms. */
const SOONER: Partial<Record<Part, number>> = { twist: 20, lean: 16, bend: 14, drop: 16, side: 16, x: 16, z: 18, lx: 20, lz: 20, rx: 20, rz: 20, lturn: 20, rturn: 20, armYaw: 9, armElev: 9, freeYaw: 9, freeElev: 9 };
const ROUND: ReadonlySet<Part> = new Set<Part>(['yaw', 'armYaw', 'freeYaw', 'oYaw', 'spin']);
/** How long it takes from the last place of a move back to waiting. */
const BACK = 240;

const flat = ({ stance, blade, more = null, spin = 0, hop }: Moment): Both => {
  const { other } = blade;
  return { ...bodyOf({ stance, blade, more }), hop, spin, free: 1, ...(other ? { freeYaw: other.hands.yaw, freeElev: other.hands.elev, freeFar: other.far, oYaw: other.yaw, oElev: other.elev, oRoll: other.roll } : { freeYaw: GUARD.freeYaw, freeElev: GUARD.freeElev, freeFar: GUARD.freeFar, oYaw: GUARD.oYaw, oElev: GUARD.oElev, oRoll: GUARD.oRoll }) };
};
const made = (b: Both): Moment => {
  const { stance, blade, more, hop } = heldOf(b);
  return { stance, blade: { ...blade, other: { yaw: b.oYaw, elev: b.oElev, roll: b.oRoll, far: b.freeFar, hands: { yaw: b.freeYaw, elev: b.freeElev } } }, more, hop, spin: b.spin };
};
type Hand = 'first' | 'other' | 'both' | null;
interface Round {
  keys: readonly (readonly Key[])[];
  /** Which hand's blade leaves the trail of each move. Stabs leave none. */
  trails: readonly Hand[];
  /** From when until when they cut, in milliseconds. */
  cuts: readonly (readonly [from: number, to: number])[];
  /** How long each goes on, how long the end of it is held, and how much weight it has. */
  rests: readonly number[]; holds: readonly number[]; oomph: readonly number[];
  /** Those that go deep into whoever they hit: the two turns of the combo. */
  digs: readonly number[];
  /** So much of the body's turning and bowing the head takes back, beside what every head does (moves/head.ts). */
  calm: number;
  /** The most that a turn takes over from the one before, in radians for each millisecond. */
  carries: number;
}
/** How it goes. Moves are counted as in dagger-rounds.ts: the combo, the figure, and the two turns. */
export const DANCE: Round = { keys: KEYS, trails: ['first', 'other', 'first', 'other', 'both', 'both', null, null, null, 'both', 'both'], cuts: [[58, 114], [58, 114], [58, 114], [58, 114], [150, 300], [0, 155], [270, 314], [0, 20], [40, 80], [150, 290], [0, 145]], rests: [340, 150, 150, 260, 320, 235, 345, 390, 260, 300, 340], holds: [0, 0, 0, 0, 0, 0, 0, 70, 20, 0, 50], oomph: [1.1, 1.05, 1.05, 1.15, 1.8, 2.2, 1.3, 2, 1.1, 1.35, 1.6], digs: [4, 5], calm: 0.6, carries: 0.06 };
/** How they wait between two swings. */
export const DAGGERS_READY = made(GUARD);
/** Only for the figure of the right click, while it strikes nobody: upright, its weight on one foot and both blades hanging beside it. */
const EASED: Both = { ...still(), twist: -0.12, lean: 0.03, drop: 0.8, headLean: 0.04, headYaw: 0.06, lz: 0.7, rz: -0.7, lx: -0.5, rx: 0.5, lturn: -0.2, rturn: 0.25, yaw: -0.4, elev: -0.43, far: 1, armYaw: -1.3, armElev: -1.2, freeYaw: 1.3, freeElev: -1.2, freeFar: 1, free: 1, oYaw: 0.4, oElev: -0.43, oRoll: 0, spin: 0 };
/** One breath takes so long, in milliseconds. */
const BREATH = 3200;
/** How it waits there, at this moment: its chest rises and sinks, and its arms and its head come along a little later. */
export function daggersEased(now: number): Moment {
  const at = (late: number) => Math.sin((now - late) / BREATH * Math.PI * 2), chest = at(0), arms = at(260), head = at(380), sways = Math.sin(now / BREATH * Math.PI * 0.62);
  return made({ ...EASED, drop: EASED.drop - 0.8 * chest, lean: EASED.lean - 0.03 * chest, give: -0.02 * chest, side: 0.014 * sways, x: 0.25 * sways, twist: EASED.twist + 0.02 * sways, headLean: EASED.headLean + 0.035 * head, headYaw: EASED.headYaw + 0.05 * sways, armElev: EASED.armElev + 0.075 * arms, freeElev: EASED.freeElev + 0.075 * arms, elev: EASED.elev + 0.03 * arms, oElev: EASED.oElev + 0.03 * arms });
}
/** One move, from how they stood and as fast as each part went. */
export function daggerMoves(move: number, was: Moment, before: { moves: (ms: number) => Moment; ms: number } | null): (ms: number) => Moment {
  const { keys: all, calm, carries } = DANCE, keys = all[move]!, from = flat(was), parts = {} as Record<Part, (ms: number) => number>, end = keys.at(-1)![0];
  const a = before && flat(before.moves(Math.max(0, before.ms - 6))), b = before && flat(before.moves(Math.max(6, before.ms)));
  for (const p of ALL) {
    const own = keys.flatMap(([ms, at]) => (at[p] === undefined ? [] : [[Math.max(12, ms - (SOONER[p] ?? 0)), at[p]] as const])), first = own[0]?.[1] ?? GUARD[p];
    // The short way there, and never a turn more than that.
    const start = ROUND.has(p) ? from[p] + Math.round((first - from[p]) / TURN) * TURN : from[p], rests = p === 'spin' ? (move === 4 || move === 5 ? TURN * 2 : move === 9 ? -TURN : own.at(-1)?.[1] ?? 0) : GUARD[p]; // whoever stops after half of the turn still goes all the way around
    // What has no place in this move goes on toward where it waits, slowly.
    const cap = ROUND.has(p) ? carries : p === 'drop' || p === 'lz' || p === 'rz' || p === 'z' ? 0.06 : 0.02, sped = a && b ? Math.max(-cap, Math.min(cap, (b[p] - a[p]) / 6)) : 0;
    parts[p] = through([[0, start], ...own, [Math.max(end, own.at(-1)?.[0] ?? 0) + BACK, rests]], sped);
  }
  return ms => { const out = {} as Both, at = Math.max(0, ms); for (const p of ALL) out[p] = parts[p](at); out.hop = Math.max(0, out.hop); out.headYaw -= calm * out.twist; out.headLean -= calm * (out.lean - GUARD.lean + out.bend - GUARD.bend); return made(out); };
}
