// How someone throws the Wooden Sickle and catches it again: one movement from drawing back until it is in the hand once more. The sickle's own way is in view/sickle-flight.ts.
// They turn away and point at where it goes with the free hand. Then the hips go first, the chest and the arm after them, and the sickle comes last, trailing behind the hand, which lets go of it in front. The arm swings through, stays out for it and follows it with the eyes, and gives way as it lands in the hand.
import { bodyOf, heldOf, mixed, near, PARTS, still, type Body, type Holds, type PartOf } from './body';
import { through } from './whip';

/** Whether the throw is this one movement. Off only to compare it with the one from before. */
export const HURL = { on: true };
/** The keys below are drawn for a sickle that leaves the hand after so many milliseconds. */
const LETS_GO = 210;
/** The arm out in front, where it waits. Angles are seen from the way they face, and less than 0 is the side of the arm that throws. */
const OUT: Body = { ...still(), twist: 0.42, lean: 0.17, drop: 1.7, z: 1, bend: 0.06, headYaw: -0.3, headLean: -0.06, yaw: 0.35, elev: 0.1, roll: 0, far: 1.42, armYaw: 0.1, armElev: 0.1, freeYaw: 1.5, freeElev: -0.75, freeFar: 1.02, free: 1, lz: 4.2, rz: -4.2, lturn: 0.1, rturn: 0.35 };
/** Each part of the body has moments of its own: [ms, where]. */
const KEYS: Partial<Record<PartOf, readonly (readonly [ms: number, at: number])[]>> = {
  lz: [[95, -4.6], [185, 5.4], [300, 5.6], [430, OUT.lz]], rz: [[95, 4.6], [185, -5.4], [300, -5.6], [430, OUT.rz]], lturn: [[95, -0.5], [185, 0.1], [430, OUT.lturn]], rturn: [[95, -0.5], [185, 0.3], [430, OUT.rturn]],
  z: [[90, -2.2], [200, 2], [300, 2.4], [430, OUT.z]], drop: [[95, 2.8], [150, 2.4], [250, 3.2], [430, OUT.drop]], lean: [[95, -0.13], [195, 0.24], [280, 0.32], [430, OUT.lean]], bend: [[100, -0.2], [210, 0.16], [290, 0.22], [430, OUT.bend]],
  twist: [[105, -1.2], [130, -1.12], [205, 0.42], [285, 0.82], [430, OUT.twist]], headYaw: [[105, 0.85], [205, -0.3], [285, -0.6], [430, OUT.headYaw]], headLean: [[105, 0], [230, -0.12], [430, OUT.headLean]], headSide: [[105, 0.05], [230, -0.06], [430, 0]],
  armYaw: [[118, -2.4], [145, -2.1], [LETS_GO, -0.22], [268, 0.62], [430, OUT.armYaw]], armElev: [[112, 0.34], [160, 0.16], [LETS_GO, 0.08], [268, -0.02], [430, OUT.armElev]], far: [[112, 1.1], [165, 1.32], [215, 1.6], [280, 1.5], [430, OUT.far]],
  yaw: [[122, -3.2], [155, -2.95], [LETS_GO, -1.05], [270, 0.75], [430, OUT.yaw]], elev: [[118, 0.42], [165, 0.1], [LETS_GO, 0.03], [430, OUT.elev]], roll: [[110, 0], [430, 0]],
  freeYaw: [[100, 0.3], [140, 0.4], [225, 1.75], [430, OUT.freeYaw]], freeElev: [[100, 0.08], [140, 0], [225, -0.5], [430, OUT.freeElev]], freeFar: [[100, 1.2], [225, 1.05], [430, OUT.freeFar]], free: [[60, 1], [430, 1]],
};

/** The throw, from however they stood and as fast as each part went (for each second). contact: when it lets go. */
export function hurling(was: Body, sped: Body | null, contact: number): (ms: number) => Body {
  const from = near({ ...was, hop: 0 }, { ...OUT, yaw: -1.5, armYaw: -1.2, freeYaw: 0.3 }), scale = contact / LETS_GO;
  // Drawn back around the outside, never through themselves.
  for (const p of ['yaw', 'armYaw'] as const) if (from[p] > 1.9) from[p] -= Math.PI * 2;
  const parts = {} as Record<PartOf, (ms: number) => number>;
  for (const p of PARTS) { const keys = KEYS[p] ?? [[120, OUT[p]], [430, OUT[p]]], cap = p === 'drop' || p === 'lz' || p === 'rz' ? 0.04 : 0.008; parts[p] = through([[0, from[p]], ...keys], Math.max(-cap, Math.min(cap, (sped?.[p] ?? 0) / 1000))); }
  return ms => { const at = Math.min(430, ms / scale), out = {} as Body; for (const p of PARTS) out[p] = parts[p](at); return out; };
}

/** Where it is while they wait for it, or how long they have had it back. way: where it is, seen from the way they face. near: from 0 to 1 as it comes close. caught: for how many milliseconds it has been in the hand again, or null. */
export interface Awaited { way: number; near: number; caught: number | null }
/** How far the arm goes after it to either side. What comes from behind them lands beside the hip. */
const TO = [-2, 1] as const;
/** For how long the arm gives way once it has it. */
export const GIVES = 300;
/** The arm goes with what it caught: down and back beside them, while the blade turns on a little, and the weight goes onto the foot behind. */
const GIVEN: Body = { ...OUT, twist: -0.42, lean: 0.02, drop: 2.6, z: -1.6, bend: -0.05, headYaw: 0.3, headLean: 0, yaw: 0.8, elev: 0.02, far: 1.12, armYaw: -0.85, armElev: -0.38, freeYaw: 0.9, freeElev: -0.6, lz: 1, rz: 1.5, lturn: -0.1, rturn: 0.1 };
function waitsAt({ way, near: close }: Awaited): Body {
  const to = Math.max(TO[0], Math.min(TO[1], way)), reach = close * close;
  return { ...OUT, twist: OUT.twist + to * 0.4 + reach * 0.08, lean: OUT.lean + reach * 0.05, headYaw: OUT.headYaw + to * 0.35, headLean: OUT.headLean, armYaw: OUT.armYaw + to * 0.95, yaw: OUT.yaw + to * 0.95, armElev: OUT.armElev + reach * 0.05, far: OUT.far + reach * 0.12 };
}
/** One picture further from how they are now. seconds: since the last one. */
export function awaiting(now: Holds, on: Awaited, seconds: number): Holds {
  const { caught } = on, rate = caught === null ? 15 : caught < 130 ? 17 : 9, from = near(bodyOf(now), OUT), to = caught === null ? waitsAt(on) : caught < 130 ? GIVEN : { ...GIVEN, twist: -0.36, drop: 1.4, z: 0, yaw: -0.55, armYaw: -0.8, armElev: -0.5, far: 1.05 };
  const { stance, blade, more } = heldOf(mixed(from, to, 1 - Math.exp(-seconds * rate))); return { stance, blade, more };
}
