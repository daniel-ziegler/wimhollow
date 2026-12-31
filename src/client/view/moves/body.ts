// A whole body in one list of numbers, for the ways of moving that are being tried beside today's (ways.ts).
// Today a swing has 9 numbers for the body and 5 for the blade. This adds what was missing: weight that goes from foot to foot, a head and a free arm of their own, and a body that gives and stretches.
import { ease, mix } from '../../../rules/numbers';
import type { Blade, More, Pose } from '../../game';
import type { Stance } from '../features/combat';

/** What there is to move. Lengths are in the figure's own units (it is 42 tall), and angles in radians, seen from the way they face. Less than 0 is the side of the sword arm. */
export const PARTS = [
  'twist', 'lean', 'drop', 'side', 'x', 'z', 'give', // the body: turned, leaning ahead, lower, tipped, beside and ahead of the feet, and pressed together (or stretched, below 0)
  'headYaw', 'headLean', 'headSide', // on top of the body
  'yaw', 'elev', 'roll', 'far', 'armYaw', 'armElev', // the blade, how far the arm stretches, and which way it points
  'freeYaw', 'freeElev', 'freeFar', 'free', // the other arm, and how much of this it follows
  'lx', 'ly', 'lz', 'lturn', 'rx', 'ry', 'rz', 'rturn', // the feet, from where they usually stand
  'hop', 'bend', 'glow',
] as const;
export type PartOf = (typeof PARTS)[number];
export type Body = Record<PartOf, number>;
export const still = (): Body => Object.fromEntries(PARTS.map(p => [p, p === 'far' || p === 'freeFar' ? 1 : 0])) as Body;

/** What the drawing holds on to between two pictures. */
export interface Holds { stance: Stance; blade: Blade; more: More | null }
/** How far apart `stride` sets the feet. */
const STRIDE = 4.5;

const AHEAD = [0, 0, 0] as const, STANDS = [0, 0, 0, 0] as const;
export function bodyOf({ stance: [twist, lean, drop, stride, , , , , bend = 0], blade, more }: Holds): Body {
  const [headYaw, headLean, headSide] = more?.head ?? AHEAD, l = more?.feet[0] ?? STANDS, r = more?.feet[1] ?? STANDS, free = more?.free;
  return {
    twist, lean, drop, bend, side: more?.side ?? 0, x: more?.x ?? 0, z: more?.z ?? 0, give: more?.give ?? 0, headYaw, headLean, headSide,
    yaw: blade.yaw, elev: blade.elev + blade.wrist, roll: blade.roll, far: blade.far, armYaw: blade.hands?.yaw ?? blade.yaw, armElev: blade.hands?.elev ?? blade.elev,
    freeYaw: free?.yaw ?? 0, freeElev: free?.elev ?? 0, freeFar: free?.far ?? 1, free: free?.much ?? 0,
    lx: l[0], ly: l[1], lz: l[2] + stride * STRIDE, lturn: l[3], rx: r[0], ry: r[1], rz: r[2] - stride * STRIDE, rturn: r[3], hop: 0, glow: blade.glow ?? 0,
  };
}
export const heldOf = (b: Body): Holds & { hop: number } => ({
  stance: [b.twist, b.lean, b.drop, 0, 0, 0, 0, 0, b.bend], hop: Math.max(0, b.hop),
  blade: { yaw: b.yaw, elev: b.elev, wrist: 0, roll: b.roll, far: b.far, hands: { yaw: b.armYaw, elev: b.armElev }, glow: Math.max(0, b.glow) },
  more: { side: b.side, x: b.x, z: b.z, give: b.give, head: [b.headYaw, b.headLean, b.headSide], free: { yaw: b.freeYaw, elev: b.freeElev, far: b.freeFar, much: Math.max(0, Math.min(1, b.free)) }, feet: [[b.lx, Math.max(0, b.ly), b.lz, b.lturn], [b.rx, Math.max(0, b.ry), b.rz, b.rturn]] },
});
export const mixed = (a: Body, b: Body, t: number): Body => { const out = {} as Body; for (const p of PARTS) out[p] = mix(a[p], b[p], t); return out; };

/** The same body a moment later, going back to nothing special. Null once there is nothing left of it. */
export function calmer(more: More, t: number): More | null {
  const to0 = (v: number) => v * (1 - t), left = Math.abs(more.side) + Math.abs(more.x) + Math.abs(more.z) + Math.abs(more.give) + Math.abs(more.open ?? 0) + more.free.much + more.feet.flat().reduce((sum, v) => sum + Math.abs(v), 0) / 4;
  if (left < 0.02) return null;
  const foot = (f: More['feet'][number]) => f.map(to0) as unknown as More['feet'][number];
  return { ...(more.open && { open: to0(more.open) }), side: to0(more.side), x: to0(more.x), z: to0(more.z), give: to0(more.give), head: more.head.map(to0) as unknown as More['head'], free: { ...more.free, much: to0(more.free.much) }, feet: [foot(more.feet[0]), foot(more.feet[1])] };
}

export const TURNS: readonly PartOf[] = ['yaw', 'armYaw', 'freeYaw'];
/** So that a turn goes the short way: `from` with its angles as near as they can be to those of `to`. An arm that wasn't used comes from where it is needed. */
export function near(from: Body, to: Body): Body {
  const out = { ...from };
  if (!from.free) { out.freeYaw = to.freeYaw; out.freeElev = to.freeElev; }
  for (const p of TURNS) out[p] += Math.round((to[p] - out[p]) / (2 * Math.PI)) * 2 * Math.PI;
  return out;
}
export { ease };
export type { Pose };
