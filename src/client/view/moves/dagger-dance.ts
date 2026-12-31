// How somebody fights with a short blade in each hand: low, quick, and one hand always follows the other. The hands cut in turn, level and then rising, both blades go around with the whole body, and a stab with both ends it. The right click comes out of nowhere with both blades from above.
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
/** What each move goes through, at which milliseconds. The times fit `time` and `contact` in WEAPONS (rules/features/combat.ts). */
const KEYS: readonly (readonly Key[])[] = [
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
  // Back to the hips, a breath, and out with both. They stay there for a moment.
  [[100, { spin: 0, ...DRAWN }], [138, { ...DRAWN, z: -2.6, drop: 5 }], [190, THRUST], [330, { ...THRUST, z: 4.3, far: 1.62, freeFar: 1.62, yaw: 0.12, oYaw: -0.12 }], [470, { twist: -0.05, z: 2.4, drop: 4.6, lean: 0.3, armYaw: -0.7, far: 1.3, yaw: -0.9, elev: 0.1, freeYaw: 0.7, freeFar: 1.3, oYaw: 0.9, oElev: 0.1, lz: -3.6, rz: 4 }]],
  // Out of the dark behind somebody, already in the air with both blades high, and down with them.
  [[110, { spin: 0, twist: 0, drop: 0, lean: -0.12, bend: -0.25, hop: 5, headLean: 0.1, armYaw: -0.5, armElev: 1.15, far: 1.35, yaw: -0.35, elev: 1.9, freeYaw: 0.5, freeElev: 1.15, freeFar: 1.35, oYaw: 0.35, oElev: 1.9, lz: -3, rz: -1 }], [160, { hop: 5.4, armElev: 1.1, freeElev: 1.1, elev: 1.75, oElev: 1.75 }],
    [215, { twist: 0, drop: 5.4, lean: 0.4, bend: 0.45, hop: 0, z: 3, headLean: -0.3, armYaw: -0.12, armElev: -0.22, far: 1.55, yaw: 0.14, elev: -0.24, freeYaw: 0.12, freeElev: -0.22, freeFar: 1.55, oYaw: -0.14, oElev: -0.24, lz: -4, rz: 4.6 }], [330, { drop: 5.6, armYaw: -0.12, armElev: -0.26, freeYaw: 0.12, freeElev: -0.26, elev: -0.24, oElev: -0.24, z: 3.1 }],
    [430, { z: 1.6, drop: 4.2, armYaw: -1, armElev: -0.2, far: 1.3, yaw: -1.3, elev: 0.1, freeYaw: 1, freeElev: -0.2, freeFar: 1.3, oYaw: 1.3, oElev: 0.1 }]],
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
/** Which hand's blade leaves the trail of each move: the first, the other, or both. Stabs leave none. */
export const DAGGER_TRAILS = ['first', 'other', 'first', 'other', 'both', 'both', null, 'both'] as const;
/** From when until when they cut, in milliseconds. */
export const DAGGER_CUTS = [[38, 150], [38, 150], [38, 152], [38, 158], [20, 190], [0, 175], [138, 190], [160, 222]] as const;
/** How they wait between two swings. */
export const DAGGERS_READY = made(GUARD);
/** One move, from how they stood and as fast as each part went. */
export function daggerMoves(move: number, was: Moment, before: { moves: (ms: number) => Moment; ms: number } | null): (ms: number) => Moment {
  const keys = KEYS[move]!, from = flat(was), parts = {} as Record<Part, (ms: number) => number>, end = keys.at(-1)![0];
  const a = before && flat(before.moves(Math.max(0, before.ms - 6))), b = before && flat(before.moves(Math.max(6, before.ms)));
  for (const p of ALL) {
    const own = keys.flatMap(([ms, at]) => (at[p] === undefined ? [] : [[Math.max(12, ms - (SOONER[p] ?? 0)), at[p]] as const])), first = own[0]?.[1] ?? GUARD[p];
    // The short way there, and never a turn more than that.
    const start = ROUND.has(p) ? from[p] + Math.round((first - from[p]) / TURN) * TURN : from[p], rests = p === 'spin' ? (move === 4 ? TURN : own.at(-1)?.[1] ?? 0) : GUARD[p]; // whoever stops after half of the turn still goes all the way around
    // What has no place in this move goes on toward where it waits, slowly.
    const cap = ROUND.has(p) ? 0.03 : p === 'drop' || p === 'lz' || p === 'rz' || p === 'z' ? 0.06 : 0.02, sped = a && b ? Math.max(-cap, Math.min(cap, (b[p] - a[p]) / 6)) : 0;
    parts[p] = through([[0, start], ...own, [Math.max(end, own.at(-1)?.[0] ?? 0) + BACK, rests]], sped);
  }
  return ms => { const out = {} as Both, at = Math.max(0, ms); for (const p of ALL) out[p] = parts[p](at); out.hop = Math.max(0, out.hop); return made(out); };
}
