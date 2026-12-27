// How someone stands with the Thistle Bow: side on, the string drawn back, and the kick when it is let go. combat.ts uses it for the body and bow.ts for the string.
import { moveIn, type WeaponName } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Blade } from '../../game';
import { tuned } from '../../tune';
import type { Stance } from './combat';

/** The bow is turned with its string toward whoever holds it. */
const HALF = Math.PI / 2;
/** Between two shots it stands upright in front of them. There is no other way of holding it: when they stop shooting it goes on the back. */
export const BOW_READY: Stance = [0.7, 0.05, 0.7, 0.6, 0, 0, 0.75, 0.05], BOW_READY_BLADE: Blade = { yaw: 0.35, elev: -0.12, wrist: 1.5, roll: -HALF, far: 1.1, straight: 1 };
/** Each move drawn all the way: side on, so that the string runs past the chest straight back. The last goes deeper and leans back. */
const DRAWN: readonly { stance: Stance; blade: Blade }[] = [
  { stance: [1.35, 0, 1, 0.9, 0, 0, 1, -0.42], blade: { yaw: 0.72, elev: 0.03, wrist: HALF, roll: -HALF, far: 1.2, straight: 1 } },
  { stance: [1.35, 0.03, 1.2, 1, 0, 0, 1, -0.42], blade: { yaw: 0.72, elev: 0, wrist: HALF, roll: -HALF, far: 1.2, straight: 1 } },
  { stance: [1.45, -0.08, 2.2, 1.3, 0, 0, 1, -0.55], blade: { yaw: 0.7, elev: 0.08, wrist: HALF, roll: -HALF, far: 1.28, straight: 1 } },
];
/** After the string has gone: the chest opens and the hand is flung back past the shoulder. */
const GONE: Stance = [1.62, 0, 1.1, 1, 0, 0, 1, -1];
/** What a shot feels like. Each bow has numbers of its own, and ?test=feel has a slider for each. */
const feels = (item: 'willow_bow' | 'ramhorn_bow', own: { pop: number; settle: number }) => ({
  draw: tuned(item, 'Drawing', { pull: 1, back: 0.1, creep: 0.14, tremble: 0.005 }, { pull: ['How far the string goes back', 0.4, 1.5], back: ['Leans away from the shot', 0, 0.5], creep: ['Goes on straining when held', 0, 0.5], tremble: ['Trembles when held', 0, 0.05] }),
  release: tuned(item, 'Letting go', { ...own, tilt: 0.42, lean: 0.15, hand: 0.5, snap: 0.75, long: 1.45 }, {
    pop: ['Bow arm pops forward', 0, 1], tilt: ['Bow tips forward', 0, 1.2], lean: ['Body goes after the arrow', 0, 0.6], hand: ['Hand flies back', 0, 1.5], snap: ['String and bow spring through', 0, 1.5], settle: ['How long it settles, ms', 20, 250], long: ['How much stronger the last shot is', 1, 3] }),
});
/** How it comes off the back and goes there again. All in milliseconds. The first shot leaves as soon as any other, so it has to be out by then. */
const slung = (item: 'willow_bow' | 'ramhorn_bow') => tuned(item, 'On the back', { out: 70, stays: 1750, away: 460 }, { out: ['Time to bring it to the front, ms', 30, 90], stays: ['How long it stays ready after a shot, ms', 200, 5000], away: ['Time to put it on the back, ms', 100, 1200] });
const SLUNG = { willow_bow: slung('willow_bow'), ramhorn_bow: slung('ramhorn_bow') };
export const slungOf = (weapon: WeaponName) => (weapon === 'ramhorn_bow' ? SLUNG.ramhorn_bow : weapon === 'willow_bow' ? SLUNG.willow_bow : null);
const FEELS = { willow_bow: feels('willow_bow', { pop: 0.4, settle: 75 }), ramhorn_bow: feels('ramhorn_bow', { pop: 0.42, settle: 85 }) };
const feelOf = (weapon: WeaponName) => FEELS[weapon === 'ramhorn_bow' ? 'ramhorn_bow' : 'willow_bow'];
/** A kick that is there at once and swings back past its rest once. ms: since it began. It goes slowly enough for sixty pictures a second, or it would flicker. */
const spring = (ms: number, settle: number) => (1 - Math.exp(-(ms + 6) / 7)) * Math.exp(-ms / settle) * Math.cos(ms / (settle * 0.85));
const smooth = (t: number) => t * t * (3 - 2 * t), out = (t: number) => 1 - (1 - t) ** 3, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From one stance to another. Not all of them say how far the body bends, and then it is straight. */
export const each = (a: Stance, b: Stance, t: number) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => mix(a[i] ?? 0, b[i] ?? 0, t)) as Stance;
const blend = (a: Blade, b: Blade, t: number): Blade => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), loose: mix(a.loose ?? 0, b.loose ?? 0, t), straight: mix(a.straight ?? 0, b.straight ?? 0, t), pull: mix(a.pull ?? 0, b.pull ?? 0, t), fingers: mix(a.fingers ?? 0, b.fingers ?? 0, t) });

export const looseAt = (weapon: WeaponName, move: number) => moveIn(weapon, move).contact;
/** How long a draw is held once the string is back, from 0 to 1. Only the last shot of a combo takes that long. */
const strained = (goes: number, ms: number) => (goes > 300 ? smooth(clamp((ms - goes * 0.45) / (goes * 0.55))) : 0);
/** How far the string is back, from 0 to 1, and a little further when it is held. The bow bends as far. Below 0 both spring through. */
export function pullOf(weapon: WeaponName, move: number, ms: number): number {
  const goes = looseAt(weapon, move), { draw, release } = feelOf(weapon);
  if (ms < goes) return draw.pull * out(clamp((ms - goes * 0.1) / (goes * 0.6))) + draw.creep * strained(goes, ms);
  const since = ms - goes;
  return -release.snap * Math.exp(-since / 60) * Math.cos(since / 15);
}
export function drawing(weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade } {
  const goes = looseAt(weapon, move), { time } = moveIn(weapon, move), full = DRAWN[move]!, { draw, release } = feelOf(weapon), pull = pullOf(weapon, move, ms);
  if (ms < goes) {
    const t = out(clamp(ms / (goes * 0.65))), strain = strained(goes, ms), stance = each(from, full.stance, t), blade = blend(fromBlade, full.blade, t);
    // They lean away from where it will go, and go on doing so while they hold it.
    stance[1] -= draw.back * t * (0.6 + 0.9 * strain); stance[2] += 0.6 * strain; stance[7] -= 0.14 * strain;
    // The hand takes the string first, and then both go back together.
    return { stance, blade: { ...blade, pull, fingers: smooth(clamp(ms / (goes * 0.3))), elev: blade.elev + Math.sin(ms / 20) * draw.tremble * strain, glow: 0.45 * strain } };
  }
  const since = ms - goes, hard = move === 2 ? release.long : 1, settle = release.settle * (move === 2 ? 1.3 : 1), kick = spring(since, settle) * hard;
  const back = smooth(clamp((since - 120) / Math.max(120, time - goes - 130))), open = out(clamp((since + 8) / 34)), stance = each(each(full.stance, GONE, open), BOW_READY, back), blade = blend(full.blade, BOW_READY_BLADE, back);
  // All that was held back goes the way of the arrow: the arm with the bow first, and the body after it. The other hand goes the other way.
  stance[1] += release.lean * hard * Math.sin(Math.min(Math.PI, since / (settle * 1.1))) - draw.back * (1 - open); stance[2] += 0.6 * kick; stance[7] -= release.hand * kick;
  return { stance, blade: { ...blade, pull, fingers: 1 - clamp(since / 12), wrist: blade.wrist - release.tilt * kick, far: blade.far + release.pop * kick, glow: 0.8 * Math.exp(-since / 60) * (move === 2 ? 1 : 0.35) } };
}
