// The combo of the Silver Storm Staff as one single movement: the first slice runs on into a slash forward, the staff goes up from there and twirls once over the head, where first the crystal and then the back end strikes, and that twirl winds up and lets go into the last slice, where the whole body turns.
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
export const BEGINS = [0, 320, 660, 960, 1250] as const;
/** When the first slice is through, and when the charge lets go. */
const SLICED = 245;
export const RELEASE = 125;
/** Drawn back for the last slice: low, turned away, with the crystal high behind the shoulder. */
export const WOUND = { yaw: -2.4, rise: 0.36, hand: [-1, 0.2], far: 1.2, body: [-1.45, 0.16, 7.6, -1.5, 0, 0, 0, 0, 0.3] } as const satisfies { yaw: number; body: Stance; rise: number; hand: readonly [number, number]; far: number };
/** The blows land as the staff comes past the front: the slash after one whole turn, the twirl over the head after two, and half a turn later its back end.
 * Before each, the staff hangs back while the body draws away and then goes ahead of it. Then it whips all the way through in 60 milliseconds, many times as fast, and runs out behind the enemy. The body doesn't turn with it, it saves that for the last slice. */
const DANCE: readonly Key[] = [
  { at: SLICED, go: 1.6, spin: 0, rise: -0.06, hand: [0.6, -0.2], far: 1.45, body: [0.75, 0.16, 2.6, 1, 0, 0, 0, 0] },
  { at: 320, go: 2.5, spin: 0, rise: 0.3, hand: [0.6, 1.05], far: 2.35, body: [0.5, 0.06, 2, 0.4, 0, 0, 0, 0] },
  { at: 400, go: 3, spin: 0, rise: 0.38, hand: [0.1, 1.15], far: 2.2, body: [-0.75, -0.12, 1, -0.8, 0, 0, 0, 0] },
  { at: 460, go: 3.42, spin: 0, rise: 0.34, hand: [0.25, 1.05], far: 2.2, body: [0.1, -0.06, 1.8, 0.3, 0, 0, 0, 0] },
  { at: 520, go: TURN, spin: 0, rise: -0.14, hand: [1.05, -0.02], far: 2.2, body: [0.7, 0.32, 4.4, 1.7, 0, 0, 0, 0] },
  { at: 565, go: TURN + 1.25, spin: 0, rise: -0.05, hand: [0.75, 0.15], far: 2.3, body: [0.95, 0.24, 3.4, 1.2, 0, 0, 0, 0] },
  { at: 660, go: TURN + 1.75, spin: 0, rise: 0.15, hand: [0.5, 1.1], far: 2.6, body: [0.5, 0.02, 1.4, 0.4, 0, 0, 0, 0] },
  { at: 760, go: TURN + 2.15, spin: 0, rise: 0.3, hand: [0.4, 1.35], far: 2.85, body: [-0.8, -0.2, 0.2, -0.9, 0, 0, 0, 0], glow: 0.15 },
  { at: 825, go: TURN + 2.65, spin: 0, rise: 0.26, hand: [0.38, 1.34], far: 2.85, body: [0.1, -0.1, 1.4, 0.2, 0, 0, 0, 0], glow: 0.25 },
  { at: 885, go: 2 * TURN, spin: 0, rise: -0.3, hand: [0.35, 1.15], far: 2.85, body: [0.7, 0.34, 5, 1.9, 0, 0, 0, 0], glow: 0.4 },
  { at: 930, go: 2 * TURN + 0.75, spin: 0, rise: 0, hand: [0.4, 1.25], far: 2.85, body: [0.8, 0.14, 3, 1, 0, 0, 0, 0], glow: 0.42 },
  { at: 1030, go: 2 * TURN + 0.95, spin: 0, rise: 0.1, hand: [0.4, 1.35], far: 2.9, body: [0.9, -0.12, 0.6, 0.9, 0, 0, 0, 0], glow: 0.5 },
  { at: 1090, go: 2 * TURN + 1.3, spin: 0, rise: 0.12, hand: [0.32, 1.34], far: 2.87, body: [0, -0.03, 1.6, 0, 0, 0, 0, 0], glow: 0.55 },
  { at: 1150, go: 2.5 * TURN, spin: 0, rise: 0.34, hand: [0.1, 1.2], far: 2.7, body: [-0.9, 0.32, 5, -1.7, 0, 0, 0, 0], glow: 0.7 },
  { at: 1195, go: 2.5 * TURN + 0.5, spin: 0, rise: 0.36, hand: [-0.15, 1], far: 2.4, body: [-1.1, 0.24, 5.2, -1.6, 0, 0, 0, 0, 0.1], glow: 0.75 },
  { at: 1290, go: 3 * TURN + WOUND.yaw - 0.12, spin: 0, rise: 0.36, hand: [-0.7, 0.6], far: 1.6, body: [-1.3, 0.12, 6.4, -1.5, 0, 0, 0, 0, 0.24], glow: 0.9 },
  { at: BEGINS[4] + RELEASE, go: 3 * TURN + WOUND.yaw, spin: 0, rise: WOUND.rise, hand: WOUND.hand, far: WOUND.far, body: WOUND.body, glow: 1 },
];
/** go and spin first, and then everything else. */
const numbersOf = ({ go, spin, rise, hand, far, body, hop = 0, glow = 0 }: Omit<Key, 'at'>) => [go, spin, rise, hand[0], hand[1], far, hop, glow, ...Array.from({ length: 9 }, (_, i) => body[i] ?? 0)];
const POINTS = DANCE.map(numbersOf);
/** How fast each number goes at each key, for a millisecond. It leaves the first slice as fast as that ends, and the staff still turns when it lets go. */
const SPEEDS = POINTS.map((point, k) => point.map((v, i) => {
  if (!k) return i ? 0 : 0.0205;
  if (k === POINTS.length - 1) return i ? 0 : 0.004;
  const before = (v - POINTS[k - 1]![i]!) / (DANCE[k]!.at - DANCE[k - 1]!.at), after = (POINTS[k + 1]![i]! - v) / (DANCE[k + 1]!.at - DANCE[k]!.at);
  // Never past a key where it turns back, and evenly through all others.
  if (before * after <= 0) return 0;
  const mean = (before + after) / 2, most = 3 * Math.min(Math.abs(before), Math.abs(after));
  return Math.sign(mean) * Math.min(Math.abs(mean), most);
}));
const curve = (a: number, b: number, sets: number, ends: number, long: number, q: number) => { const u = q * q, w = u * q; return (2 * w - 3 * u + 1) * a + (w - 2 * u + q) * sets * long + (3 * u - 2 * w) * b + (w - u) * ends * long; };
function keyed(at: number): number[] {
  const last = DANCE.length - 1, t = Math.max(DANCE[0]!.at, Math.min(DANCE[last]!.at, at)), k = Math.min(last - 1, Math.max(0, DANCE.findIndex(key => key.at > t) - 1) || (t >= DANCE[last]!.at ? last - 1 : 0)), long = DANCE[k + 1]!.at - DANCE[k]!.at, q = (t - DANCE[k]!.at) / long;
  return POINTS[k]!.map((v, i) => curve(v, POINTS[k + 1]![i]!, SPEEDS[k]![i]!, SPEEDS[k + 1]![i]!, long, q));
}
/** The tip has to go around a bend in an arc, also where the staff hangs back while the body turns around under it. So each number is taken together with those shortly before and after it: how the staff points only a little, or it wouldn't whip through as fast, and the arms and the body more. In milliseconds. */
const EVEN = { go: 11, rise: 30, hand: 30, body: 24 }, GRID = 3;
const evenOf = (i: number) => (i === 0 ? EVEN.go : i === 2 ? EVEN.rise : i === 3 || i === 4 || i === 5 ? EVEN.hand : EVEN.body);
/** The whole dance, at each step of GRID. It begins and ends exactly where it did, and as fast. */
const SMOOTH: readonly number[][] = (() => {
  const first = DANCE[0]!.at, last = DANCE.at(-1)!.at, many = Math.round((last - first) / GRID), step = (last - first) / many, raw = Array.from({ length: many + 1 }, (_, k) => keyed(first + k * step));
  // Past both ends it goes on as if turned around there.
  const at = (k: number, i: number) => (k < 0 ? 2 * raw[0]![i]! - raw[-k]![i]! : k > many ? 2 * raw[many]![i]! - raw[2 * many - k]![i]! : raw[k]![i]!);
  return raw.map((all, k) => all.map((_, i) => { const wide = evenOf(i) / step, far = Math.ceil(wide * 3); let sum = 0, weight = 0; for (let d = -far; d <= far; d++) { const w = Math.exp(-0.5 * (d / wide) ** 2); sum += at(k + d, i) * w; weight += w; } return sum / weight; }));
})();
function dancing(at: number): number[] {
  const first = DANCE[0]!.at, last = DANCE.at(-1)!.at, many = SMOOTH.length - 1, k = Math.max(0, Math.min(many - 1e-6, (at - first) / (last - first) * many)), a = Math.floor(k), t = k - a, step = (last - first) / many;
  const slope = (j: number, i: number) => (SMOOTH[Math.min(many, j + 1)]![i]! - SMOOTH[Math.max(0, j - 1)]![i]!) / (Math.min(many, j + 1) - Math.max(0, j - 1)) / step;
  return SMOOTH[a]!.map((v, i) => curve(v, SMOOTH[a + 1]![i]!, slope(a, i), slope(a + 1, i), step, t));
}
/** Where they run out if no other swing follows, and how long that takes. The staff goes on until it points to the front again. */
const OUT: readonly (Omit<Key, 'at'> & { long: number })[] = [
  { long: 260, go: 4.2, spin: 0, rise: 0.05, hand: [0.45, -0.2], far: 1.3, body: [0.4, 0.1, 1.8, 0.8, 0, 0, 0, 0] },
  { long: 420, go: 2 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.35], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 420, go: 3 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 460, go: 3 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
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

/** One swing of the combo, from 0 to 4. was: where they are as it begins, and before: the swing that they come from, with how far into that they are, if they are still in it. slice: the first and the last slice, by their cuts. */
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
    if (move === 4 && ms >= RELEASE) return slice(ms);
    const q = clamp(Math.max(0, ms) / JOINS), all = plain(Math.max(0, ms)), is = q < 1 ? all.map((v, i) => v + curve(off[i]!, 0, drift[i]!, 0, JOINS, q)) : all;
    return momentOf(is);
  };
}
/** Between which moments a swing leaves a trail. It runs on through the slash and the whirl, and right into the last slice. */
export const trailOf = (move: number): { from: number; for: number } => (move ? { from: -400, for: 400 + (move < 4 ? BEGINS[move + 1]! - BEGINS[move]! : RELEASE + 280) } : { from: 115, for: BEGINS[1] - 115 });
/** The same for the back end of the staff, which strikes only in the twirl. */
export const backTrailOf = (move: number): { from: number; for: number } | null => (move === 3 ? { from: 125, for: 130 } : null);
/** How far they have wound up for the last slice, from 0 to 1. It grows all through the whirl, and is over when they stop on the way. */
export const windingUp = (move: number, ms: number) => (move < 2 || ms >= (move === 4 ? RELEASE : BEGINS[move + 1]! - BEGINS[move]!) ? 0 : clamp((BEGINS[move]! + ms - 890) / (BEGINS[4] + RELEASE - 890)));
