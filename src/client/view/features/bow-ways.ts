// Three ways of drawing a bow that don't copy an archer's anatomy, to compare on ?test=feel (&bow=poses, hands or bow). bow-pose.ts has today's.
// A few strong poses carry them: gathering, heaving the string back, straining, and letting all of it go at once. The whole body follows the string, so nothing moves by itself.
import { moveIn, type WeaponName } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Blade, More } from '../../game';
import { TEST } from '../../address';
import { tuned } from '../../tune';
import { STRING } from '../people';
import { drawnAt, holding, looseAt, still } from './bow-pose';
import type { Stance } from './combat';

export const BOW_WAYS = { today: 'As before', poses: 'Strong poses', hands: 'Hands only', bow: 'Big bow' } as const;
export type BowWay = keyof typeof BOW_WAYS;
export const BOW_WAY: { now: BowWay } = { now: 'today' };
// Only the pages for trying have the new ways.
if (TEST !== null) { const asked = new URLSearchParams(location.search).get('bow') ?? (TEST === 'feel' ? 'bow' : 'today'); if (Object.hasOwn(BOW_WAYS, asked)) BOW_WAY.now = asked as BowWay; }

/** arms: whole sleeves that curve, or no arms at all. size: of the bow at rest, and how much it grows as it is drawn. bends: how far its limbs give. pulls: how far the string goes back. Of the body, sinks: how far it goes down, squash: how far it is pressed together, leans: away from the target. Then what letting go does. kicks: back from the target, in the figure's own units. pops: how it shoots up. whips: how far the bow jumps on, and springs: how far its limbs swing through. */
interface Way { arms: 'sleeves' | 'hands'; size: number; grows: number; bends: number; pulls: number; sinks: number; squash: number; leans: number; kicks: number; pops: number; whips: number; springs: number; flings: number }
const WAYS: Record<Exclude<BowWay, 'today'>, Way> = {
  poses: { arms: 'sleeves', size: 1.05, grows: 0.08, bends: 1.7, pulls: 1.12, sinks: 4, squash: 0.13, leans: 0.14, kicks: 3, pops: 0.16, whips: 0.3, springs: 0.6, flings: 0.17 },
  hands: { arms: 'hands', size: 1.08, grows: 0.12, bends: 1.8, pulls: 1.25, sinks: 2.4, squash: 0.13, leans: 0.05, kicks: 1.4, pops: 0.12, whips: 0.34, springs: 0.7, flings: 0 },
  bow: { arms: 'sleeves', size: 1.22, grows: 0.2, bends: 2.3, pulls: 1.2, sinks: 2.2, squash: 0.08, leans: 0, kicks: 0.8, pops: 0.09, whips: 0.42, springs: 1, flings: 0.13 },
};
const knobs = (item: 'willow_bow' | 'ramhorn_bow') => tuned(item, 'New ways of the bow', { weight: 1, power: 1, lean: 1, big: 1, bend: 1 }, { weight: ['How heavy the draw is', 0, 2], power: ['Power of the release', 0, 2], lean: ['Body leans back', 0, 2.5], big: ['Size of the bow', 0.7, 1.5], bend: ['How far the bow bends', 0, 1.6] });
const KNOBS = { willow_bow: knobs('willow_bow'), ramhorn_bow: knobs('ramhorn_bow') };
const knobOf = (weapon: WeaponName) => KNOBS[weapon === 'ramhorn_bow' ? 'ramhorn_bow' : 'willow_bow'];
/** How far a bow leans over: the bigger it gets, the further, or its lower end would dig into the ground. */
export const wayLeans = (weapon: WeaponName) => { const way = wayNow()!, size = (way.size + way.grows) * knobOf(weapon).big; return Math.min(1.2, (weapon === 'ramhorn_bow' ? 0.95 : 0.8) + Math.max(0, size - 1.1) * 0.8); };
/** The way that is on, or null for today's. */
export const wayNow = (): Way | null => (BOW_WAY.now === 'today' ? null : WAYS[BOW_WAY.now]);
/** The Birch Bow is longer to begin with, and would dig into the ground. */
const SHORTER = 0.9;
/** How a bow looks with its string this far back: how big it is, how far its limbs bend for each part of the draw, and how far the string goes. */
export function bowLooks(weapon: WeaponName, pull: number): { size: number; bends: number; pulls: number } {
  const way = wayNow(), knob = knobOf(weapon);
  return way ? { size: (way.size + way.grows * clamp(pull)) * knob.big * (weapon === 'ramhorn_bow' ? SHORTER : 1), bends: way.bends * knob.bend, pulls: way.pulls } : { size: 1, bends: 1, pulls: 1 };
}

const smooth = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t, part = (ms: number, from: number, to: number) => smooth(clamp((ms - from) / (to - from)));
const hump = (t: number) => Math.sin(Math.PI * clamp(t)) ** 2;
/** There within two pictures, and back to rest without swinging past it. */
const jolt = (ms: number, settle: number) => (ms < 0 ? 0 : 1.5 * (1 - Math.exp(-ms / 24)) * Math.exp(-ms / settle));
/** The string is back this far already when a quick shot begins, so that the draw takes up all of the time between two shots. */
const CARRIED = 0.5;
/** After letting go: when the hand goes for the next arrow, when it has it, both in parts of the time that is left. */
const FETCH = 0.3, HAS = 0.62;
/** The long draw: they gather, heave, get stuck, heave once more, and strain. Each goes on where the last one stopped. */
export const HEAVES = { gathered: 0.17, first: 0.4, stuck: 0.5, second: 0.72 } as const;

/** Everything of a shot that the string decides, from 0 to 1 or a little more. effort: how hard the body works. */
interface Moment { pull: number; effort: number; gathers: number; strains: number; since: number; left: number; long: boolean }
function momentOf(weapon: WeaponName, move: number, ms: number, from: number): Moment {
  const goes = looseAt(weapon, move), left = moveIn(weapon, move).time - goes, long = goes > 200, since = ms - goes, way = wayNow()!, power = knobOf(weapon).power;
  if (since < 0) {
    const t = ms / goes;
    if (!long) { const k = 1 - (1 - clamp(ms / (goes * 0.92))) ** 1.8, pull = mix(from, 1, k); return { pull, effort: pull, gathers: 0, strains: 0, since, left, long }; }
    const { gathered, first, stuck, second } = HEAVES, one = part(t, gathered, first), slips = 0.06 * hump((t - first) / (stuck - first)), two = part(t, stuck, second), strains = part(t, second, 1), pull = mix(from * (1 - part(t, 0, gathered)), 0.62, one) - slips + 0.38 * two + 0.14 * strains;
    // Each heave takes the body along a moment before the string gives.
    return { pull, effort: clamp(pull) + 0.25 * hump((t - first * 0.9) / 0.2) + 0.2 * strains, gathers: hump(t / (gathered * 2)), strains, since, left, long };
  }
  const again = CARRIED * part(since / left, HAS, 1), rings = -way.springs * power * (long ? 1.25 : 1) * Math.exp(-since / 60) * Math.cos(since / 17);
  return { pull: again + rings * (1 - part(since / left, FETCH, HAS)), effort: Math.exp(-since / 40) * (long ? 1.2 : 1) + again, gathers: 0, strains: 0, since, left, long };
}
export const wayPull = (weapon: WeaponName, move: number, ms: number, from = 0) => momentOf(weapon, move, ms, from).pull;

const TURN = { on: 1.15, full: 1.4 } as const;
/** The whole figure at one moment. kick: how much of the release is in them just now. */
function posed(weapon: WeaponName, twist: number, elev: number, far: number, { effort, gathers, strains }: Moment, kick: number, ms: number): { stance: Stance; blade: Blade; more: More } {
  const way = wayNow()!, { weight, power, lean } = knobOf(weapon), k = kick * power, shakes = strains * weight * Math.sin(ms / 13);
  const stance: Stance = [twist, way.leans * lean * (-effort - 0.4 * strains + 1.5 * gathers + 0.9 * k), 0.8 + weight * way.sinks * (effort + 0.35 * strains + 1.2 * gathers) * (1 - clamp(k)), 1.1, 0, 0, 0.6, -0.1, 0];
  const give = Math.min(0.4, Math.max(-0.35, weight * way.squash * (0.75 * effort + 0.45 * strains + gathers) - way.pops * k));
  // The bow stays where it aims while the body goes down behind it.
  const lifts = ((stance[2] - 0.8) + 21 * give) / (9.1 * far);
  const aims = holding(twist, elev + lifts + 0.012 * shakes, far + way.whips * k - 0.12 * gathers);
  return {
    stance,
    more: { ...still, give, z: -way.kicks * k - 1.1 * weight * way.leans * 8 * effort, x: 0.12 * shakes, head: [0, 0.1 * weight * (effort * 0.6 + strains) + 0.2 * gathers - 0.16 * k, 0.07 * weight * effort] },
    blade: { ...aims, wrist: aims.wrist - lifts, fingers: 1, elbow: [0, 0.35] },
  };
}
/** Any higher, and the lower end of the drawn bow would come back into the ground. */
const HIGHEST = 0.62;
export function wayDrawing(weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade; more: More } {
  const m = momentOf(weapon, move, ms, clamp(fromBlade.pull ?? 0)), goes = looseAt(weapon, move), way = wayNow()!, { power } = knobOf(weapon), [high, far] = drawnAt(weapon, move), elev = Math.min(HIGHEST, high), hard = m.long ? 1.35 : 0.8;
  if (m.since < 0) {
    const comes = part(ms, 0, Math.min(goes * 0.9, 130)), all = posed(weapon, mix(from[0], TURN.full, comes), elev, far, m, 0, ms), blade = all.blade, lerp = (a: number, b: number) => mix(a, b, comes);
    return { ...all, blade: { ...blade, yaw: lerp(fromBlade.yaw, blade.yaw), elev: lerp(fromBlade.elev, blade.elev), far: lerp(fromBlade.far, blade.far), wrist: lerp(fromBlade.wrist, blade.wrist), roll: lerp(fromBlade.roll, blade.roll), pull: m.pull, fingers: Math.max(fromBlade.fingers ?? 0, part(ms, 0, Math.min(90, goes * 0.7))), glow: 0.22 * m.strains } };
  }
  const { since, left } = m, kick = jolt(since, m.long ? 95 : 60) * hard, back = part(since, 110, left), all = posed(weapon, mix(TURN.full, TURN.on, back), mix(elev, elev * 0.8, back), far, m, kick, ms);
  // The hand flies straight away from the string, down past the hip, and brings the next arrow in one curve over the shoulder.
  const gone = 1 - Math.exp(-(since + 6) / 24), again = part(since / left, FETCH, HAS), size = bowLooks(weapon, 1).size, held = (STRING.back + STRING.pull * way.pulls * (m.long ? 1.14 : 1)) * size, now = (STRING.back + STRING.pull * way.pulls * clamp(m.pull)) * bowLooks(weapon, m.pull).size;
  const flies = way.flings * power * hard * gone, hand = [mix(held + flies, now, again), mix(-0.45 * flies, 0, again) + 0.2 * hump(again), -0.35 * flies * (1 - again)] as const;
  return { ...all, blade: { ...all.blade, pull: m.pull, ...(again < 1 && { hand }), glow: 0.5 * Math.exp(-since / 45) * (m.long ? 1 : 0.4) } };
}
/** The Wooden Bow while its heavy arrow is held back. */
export function wayStraining(ms: number, much: number, from: Stance, fromBlade: Blade, t: number): { stance: Stance; blade: Blade; more: More } {
  const pull = Math.max(clamp(fromBlade.pull ?? 0), part(ms, 40, 300)) + 0.14 * smooth(much), m: Moment = { pull, effort: clamp(pull) + 0.2 * much, gathers: hump(ms / 220) * 0.8, strains: 0.25 + 0.75 * much, since: -1, left: 1, long: true };
  const [elev, far] = drawnAt('willow_bow', 3), all = posed('willow_bow', mix(from[0], TURN.full, t), elev, far, m, 0, ms), { blade } = all, lerp = (a: number, b: number) => mix(a, b, t);
  return { ...all, blade: { ...blade, yaw: lerp(fromBlade.yaw, blade.yaw), elev: lerp(fromBlade.elev, blade.elev), far: lerp(fromBlade.far, blade.far), wrist: lerp(fromBlade.wrist, blade.wrist), roll: lerp(fromBlade.roll, blade.roll), pull, glow: 0.4 * much } };
}
