// How someone stands with the Willow Bow: side on, the string drawn back, and the kick when it is let go. combat.ts uses it for the body and bow.ts for the string.
import { QUIVER } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Blade } from '../../game';
import type { Stance } from './combat';

/** The bow is turned with its string toward whoever holds it. */
const HALF = Math.PI / 2;
/** Between two shots, with the string hand near the bow. */
export const BOW_CARRY: Blade = { yaw: -0.8, elev: -1.05, wrist: 0.95, roll: -HALF, far: 1, loose: 1 };
export const BOW_READY: Stance = [0.35, 0.05, 0.9, 0.6, 0, 0, 0.75, 0.05], BOW_READY_BLADE: Blade = { yaw: -0.25, elev: -0.55, wrist: 1.35, roll: -HALF, far: 1 };
/** Each move drawn all the way: the last goes deeper and leans back. The two quick ones tip the bow to either side. */
const DRAWN: readonly { stance: Stance; blade: Blade }[] = [
  { stance: [0.95, 0, 1.3, 0.9, 0, 0, 1, -0.42], blade: { yaw: 0, elev: 0.03, wrist: HALF, roll: -HALF, far: 1.12 } },
  { stance: [0.95, 0.03, 1.5, 1, 0, 0, 1, -0.42], blade: { yaw: 0, elev: -0.02, wrist: HALF, roll: -HALF, far: 1.12 } },
  { stance: [1.15, -0.13, 2.6, 1.3, 0, 0, 1, -0.55], blade: { yaw: 0, elev: 0.1, wrist: HALF, roll: -HALF, far: 1.2 } },
];
/** After the string has gone: the hand flies back and the bow tips forward. */
const GONE: Stance = [1.25, -0.08, 1.2, 1, 0, 0, 0.9, -0.95];
const smooth = (t: number) => t * t * (3 - 2 * t), out = (t: number) => 1 - (1 - t) ** 3, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const each = (a: Stance, b: Stance, t: number) => a.map((v, i) => mix(v, b[i]!, t)) as Stance;
const blend = (a: Blade, b: Blade, t: number): Blade => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), loose: mix(a.loose ?? 0, b.loose ?? 0, t) });

export const looseAt = (move: number, many: number) => (many ? QUIVER.volley.contact : WEAPONS.willow_bow.moves[move]!.contact);
/** How far the string is back, from 0 to 1. Below 0 it swings through. */
export function pullOf(move: number, ms: number, many: number): number {
  const goes = looseAt(move, many);
  if (ms < goes) return out(clamp((ms - goes * 0.1) / (goes * 0.6)));
  const since = ms - goes;
  return -0.3 * Math.exp(-since / 60) * Math.cos(since / 9);
}
export function drawing(move: number, ms: number, many: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade } {
  const goes = looseAt(move, many), { time } = WEAPONS.willow_bow.moves[move]!, full = DRAWN[many ? 2 : move]!, hard = many ? 1.7 : move === 2 ? 1.3 : 0.8;
  if (ms < goes) {
    const t = out(clamp(ms / (goes * 0.65))), strain = goes > 300 ? clamp((ms - goes * 0.6) / (goes * 0.4)) : 0, shake = Math.sin(ms / 8) * 0.022 * strain;
    const stance = each(from, full.stance, t), blade = blend(fromBlade, full.blade, t);
    stance[7] -= 0.12 * strain;
    return { stance, blade: { ...blade, elev: blade.elev + shake, glow: many ? 0.7 * t : 0.45 * strain } };
  }
  const since = ms - goes, kick = Math.exp(-since / 65) * hard * 1.35, back = smooth(clamp((since - 110) / Math.max(120, time - goes - 130))), open = out(clamp(since / 28));
  const stance = each(each(full.stance, GONE, open), BOW_READY, back), blade = blend(full.blade, BOW_READY_BLADE, back);
  stance[1] -= 0.16 * kick; stance[2] += 0.7 * kick;
  return { stance, blade: { ...blade, elev: blade.elev + 0.2 * kick * Math.cos(since / 45), wrist: blade.wrist - 0.35 * kick, far: blade.far - 0.14 * kick, glow: 0.8 * Math.exp(-since / 60) * (hard > 1 ? 1 : 0.4) } };
}
