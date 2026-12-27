// The combo of the Silver Storm Staff as one single movement: the first slice runs on into two turns of the whole body, those climb and wind up into a charge, and the charge lets go into the last slice.
// All of it is one curve through the keys below, so nothing can stop where one swing ends and the next begins. The first and the last slice themselves are cuts in features/combat.ts.
import { clamp } from '../../../rules/numbers';
import type { Blade } from '../../game';
import type { Stance } from '../features/combat';

/** A moment of a swing. */
export interface Moment { stance: Stance; blade: Blade; spin?: number; hop: number }
type Moves = (ms: number) => Moment;
/** Where they are at a moment. go: which way the staff points, counted on over all turns, and spin: how far the whole body has turned, in radians, both seen from the way of the blow. hand: which way the arms reach, and far: how far. */
interface Key { at: number; go: number; spin: number; rise: number; hand: readonly [yaw: number, elev: number]; far: number; body: Stance; hop?: number; glow?: number }

const TURN = Math.PI * 2;
/** When each swing begins on the one clock of the dance, in milliseconds. These are the `time`s in WEAPONS, added up. */
export const BEGINS = [0, 320, 650, 980] as const;
/** When the first slice is through, and when the charge lets go. */
const SLICED = 245;
export const RELEASE = 380;
/** Drawn back for the last slice: low, turned away, with the crystal high behind the shoulder. */
export const WOUND = { yaw: -2.4, rise: 0.36, hand: [-1, 0.2], far: 1.2, body: [-1.45, 0.16, 7.6, -1.5, 0, 0, 0, 0, 0.3] } as const satisfies { yaw: number; body: Stance; rise: number; hand: readonly [number, number]; far: number };
/** The blows land as the staff comes past the front: at one whole turn, and at two. */
const DANCE: readonly Key[] = [
  { at: SLICED, go: 1.6, spin: 0, rise: -0.06, hand: [0.6, -0.2], far: 1.45, body: [0.75, 0.16, 2.6, 1, 0, 0, 0, 0] },
  { at: 320, go: 2.85, spin: 0.6, rise: 0, hand: [0.7, -0.1], far: 1.4, body: [0.85, 0.14, 2.6, 0.5, 0, 0, 0, 0] },
  { at: 510, go: TURN, spin: 5.3, rise: -0.04, hand: [0.55, -0.12], far: 1.5, body: [0.45, 0.16, 2.8, 0.9, 0, 0, 0, 0] },
  { at: 650, go: 8.9, spin: 7.9, rise: 0.04, hand: [0.5, 0], far: 1.5, body: [0.45, 0.1, 1.6, -0.6, 0, 0, 0, 0] },
  { at: 865, go: 2 * TURN, spin: 11.5, rise: 0.02, hand: [0.45, 0.2], far: 1.5, body: [0.4, 0.06, 0, 0.8, 0, 0, 0, 0], hop: 1.5 },
  { at: 980, go: 14.4, spin: 12.45, rise: 0.12, hand: [0.4, 0.75], far: 1.6, body: [0.2, -0.04, 0, 0.2, 0, 0, 0, 0], glow: 0.05 },
  { at: 1110, go: 15.85, spin: 2 * TURN, rise: 0.3, hand: [-0.35, 0.65], far: 1.4, body: [-0.75, 0, 3.6, -0.8, 0, 0, 0, 0, 0.05], glow: 0.38 },
  { at: 1240, go: 2 * TURN + WOUND.yaw + TURN + 0.18, spin: 2 * TURN, rise: 0.34, hand: [-0.88, 0.26], far: 1.2, body: [-1.2, 0.1, 6.4, -1.3, 0, 0, 0, 0, 0.2], glow: 0.7 },
  { at: BEGINS[3] + RELEASE, go: 2 * TURN + WOUND.yaw + TURN, spin: 2 * TURN, rise: WOUND.rise, hand: WOUND.hand, far: WOUND.far, body: WOUND.body, glow: 1 },
];
/** go and spin first, and then everything else. */
const numbersOf = ({ go, spin, rise, hand, far, body, hop = 0, glow = 0 }: Omit<Key, 'at'>) => [go, spin, rise, hand[0], hand[1], far, hop, glow, ...Array.from({ length: 9 }, (_, i) => body[i] ?? 0)];
const POINTS = DANCE.map(numbersOf);
/** How fast each number goes at each key, for a millisecond. It leaves the first slice as fast as that ends, and is still when it lets go. */
const SPEEDS = POINTS.map((point, k) => point.map((v, i) => {
  if (!k) return i ? 0 : 0.0205;
  if (k === POINTS.length - 1) return 0;
  const before = (v - POINTS[k - 1]![i]!) / (DANCE[k]!.at - DANCE[k - 1]!.at), after = (POINTS[k + 1]![i]! - v) / (DANCE[k + 1]!.at - DANCE[k]!.at);
  // Never past a key where it turns back, and evenly through all others.
  if (before * after <= 0) return 0;
  const mean = (before + after) / 2, most = 3 * Math.min(Math.abs(before), Math.abs(after));
  return Math.sign(mean) * Math.min(Math.abs(mean), most);
}));
const curve = (a: number, b: number, sets: number, ends: number, long: number, q: number) => { const u = q * q, w = u * q; return (2 * w - 3 * u + 1) * a + (w - 2 * u + q) * sets * long + (3 * u - 2 * w) * b + (w - u) * ends * long; };
function dancing(at: number): number[] {
  const last = DANCE.length - 1, t = Math.max(DANCE[0]!.at, Math.min(DANCE[last]!.at, at)), k = Math.min(last - 1, Math.max(0, DANCE.findIndex(key => key.at > t) - 1) || (t >= DANCE[last]!.at ? last - 1 : 0)), long = DANCE[k + 1]!.at - DANCE[k]!.at, q = (t - DANCE[k]!.at) / long;
  return POINTS[k]!.map((v, i) => curve(v, POINTS[k + 1]![i]!, SPEEDS[k]![i]!, SPEEDS[k + 1]![i]!, long, q));
}
/** Where they run out if no other swing follows, and how long that takes. They turn on until they face the front again. */
const OUT: readonly (Omit<Key, 'at'> & { long: number })[] = [
  { long: 260, go: 4.2, spin: 0, rise: 0.05, hand: [0.45, -0.2], far: 1.3, body: [0.4, 0.1, 1.8, 0.8, 0, 0, 0, 0] },
  { long: 420, go: 2 * TURN - 0.35, spin: 2 * TURN, rise: 0.4, hand: [0.3, -0.35], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 420, go: 3 * TURN - 0.35, spin: 2 * TURN, rise: 0.4, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
];
const ENDS = OUT.map(numbersOf);
function runningOut(move: number, ms: number): number[] {
  const at = BEGINS[move + 1]!, a = dancing(at), b = dancing(at - 2), { long } = OUT[move]!, q = clamp(ms / long);
  return a.map((v, i) => { const to = ENDS[move]![i]!, speed = (v - b[i]!) / 2, most = Math.abs(to - v) * 3 / long; return curve(v, to, Math.max(-most, Math.min(most, speed)), 0, long, q); });
}
/** How long it takes to get from any other place into the dance, in milliseconds. */
const JOINS = 170;
const SPARK = '#cfeeff';
const momentOf = (n: readonly number[]): Moment => ({ stance: n.slice(8) as unknown as Stance, spin: n[1]!, hop: Math.max(0, n[6]!), blade: { yaw: n[0]! - n[1]!, elev: n[2]!, wrist: 0, roll: 0, far: n[5]!, hands: { yaw: n[3]!, elev: n[4]! }, glow: clamp(n[7]!), light: SPARK } });
const numbersIn = ({ stance, blade, spin = 0, hop }: Moment) => numbersOf({ go: blade.yaw + spin, spin, rise: blade.elev + blade.wrist, hand: [blade.hands?.yaw ?? blade.yaw, blade.hands?.elev ?? blade.elev], far: blade.far, body: stance, hop, glow: blade.glow ?? 0 });

/** One swing of the combo, from 0 to 3. was: where they are as it begins, and before: the swing that they come from, with how far into that they are, if they are still in it. slice: the first and the last slice, by their cuts. */
export function stormDance(move: number, was: Moment, before: { moves: Moves; ms: number } | null, slice: Moves): Moves {
  const begins = BEGINS[move]!, ends = (BEGINS[move + 1] ?? Infinity) - begins;
  const plain = (ms: number) => (ms > ends ? runningOut(move, ms - ends) : dancing(begins + ms));
  // What is still missing on the way into the dance, and how fast that changes. It fades away, so that neither the place nor the speed ever jumps.
  const start = move ? plain(0) : [], here = numbersIn(before ? before.moves(before.ms) : was), then = before && numbersIn(before.moves(before.ms - 2)), next = move ? plain(2) : [];
  const off = start.map((v, i) => {
    const gap = here[i]! - v;
    if (i === 1) return gap - Math.round(gap / TURN) * TURN;
    // The staff only ever goes on the same way, but for a little.
    return i ? gap : gap - Math.ceil((gap - 0.6) / TURN) * TURN;
  }), drift = start.map((v, i) => (then ? (here[i]! - then[i]!) / 2 : 0) - (next[i]! - v) / 2);
  return ms => {
    // The trail reaches back into the swing before.
    if (ms < 0 && before) return before.moves(before.ms + ms);
    if (!move) return ms < SLICED ? slice(ms) : momentOf(plain(ms));
    if (move === 3 && ms >= RELEASE) return slice(ms);
    const q = clamp(Math.max(0, ms) / JOINS), all = plain(Math.max(0, ms)), is = q < 1 ? all.map((v, i) => v + curve(off[i]!, 0, drift[i]!, 0, JOINS, q)) : all;
    // Wound up as far as it goes, it trembles until it is let go.
    if (move === 3) { const much = windingUp(ms) ** 3 * clamp((RELEASE - ms) / 40); is[0] = is[0]! + Math.sin(ms / 9) * 0.045 * much; is[8] = is[8]! + Math.sin(ms / 9 + 1) * 0.03 * much; }
    return momentOf(is);
  };
}
/** Between which moments a swing leaves a trail. It runs on through the turns, and before the last slice it fades away while they wind up. */
export const trailOf = (move: number, ms: number): { from: number; for: number } | null => (move === 0 ? { from: 115, for: BEGINS[1] - 115 } : move < 3 ? { from: -400, for: 400 + BEGINS[move + 1]! - BEGINS[move]! } : ms < RELEASE ? { from: -400, for: 400 } : null);
/** How far they have wound up for the last slice, from 0 to 1. */
export const windingUp = (ms: number) => (ms >= RELEASE ? 0 : clamp((ms + 40) / RELEASE));
