// How somebody holds and fires the Rose Quartz Crossbow: at the hip with both hands, pointed at the target the whole time, so that they can walk on. The huge bolt throws them back, and then they wind it again.
// combat.ts uses it for the body. The bolts are in bow.ts, and what they do in rules/features/crossbow.ts.
import { moveIn } from '../../../rules/features/combat';
import { clamp, smooth } from '../../../rules/numbers';
import type { Blade } from '../../game';
import { tuned } from '../../tune';
import { each } from './bow-pose';
import type { Stance } from './combat';

const FEEL = tuned('emberwood_crossbow', 'Shots', { kick: 1, back: 1, settle: 55, winds: 3, hop: 3.4 }, { kick: ['Kick of a quick bolt', 0, 3], back: ['Kick of the huge bolt', 0, 2], settle: ['How long a quick one settles, ms', 20, 200], winds: ['Turns of the crank', 1, 6], hop: ['Height of the hop', 0, 8] });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The weapon hand is beside the ribs, far enough out that the stock passes the coat and not through it, and the other one is under the stock. */
const held = (elev: number, far: number, more: Partial<Blade> = {}): Blade => ({ yaw: 0.04, elev, wrist: 0, roll: Math.PI, far, hands: { yaw: 0, elev: -0.5 }, second: { at: 0.4, firm: 1 }, ...more });
const over = (a: Blade, b: Blade, t: number): Blade => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), hands: { yaw: mix((a.hands ?? a).yaw, b.hands!.yaw, t), elev: mix((a.hands ?? a).elev, b.hands!.elev, t) }, second: { at: mix(a.second?.at ?? b.second!.at, b.second!.at, t), firm: mix(a.second?.firm ?? 0, b.second!.firm, t) } });

export const CROSSBOW_READY: { stance: Stance; blade: Blade } = { stance: [-0.3, 0.06, 1.2, 0.8, 0, 0, 0, 0], blade: held(-0.12, 0.95) };
const AIMED = { stance: [-0.35, 0.12, 1.8, 1, 0, 0, 0, 0] as Stance, blade: held(0.02, 1.02) };
/** Braced for the huge one: low, with one foot far back, and the stock pulled in. */
const BRACED = { stance: [-0.5, 0.3, 4.4, 1.7, 0, 0, 0, 0, 0.12] as Stance, blade: held(-0.02, 0.86) };
const THROWN = { stance: [-0.15, -0.42, 2.6, -1.5, 0, 0, 0, 0, -0.25] as Stance, blade: held(0.85, 0.72, { hands: { yaw: -0.1, elev: -0.1 } }) };
/** Bent over it, with its end just above the ground, while the other hand turns the crank. */
const WINDS = { stance: [-0.2, 0.3, 3.2, 0.7, 0, 0, 0, 0, 0.4] as Stance, blade: held(-0.34, 0.9, { hands: { yaw: 0.2, elev: -0.5 }, second: { at: 0.16, firm: 1 } }) };

/** What part of the winding is done, from 0 to 1, that many milliseconds into the huge shot. */
export function woundBy(ms: number): number { const { time, contact } = moveIn('emberwood_crossbow', 5); return clamp((ms - contact - 330) / (time - contact - 330 - 130)); }

export function aiming(move: number, ms: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade; hop: number; more: null } {
  const { contact, time } = moveIn('emberwood_crossbow', move), since = ms - contact;
  if (move < 5) {
    const t = smooth(clamp(ms / contact)), kick = since < 0 ? 0 : Math.exp(-since / FEEL.settle) * FEEL.kick, stance = each(from, AIMED.stance, t), blade = over(fromBlade, AIMED.blade, t);
    stance[1] -= 0.07 * kick; stance[0] += 0.05 * kick * (move % 2 ? 1 : -1);
    return { stance, blade: { ...blade, elev: blade.elev + 0.13 * kick, far: blade.far - 0.2 * kick }, hop: 0, more: null };
  }
  if (move === 5) {
    if (since < 0) {
      const t = smooth(clamp(ms / (contact * 0.6))), blade = over(fromBlade, BRACED.blade, t);
      return { stance: each(from, BRACED.stance, t), blade: { ...blade, elev: blade.elev + Math.sin(ms / 13) * 0.012 * t }, hop: 0, more: null };
    }
    // Thrown back within a few pictures, down again, and then the crank.
    const out = 1 - Math.exp(-since / 34), down = smooth(clamp((since - 110) / 230)), up = smooth(clamp((ms - (time - 170)) / 170)), k = out * FEEL.back;
    const stance = each(each(each(BRACED.stance, THROWN.stance, k), WINDS.stance, down), CROSSBOW_READY.stance, up), blade = over(over(over(BRACED.blade, THROWN.blade, k), WINDS.blade, down), CROSSBOW_READY.blade, up);
    const winding = woundBy(ms), busy = down * (1 - up), a = winding * FEEL.winds * Math.PI * 2;
    stance[1] += 0.05 * Math.sin(a) * busy; stance[2] += 0.5 * Math.cos(a) * busy;
    return { stance, blade: { ...blade, second: { at: blade.second!.at + 0.13 * Math.sin(a) * busy, firm: 1 }, roll: blade.roll + 0.12 * Math.cos(a) * busy }, hop: 1.1 * Math.sin(Math.PI * clamp(since / 170)), more: null };
  }
  // The hop back: they lean away from whoever is there and shoot out of it.
  const t = smooth(clamp(ms / contact)), kick = since < 0 ? 0 : Math.exp(-since / 90), back = smooth(clamp((ms - 260) / (time - 260)));
  const stance = each(each(from, [-0.3, -0.3, 2, -1.3, 0, 0, 0, 0, 0.1], t), CROSSBOW_READY.stance, back), blade = over(over(fromBlade, held(-0.1, 1.02), t), CROSSBOW_READY.blade, back);
  return { stance, blade: { ...blade, elev: blade.elev + 0.3 * kick, far: blade.far - 0.25 * kick }, hop: FEEL.hop * Math.sin(Math.PI * clamp(ms / 300)), more: null };
}
