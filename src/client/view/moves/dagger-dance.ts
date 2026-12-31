// How somebody fights with a short blade in each hand: low, quick, and one hand always follows the other. The hands cut in turn, level and then rising, both blades go around with the whole body, and a stab with one hand and then the other ends it. The right click comes out of nowhere in two turns the other way around, the first low and the second rising.
// Every part of the body and of both arms has a few places that it goes through (KEYS), and one curve through them, which goes on from wherever the swing before left it and as fast. So nothing stops between two cuts.
// Less than 0 is the side of the sword arm, here the first hand. The other hand has numbers of its own, beside those that every weapon has (`Body` in body.ts).
import { bodyOf, heldOf, PARTS, still, type Body } from './body';
import { through } from './whip';
import { DAGGERS } from '../../../rules/features/dagger-rounds';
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
/** The ways of the four cuts and of the turn, which every round takes in its own time. */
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
/** Turned the other way around, down low with the blades just over the ground. */
const LOW: Partial<Both> = { twist: 0, lean: 0.2, bend: 0.15, drop: 6, z: 0, hop: 0, armYaw: -1.45, armElev: -0.42, far: 1.6, yaw: -1.2, elev: -0.06, freeYaw: 1.45, freeElev: -0.42, freeFar: 1.6, oYaw: 1.7, oElev: -0.06, lz: -3.4, rz: 3.4, lx: -1.6, rx: 1.6 };
/** And up out of it, on the toes, with one blade high and the other low. */
const RISING: Partial<Both> = { twist: 0, lean: 0.02, bend: -0.1, drop: 1.2, hop: 3.2, armYaw: -1.45, armElev: 0.3, far: 1.65, yaw: -1.2, elev: 0.32, freeYaw: 1.45, freeElev: -0.15, freeFar: 1.65, oYaw: 1.7, oElev: 0.02, lz: -1, rz: 1 };
/** What each move goes through, at which milliseconds. The times fit `time` and `contact` in rules/features/dagger-rounds.ts. */
const NOW: readonly (readonly Key[])[] = [
  snapped(BEFORE[0]!, { twist: -0.95, armYaw: -1.75, yaw: -2.6 }), snapped(BEFORE[1]!, { twist: 0.95, freeYaw: 1.7, oYaw: 2.6 }), snapped(BEFORE[2]!, { twist: -1, armYaw: -1.65, yaw: -2.6 }), snapped(BEFORE[3]!, { twist: 1, freeYaw: 1.65, oYaw: 2.55 }),
  // Around with everything, out of a short wind-up.
  [[62, { ...BEFORE[4]![0]![1], spin: -0.12 }], [150, { ...BEFORE[4]![1]![1], spin: 1.6 }], [225, { ...BEFORE[4]![2]![1], spin: 3.15 }]],
  [[105, BEFORE[5]![0]![1]], [170, BEFORE[5]![1]![1]], [225, BEFORE[5]![2]![1]]],
  // Out of the hips with the first, which stays in,
  [[92, { spin: 0, ...DRAWN, twist: -0.6, armYaw: -2, z: -2 }], [130, { ...THRUST, twist: 0.6, z: 2.6, freeYaw: 1.9, freeElev: -0.42, freeFar: 0.95, oYaw: 0.2, oElev: 0.02, lz: -3.6, rz: 4 }], [215, { twist: 0.66, z: 2.4, armYaw: -0.12, far: 1.62, freeYaw: 2 }]],
  // and right beside it the other one, deeper. They stay there for a moment.
  [[52, { twist: 0.75, z: 1.8, armYaw: -0.12, far: 1.55, yaw: 0.05, elev: 0, freeYaw: 2.1, freeElev: -0.42, freeFar: 0.9, oYaw: 0.15, oElev: 0.02 }], [94, { ...THRUST, twist: -0.35, z: 5, lean: 0.4, armYaw: -0.2, far: 1.5, yaw: 0.12, freeYaw: 0.05, freeFar: 1.8, oYaw: -0.04 }], [235, { twist: -0.35, z: 5.2, lean: 0.4, drop: 5.2, armYaw: -0.2, far: 1.45, yaw: 0.14, elev: 0, freeYaw: 0.06, freeFar: 1.72, oYaw: -0.08, oElev: 0 }], [385, { twist: -0.05, z: 2.4, drop: 4.4, lean: 0.28, armYaw: -0.7, far: 1.3, yaw: -0.9, elev: 0.1, freeYaw: 0.7, freeFar: 1.3, oYaw: 0.9, oElev: 0.1, lz: -3.6, rz: 4 }]],
  // Out of the dark, already turning, the other way around than in the combo.
  [[125, { ...LOW, spin: 0.35 }], [215, { ...LOW, spin: -Math.PI }], [290, { ...LOW, drop: 5, spin: -5.9 }]],
  [[75, { ...RISING, spin: -Math.PI }], [150, { ...RISING, hop: 1.6, spin: -TURN }], [215, { ...LOW, drop: 5, spin: -TURN, armElev: -0.25, freeElev: -0.25, elev: 0.1, oElev: 0.1 }], [330, { drop: 4, armYaw: -1, armElev: -0.25, far: 1.2, yaw: -0.9, elev: 0.15, freeYaw: 1, freeElev: -0.2, freeFar: 1.2, oYaw: 1.6, oElev: 0.08, lz: -3, rz: 3 }]],
];
/** The third round. Between two quick cuts there is no rest, and after them the blades hang in the air for a breath. */
const hung = (keys: readonly Key[], ms: number, more: Partial<Both>): readonly Key[] => [...keys, [ms, { ...keys.at(-1)![1], ...more }]];
/** Coiled up before the turns: low, with both blades wound to the side that they come from. */
const COILED: Partial<Both> = { ...BEFORE[4]![0]![1], spin: -0.5, twist: -1.05, drop: 6.4, lean: 0.26, hop: 0, armYaw: -1.5, far: 1.2, freeYaw: 0.5, freeElev: -0.1, freeFar: 1.1, oYaw: 0.2 };
/** Flat out with both arms while they turn, one blade behind the other. */
const WHIRLS: Partial<Both> = { twist: 0, lean: 0.12, bend: 0.12, drop: 4.4, z: 0.4, armYaw: -1.4, armElev: 0.02, far: 1.72, yaw: -1.5, elev: 0, freeYaw: 1.4, freeElev: -0.06, freeFar: 1.72, oYaw: 1.4, oElev: -0.03, headYaw: 0.4, lx: -1.4, rx: 1.4 };
const LATEST: readonly (readonly Key[])[] = [
  NOW[0]!, hung(NOW[1]!, 280, { drop: 3.2, z: 1.2 }), NOW[2]!, hung(NOW[3]!, 270, { drop: 4.8, z: 0.4 }),
  // A coil, and out of it twice around without slowing down.
  [[95, COILED], [150, { ...WHIRLS, spin: 1.1, lz: 2, rz: -2 }], [210, { ...WHIRLS, spin: 3.6, hop: 1.4, lz: -2, rz: 2 }], [300, { ...WHIRLS, spin: 7.2, hop: 2, lz: 2, rz: -2 }]],
  // It ends at once, low, with both fists already on the way back.
  [[45, { ...WHIRLS, spin: 9.1, hop: 1.4 }], [110, { ...WHIRLS, spin: 11.6, hop: 0.4, lz: -2, rz: 2 }], [148, { ...WHIRLS, spin: TURN * 2, hop: 0, drop: 5.6, headYaw: 0 }], [200, { spin: TURN * 2, ...DRAWN, armYaw: -1.75, freeYaw: 1.75, yaw: -0.6, oYaw: 0.6 }]],
  // Both fists sink back a little further, and then the first goes, with the other right behind it.
  [[120, { spin: 0, ...DRAWN, z: -3.2, drop: 5.4 }], [180, { ...DRAWN, z: -3, drop: 5.6, armYaw: -2, freeYaw: 2 }], [226, { ...THRUST, twist: 0.4, z: 3.4, freeYaw: 1.2, freeElev: -0.25, freeFar: 1.2, oYaw: 0.1 }], [245, { ...THRUST, twist: 0.2, z: 4, freeYaw: 0.7, freeElev: -0.15, freeFar: 1.45, oYaw: 0.05 }]],
  [[28, { ...THRUST, z: 5, lean: 0.42, armYaw: -0.14, far: 1.7, yaw: 0.08, freeYaw: 0.06, freeFar: 1.8, oYaw: -0.05 }], [190, { ...THRUST, z: 5.2, lean: 0.42, armYaw: -0.14, far: 1.62, yaw: 0.12, freeYaw: 0.08, freeFar: 1.72, oYaw: -0.08 }], [340, { twist: -0.05, z: 2.4, drop: 4.4, lean: 0.28, armYaw: -0.7, far: 1.3, yaw: -0.9, elev: 0.1, freeYaw: 0.7, freeFar: 1.3, oYaw: 0.9, oElev: 0.1, lz: -3.6, rz: 4 }]],
  // Out of the dark, twice around the other way, in one go.
  [[115, { ...LOW, spin: 0.4 }], [165, { ...LOW, spin: -1.4 }], [215, { ...LOW, spin: -3.6 }], [290, { ...LOW, drop: 4, hop: 1, spin: -6.6 }]],
  [[35, { ...RISING, spin: -8.2 }], [75, { ...RISING, spin: -10 }], [140, { ...RISING, hop: 1.4, spin: -TURN * 2 }], [205, { ...LOW, drop: 5, spin: -TURN * 2, armElev: -0.25, freeElev: -0.25, elev: 0.1, oElev: 0.1 }], [330, { drop: 4, armYaw: -1, armElev: -0.25, far: 1.2, yaw: -0.9, elev: 0.15, freeYaw: 1, freeElev: -0.2, freeFar: 1.2, oYaw: 1.6, oElev: 0.08, lz: -3, rz: 3 }]],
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
  /** So much of the body's turning and bowing the head takes back, beside what every head does (moves/head.ts). */
  calm: number;
  /** The most that a turn takes over from the one before, in radians for each millisecond. */
  carries: number;
}
const ROUNDS: Record<2 | 3, Round> = {
  2: { keys: NOW, trails: ['first', 'other', 'first', 'other', 'both', 'both', null, null, 'both', 'both'], cuts: [[58, 114], [58, 114], [58, 114], [58, 114], [62, 225], [0, 180], [94, 130], [54, 95], [140, 290], [0, 160]], rests: [245, 245, 245, 260, 260, 240, 225, 400, 300, 340], holds: [0, 0, 0, 0, 0, 0, 0, 60, 0, 50], oomph: [1.05, 1.05, 1.1, 1.1, 1.25, 1.25, 1.2, 1.8, 1.3, 1.5], calm: 0.6, carries: 0.045 },
  3: { keys: LATEST, trails: ['first', 'other', 'first', 'other', 'both', 'both', null, null, 'both', 'both'], cuts: [[58, 114], [58, 114], [58, 114], [58, 114], [100, 300], [0, 150], [184, 226], [0, 28], [120, 290], [0, 145]], rests: [160, 340, 180, 300, 320, 220, 250, 390, 300, 340], holds: [0, 0, 0, 0, 0, 0, 0, 70, 0, 50], oomph: [1.05, 1.15, 1.05, 1.2, 1.35, 1.5, 1.3, 2, 1.35, 1.6], calm: 0.6, carries: 0.06 },
};
export const danceNow = (): Round => ROUNDS[DAGGERS.round];
/** How they wait between two swings. */
export const DAGGERS_READY = made(GUARD);
/** One move, from how they stood and as fast as each part went. */
export function daggerMoves(move: number, was: Moment, before: { moves: (ms: number) => Moment; ms: number } | null): (ms: number) => Moment {
  const { keys: all, calm, carries } = danceNow(), keys = all[move]!, from = flat(was), parts = {} as Record<Part, (ms: number) => number>, end = keys.at(-1)![0];
  const a = before && flat(before.moves(Math.max(0, before.ms - 6))), b = before && flat(before.moves(Math.max(6, before.ms)));
  for (const p of ALL) {
    const own = keys.flatMap(([ms, at]) => (at[p] === undefined ? [] : [[Math.max(12, ms - (SOONER[p] ?? 0)), at[p]] as const])), first = own[0]?.[1] ?? GUARD[p];
    // The short way there, and never a turn more than that.
    const start = ROUND.has(p) ? from[p] + Math.round((first - from[p]) / TURN) * TURN : from[p], rests = p === 'spin' ? (move === 4 ? TURN * (DAGGERS.round === 2 ? 1 : 2) : move === 8 ? -TURN : own.at(-1)?.[1] ?? 0) : GUARD[p]; // whoever stops after half of the turn still goes all the way around
    // What has no place in this move goes on toward where it waits, slowly.
    const cap = ROUND.has(p) ? carries : p === 'drop' || p === 'lz' || p === 'rz' || p === 'z' ? 0.06 : 0.02, sped = a && b ? Math.max(-cap, Math.min(cap, (b[p] - a[p]) / 6)) : 0;
    parts[p] = through([[0, start], ...own, [Math.max(end, own.at(-1)?.[0] ?? 0) + BACK, rests]], sped);
  }
  return ms => { const out = {} as Both, at = Math.max(0, ms); for (const p of ALL) out[p] = parts[p](at); out.hop = Math.max(0, out.hop); out.headYaw -= calm * out.twist; out.headLean -= calm * (out.lean - GUARD.lean + out.bend - GUARD.bend); return made(out); };
}
