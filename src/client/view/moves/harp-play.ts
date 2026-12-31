// How somebody plays the Moonwood Harp in a fight: it stands upright in one arm, and the other hand sweeps across its strings, once out and once back, with the whole body swaying behind it. For the big one they gather it at the shoulder, step in and strum down through all the strings.
// Every part goes through a few places (KEYS) along one curve, and takes its speed from the swing before, like the daggers in dagger-dance.ts. Where the hand crosses the strings, the note leaves, so those moments fit `contact` of the weapon in rules/features/combat.ts.
import { bodyOf, heldOf, PARTS, still, TURNS, type Body, type PartOf } from './body';
import type { Moment } from './dagger-dance';
import { through } from './whip';

/** Upright beside the chest with the strings ahead, and the other hand waiting in front of them. */
const WAITS: Body = { ...still(), twist: -0.2, lean: 0.04, drop: 1.4, bend: 0.06, headYaw: 0.1, lz: 1.4, rz: -1.4, yaw: 0.35, elev: 1.28, roll: -0.9, far: 1, armYaw: -0.35, armElev: -0.5, freeYaw: 0.3, freeElev: -0.1, freeFar: 1.1, free: 1 };
type Key = readonly [ms: number, at: Partial<Body>];
const KEYS: readonly (readonly Key[])[] = [
  // Out: from beside the harp across all strings to their own side. The harp sways the other way.
  [[110, { twist: -0.75, lean: -0.04, drop: 2.6, side: 0.08, z: -1, freeYaw: -0.55, freeElev: 0.1, freeFar: 1.15, armYaw: -0.7, yaw: -0.1, elev: 1.15, lz: 2, rz: -2.4 }],
    [230, { twist: 0.25, lean: 0.2, drop: 2.2, z: 2.2, freeYaw: 0.45, freeElev: 0.12, freeFar: 1.5, armYaw: -0.4, far: 1.2, yaw: 0.2, elev: 1.3 }],
    [330, { twist: 0.65, lean: 0.14, drop: 1.2, side: -0.08, z: 1.8, freeYaw: 1.35, freeElev: 0.35, freeFar: 1.35, yaw: 0.65, elev: 1.4, lz: -1, rz: 2.4 }], [500, { twist: 0.5, freeYaw: 1.3, freeElev: 0.3, drop: 1.4 }]],
  // And back in, lower, to the other side.
  [[110, { twist: 0.75, lean: -0.02, drop: 2.6, side: -0.08, z: -0.6, freeYaw: 1.55, freeElev: 0.05, freeFar: 1.25, armYaw: -0.15, yaw: 0.7, elev: 1.2, lz: -1, rz: 2 }],
    [230, { twist: -0.15, lean: 0.2, drop: 2.2, z: 2.2, freeYaw: 0.2, freeElev: -0.05, freeFar: 1.45, armYaw: -0.35, far: 1.2, yaw: 0.3, elev: 1.3 }],
    [330, { twist: -0.6, lean: 0.12, drop: 1.2, side: 0.08, z: 1.6, freeYaw: -0.5, freeElev: 0.2, freeFar: 1.1, armYaw: -0.6, yaw: 0, elev: 1.4, lz: 2.4, rz: -1 }], [500, { twist: -0.5, freeYaw: -0.4, drop: 1.6 }]],
  // Gathered at the shoulder with the hand high above it, a breath, and down through everything with a step.
  [[190, { twist: -0.95, lean: -0.14, bend: -0.1, drop: 4.4, z: -2.4, side: 0.1, freeYaw: 0.05, freeElev: 1.05, freeFar: 1.4, armYaw: -0.9, armElev: -0.45, far: 0.95, yaw: -0.2, elev: 1.45, headLean: 0.05, lz: 3, rz: -3.4 }],
    [335, { twist: -1.05, lean: -0.18, bend: -0.14, drop: 4.8, z: -2.8, freeYaw: 0, freeElev: 1.2, freeFar: 1.5 }],
    [420, { twist: 0.35, lean: 0.36, bend: 0.2, drop: 3.6, z: 4, side: -0.04, freeYaw: 0.4, freeElev: 0.1, freeFar: 1.6, armYaw: -0.35, armElev: -0.25, far: 1.35, yaw: 0.35, elev: 1.05, headLean: -0.2, lz: -2, rz: 4.6 }],
    [480, { twist: 0.75, lean: 0.4, bend: 0.24, drop: 4.2, z: 4.6, freeYaw: 1.2, freeElev: -0.5, freeFar: 1.5, yaw: 0.6, elev: 1.1, rz: 5 }], [650, { twist: 0.7, lean: 0.32, drop: 3.8, z: 4.2, freeYaw: 1.35, freeElev: -0.35, rz: 5 }]],
  // The strong song: they lift it high for everyone to hear, with the other hand flying up off the strings.
  [[85, { twist: -0.4, lean: 0.18, bend: 0.2, drop: 5, freeYaw: 0.1, freeElev: -0.45, freeFar: 1.15, armElev: -0.6, elev: 1.2 }],
    [170, { twist: 0.1, lean: -0.1, bend: -0.12, drop: -1, hop: 1.4, freeYaw: 0.35, freeElev: 0.7, freeFar: 1.5, armYaw: -0.45, armElev: 0.55, far: 1.3, yaw: 0.2, elev: 1.5, headLean: -0.15 }],
    [330, { twist: 0.2, lean: -0.08, bend: -0.1, drop: 0, hop: 0, freeYaw: 1, freeElev: 0.95, freeFar: 1.45, armElev: 0.5, headLean: -0.15 }]],
];
/** How much sooner than the hand on the strings the rest goes, in milliseconds. */
const SOONER: Partial<Record<PartOf, number>> = { twist: 34, lean: 26, bend: 20, drop: 28, side: 26, x: 26, z: 30, lz: 34, rz: 34, armYaw: 14, armElev: 14, yaw: 6, elev: 6 };
const BACK = 300, ROUND = new Set<PartOf>(TURNS);

const made = (b: Body): Moment => heldOf(b);
export const HARP_READY = made(WAITS);
/** One move, from how they stood and as fast as each part went. */
export function harpMoves(move: number, was: Omit<Moment, 'hop'>, before: { moves: (ms: number) => Omit<Moment, 'hop'>; ms: number } | null): (ms: number) => Moment {
  const keys = KEYS[move]!, flat = (m: Omit<Moment, 'hop'>) => bodyOf({ stance: m.stance, blade: m.blade, more: m.more ?? null }), from = flat(was), end = keys.at(-1)![0], parts = {} as Record<PartOf, (ms: number) => number>;
  if (!from.free) { from.freeYaw = WAITS.freeYaw; from.freeElev = WAITS.freeElev; }
  const a = before && flat(before.moves(Math.max(0, before.ms - 6))), b = before && flat(before.moves(Math.max(6, before.ms)));
  for (const p of PARTS) {
    const own = keys.flatMap(([ms, at]) => (at[p] === undefined ? [] : [[Math.max(20, ms - (SOONER[p] ?? 0)), at[p]] as const])), first = own[0]?.[1] ?? WAITS[p], start = ROUND.has(p) ? from[p] + Math.round((first - from[p]) / (Math.PI * 2)) * Math.PI * 2 : from[p];
    const cap = p === 'drop' || p === 'lz' || p === 'rz' || p === 'z' ? 0.05 : 0.012, sped = a && b ? Math.max(-cap, Math.min(cap, (b[p] - a[p]) / 6)) : 0;
    parts[p] = through([[0, start], ...own, [Math.max(end, own.at(-1)?.[0] ?? 0) + BACK, WAITS[p]]], sped);
  }
  return ms => { const out = {} as Body, at = Math.max(0, ms); for (const p of PARTS) out[p] = parts[p](at); out.free = 1; out.headYaw -= 0.5 * out.twist; return made(out); };
}
