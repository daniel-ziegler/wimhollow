// The combo of the Silver Staff as one single movement: the first slice runs on into a slash forward, the staff goes up from there and twirls once over the head, where first the crystal and then the back end strikes, and that twirl winds up and lets go into a whole turn of the body, which strikes twice: as it sets off, and with one long sweep as it comes around.
// All of it is one closed curve through the keys below: the last sweep runs on around them into the first slice of the next round. So nothing can stop where one swing ends and the next begins. Only the first slice out of standing still begins as a cut in features/combat.ts.
import { clamp } from '../../../rules/numbers';
import { tuned } from '../../tune';
import type { Blade } from '../../game';
import type { Stance } from '../features/combat';

/** A moment of a swing. */
export interface Moment { stance: Stance; blade: Blade; spin?: number; hop: number }
type Moves = (ms: number) => Moment;
/** Where they are at a moment. go: which way the staff points, counted on over all turns, and spin: how far the whole body has turned, in radians, both seen from the way of the blow. hand: which way the arms reach, and far: how far. */
interface Key { at: number; go: number; spin: number; rise: number; hand: readonly [yaw: number, elev: number]; far: number; body: Stance; hop?: number; glow?: number; /** How far the hands have slid down to the end of the staff, in tiles. */ slide?: number }

const TURN = Math.PI * 2, mod = (a: number, n: number) => ((a % n) + n) % n;
/** When each swing begins on the one clock of the dance, in milliseconds. These are the `time`s in WEAPONS, added up. */
export const BEGINS = [0, 320, 660, 960, 1210, 1420] as const;
/** How long one round is, until the first slice begins again, and what has turned by then: the staff five times, and the body once. */
const ROUND = 2060, AROUND = { go: 5 * TURN, spin: TURN };
/** When the charge lets go. */
const RELEASE = 25;
/** Drawn back for the last slice: low, turned away, with the crystal high behind the shoulder. */
export const WOUND = { yaw: -2.4, rise: 0.36, hand: [-1, 0.2], far: 1.2, body: [-1.45, 0.16, 7.6, -1.5, 0, 0, 0, 0, 0.3] } as const satisfies { yaw: number; body: Stance; rise: number; hand: readonly [number, number]; far: number };
/** What the body, the arms and the grip do. How the staff itself turns is in TURNS below.
 * Before each blow the body draws away, and then it goes ahead of the staff. It doesn't turn with the first four, it saves that for the last two. */
const DANCE: readonly Omit<Key, 'go'>[] = [
  { at: 245, spin: 0, rise: -0.06, hand: [0.6, -0.2], far: 1.45, body: [0.75, 0.16, 2.6, 1, 0, 0, 0, 0] },
  { at: 320, spin: 0, rise: 0.3, hand: [0.6, 1.05], far: 2.35, body: [0.5, 0.06, 2, 0.4, 0, 0, 0, 0] },
  { at: 400, spin: 0, rise: 0.38, hand: [0.1, 1.15], far: 2.2, body: [-0.75, -0.12, 1, -0.8, 0, 0, 0, 0] },
  { at: 460, spin: 0, rise: 0.34, hand: [0.25, 1.05], far: 2.2, body: [0.1, -0.06, 1.8, 0.3, 0, 0, 0, 0] },
  { at: 520, spin: 0, rise: -0.14, hand: [1.05, -0.02], far: 2.2, body: [0.7, 0.32, 4.4, 1.7, 0, 0, 0, 0] },
  { at: 565, spin: 0, rise: -0.05, hand: [0.75, 0.15], far: 2.3, body: [0.95, 0.24, 3.4, 1.2, 0, 0, 0, 0] },
  { at: 660, spin: 0, rise: 0.15, hand: [0.5, 1.1], far: 2.6, body: [0.5, 0.02, 1.4, 0.4, 0, 0, 0, 0] },
  { at: 760, spin: 0, rise: 0.3, hand: [0.4, 1.35], far: 2.85, body: [-0.8, -0.2, 0.2, -0.9, 0, 0, 0, 0], glow: 0.15 },
  { at: 825, spin: 0, rise: 0.26, hand: [0.38, 1.34], far: 2.85, body: [0.1, -0.1, 1.4, 0.2, 0, 0, 0, 0], glow: 0.25 },
  { at: 885, spin: 0, rise: -0.3, hand: [0.35, 1.15], far: 2.85, body: [0.7, 0.34, 5, 1.9, 0, 0, 0, 0], glow: 0.4 },
  { at: 930, spin: 0, rise: 0, hand: [0.4, 1.25], far: 2.85, body: [0.8, 0.14, 3, 1, 0, 0, 0, 0], glow: 0.42 },
  { at: 980, spin: 0, rise: 0.1, hand: [0.4, 1.35], far: 2.9, body: [0.9, -0.12, 0.6, 0.9, 0, 0, 0, 0], glow: 0.5 },
  { at: 1035, spin: 0, rise: 0.12, hand: [0.32, 1.34], far: 2.87, body: [0, -0.03, 1.6, 0, 0, 0, 0, 0], glow: 0.55 },
  { at: 1110, spin: 0, rise: 0.34, hand: [0.1, 1.2], far: 2.7, body: [-0.9, 0.32, 5, -1.7, 0, 0, 0, 0], glow: 0.7 },
  { at: 1150, spin: 0, rise: 0.36, hand: [-0.15, 1], far: 2.4, body: [-1.1, 0.24, 5.2, -1.6, 0, 0, 0, 0, 0.1], glow: 0.75 },
  { at: 1195, spin: 0.1, rise: 0.36, hand: [-0.7, 0.6], far: 1.6, body: [-1.3, 0.12, 6.4, -1.5, 0, 0, 0, 0, 0.24], glow: 0.9 },
  { at: BEGINS[4] + RELEASE, spin: 0.3, rise: WOUND.rise, hand: WOUND.hand, far: WOUND.far, body: WOUND.body, glow: 1 },
  // It lets go, hips first, into one whole turn of the body that never slows down in the middle, with the feet stepping around. The staff strikes as they come past the front, runs out, and is dragged along behind them.
  // On the way the hands slide down to its end, so that it reaches out long when it is whipped all the way around for the last blow.
  { at: 1280, spin: 0.62, rise: 0.16, hand: [-0.95, 0.08], far: 1.35, body: [-1.05, 0.24, 7, -0.6, 0, 0, 0, 0, 0.3], glow: 0.9 },
  { at: 1330, spin: 1.15, rise: -0.08, hand: [-0.45, -0.08], far: 1.75, body: [-0.2, 0.34, 5.6, 1.6, 0, 0, 0, 0, 0.3], glow: 0.7, slide: 0.12 },
  { at: 1390, spin: 1.85, rise: -0.02, hand: [0.1, 0], far: 1.7, body: [0.3, 0.24, 4.4, 0.3, 0, 0, 0, 0, 0.2], glow: 0.6, slide: 0.18 },
  { at: 1480, spin: 2.95, rise: 0.12, hand: [-0.35, 0.1], far: 1.55, body: [0, 0.18, 4.8, -1.5, 0, 0, 0, 0, 0.2], hop: 1, glow: 0.8, slide: 0.28 },
  { at: 1565, spin: 3.95, rise: 0.26, hand: [-0.8, 0.2], far: 1.5, body: [-0.55, 0.16, 5.8, 1, 0, 0, 0, 0, 0.2], hop: 2.5, glow: 1, slide: 0.36 },
  { at: 1630, spin: 4.8, rise: 0.22, hand: [-0.95, 0.12], far: 1.6, body: [-0.6, 0.24, 7, -0.6, 0, 0, 0, 0, 0.3], glow: 1, slide: 0.4 },
  { at: BEGINS[5] + 270, spin: 5.66, rise: -0.1, hand: [0.1, -0.16], far: 2, body: [0.6, 0.42, 7.4, 2.1, 0, 0, 0, 0, 0.45], glow: 1, slide: 0.44 },
  { at: 1750, spin: 6.05, rise: -0.06, hand: [0.55, -0.18], far: 1.9, body: [0.95, 0.36, 7.4, 2, 0, 0, 0, 0, 0.45], glow: 0.6, slide: 0.42 },
  // It isn't caught there. It runs on around behind them, as the hands take it up over the shoulder, and comes down from there into the first slice of the next round.
  { at: 1870, spin: TURN, rise: 0.12, hand: [0.7, 0.3], far: 1.95, body: [0.85, 0.16, 4.2, 1.2, 0, 0, 0, 0, 0.15], glow: 0.2, slide: 0.28 },
  { at: 1990, spin: TURN, rise: 0.3, hand: [0.45, 0.8], far: 2.1, body: [0.1, 0, 1.8, 0.1, 0, 0, 0, 0], slide: 0.12 },
  { at: ROUND + 50, spin: TURN, rise: 0.34, hand: [0.05, 0.75], far: 2, body: [-0.75, -0.06, 1.4, -0.8, 0, 0, 0, 0], slide: 0.03 },
  { at: ROUND + 130, spin: TURN, rise: 0.12, hand: [0.1, 0.25], far: 1.75, body: [-0.2, 0.06, 2, 0, 0, 0, 0, 0] },
  { at: ROUND + 185, spin: TURN, rise: -0.04, hand: [0.4, -0.08], far: 1.55, body: [0.45, 0.16, 2.6, 0.8, 0, 0, 0, 0] },
];
/** go and spin first, and then everything else. */
const numbersOf = ({ go, spin, rise, hand, far, body, hop = 0, glow = 0, slide = 0 }: Omit<Key, 'at'>) => [go, spin, rise, hand[0], hand[1], far, hop, glow, ...Array.from({ length: 9 }, (_, i) => body[i] ?? 0), slide];
const POINTS = DANCE.map(key => numbersOf({ ...key, go: 0 }));
/** The same keys, counted on past the end and back before the beginning: it goes round and round. */
const timeOf = (k: number) => DANCE[mod(k, DANCE.length)]!.at + Math.floor(k / DANCE.length) * ROUND;
const pointOf = (k: number, i: number) => POINTS[mod(k, DANCE.length)]![i]! + (i === 1 ? Math.floor(k / DANCE.length) * AROUND.spin : 0);
/** How fast each number goes at each key, for a millisecond. */
const SPEEDS = POINTS.map((point, k) => point.map((v, i) => {
  const before = (v - pointOf(k - 1, i)) / (timeOf(k) - timeOf(k - 1)), after = (pointOf(k + 1, i) - v) / (timeOf(k + 1) - timeOf(k));
  // Never past a key where it turns back, and evenly through all others.
  if (before * after <= 0) return 0;
  const mean = (before + after) / 2, most = 3 * Math.min(Math.abs(before), Math.abs(after));
  return Math.sign(mean) * Math.min(Math.abs(mean), most);
}));
const curve = (a: number, b: number, sets: number, ends: number, long: number, q: number) => { const u = q * q, w = u * q; return (2 * w - 3 * u + 1) * a + (w - 2 * u + q) * sets * long + (3 * u - 2 * w) * b + (w - u) * ends * long; };
/** at: within one round from the first key. */
function keyed(at: number): number[] {
  const next = DANCE.findIndex(key => key.at > at), k = (next < 0 ? DANCE.length : next) - 1, long = timeOf(k + 1) - timeOf(k), q = (at - timeOf(k)) / long;
  return POINTS[k]!.map((v, i) => curve(v, pointOf(k + 1, i), SPEEDS[k]![i]!, SPEEDS[(k + 1) % DANCE.length]![i]!, long, q));
}
/** The tip has to go around a bend in an arc, also where the staff hangs back while the body turns around under it. So each number is taken together with those shortly before and after it. In milliseconds. */
const EVEN = { rise: 75, hand: 95, body: 50 };
const evenOf = (i: number) => (i === 2 ? EVEN.rise : i === 3 || i === 4 || i === 5 ? EVEN.hand : EVEN.body);
/** One whole round in steps of STEP milliseconds, from the first key. */
const STEP = 4, STEPS = ROUND / STEP;
const SMOOTH: readonly number[][] = (() => {
  const raw = Array.from({ length: STEPS }, (_, k) => keyed(DANCE[0]!.at + k * STEP));
  return raw.map((all, k) => all.map((_, i) => { const wide = evenOf(i) / STEP, far = Math.ceil(wide * 3); let sum = 0, weight = 0; for (let d = -far; d <= far; d++) { const w = Math.exp(-0.5 * (d / wide) ** 2), at = k + d; sum += (raw[mod(at, STEPS)]![i]! + (i === 1 ? Math.floor(at / STEPS) * AROUND.spin : 0)) * w; weight += w; } return sum / weight; }));
})();
const smoothOf = (k: number, i: number) => SMOOTH[mod(k, STEPS)]![i]! + (i === 1 ? Math.floor(k / STEPS) * AROUND.spin : 0);
/** The staff keeps turning at one steady speed through the whole combo, across all six swings. It's faster only for each blow: it speeds up as that comes, is fastest as it lands, and falls back to the steady speed, never below it.
 * steady: that speed, in radians a second. */
const TURNS = tuned('storm_staff', 'Rotation', { steady: 7 }, { steady: ['Steady speed between hits', 3, 8.5] });
/** Each blow: when it lands, and where the staff points then. The back end strikes in the fourth. rises: how long it speeds up before that, and falls: how long it slows down again after it. In milliseconds. */
const BLOWS = [
  { at: 185, go: 0, rises: 95, falls: 60 },
  { at: 520, go: TURN, rises: 85, falls: 35 }, { at: 885, go: 2 * TURN, rises: 85, falls: 25 }, { at: 1110, go: 2.5 * TURN, rises: 60, falls: 20 },
  { at: 1330, go: 3 * TURN, rises: 65, falls: 25 }, { at: BEGINS[5] + 270, go: 4 * TURN, rises: 135, falls: 60 },
] as const;
/** How much of a swell of `long` milliseconds, from nothing to all, is through after t of them. */
const swell = (t: number, long: number) => { const q = clamp(t / long); return long * (q / 2 - Math.sin(Math.PI * q) / (2 * Math.PI)); };
/** How far it has turned by a moment. How much faster it gets for each blow follows from where it has to point then. */
let turned: { steady: number; peaks: number[] } | null = null;
function goAt(at: number): number {
  const v = TURNS.steady / 1000, first = BLOWS[0], rounds = Math.floor((at - first.at) / ROUND), t = at - rounds * ROUND;
  if (turned?.steady !== v) {
    // What is left of the last swell runs on into the next round.
    let left = 0; const peaks: number[] = BLOWS.map(() => 0);
    for (let k = 0; k < 2 * BLOWS.length; k++) {
      const blow = BLOWS[k % BLOWS.length]!, was = k % BLOWS.length ? BLOWS[k % BLOWS.length - 1]! : { at: BLOWS.at(-1)!.at - ROUND, go: BLOWS.at(-1)!.go - AROUND.go };
      left = (peaks[k % BLOWS.length] = Math.max(0, (blow.go - was.go - left - v * (blow.at - was.at)) * 2 / blow.rises)) * blow.falls / 2;
    }
    turned = { steady: v, peaks };
  }
  const ebbs = (ms: number, long: number) => (ms <= 0 ? 0 : long / 2 - swell(long - Math.min(ms, long), long)), { peaks } = turned;
  let go = rounds * AROUND.go + first.go + v * (t - first.at) + peaks[0]! * (ebbs(t - first.at, first.falls) + swell(t - ROUND - first.at + first.rises, first.rises));
  for (let i = 1; i < BLOWS.length; i++) { const blow = BLOWS[i]!; go += peaks[i]! * (swell(t - blow.at + blow.rises, blow.rises) + ebbs(t - blow.at, blow.falls)); }
  return go;
}
/** Where they are at any moment, counted on over all rounds. */
function dancing(at: number): number[] {
  const k = (at - DANCE[0]!.at) / STEP, a = Math.floor(k), t = k - a, slope = (j: number, i: number) => (smoothOf(j + 1, i) - smoothOf(j - 1, i)) / 2 / STEP;
  return SMOOTH[0]!.map((_, i) => (i ? curve(smoothOf(a, i), smoothOf(a + 1, i), slope(a, i), slope(a + 1, i), STEP, t) : goAt(at)));
}
/** Where they run out if no other swing follows, and how long that takes. The staff goes on until it points to the front again. */
const OUT: readonly (Omit<Key, 'at'> & { long: number })[] = [
  { long: 260, go: 4.2, spin: 0, rise: 0.05, hand: [0.45, -0.2], far: 1.3, body: [0.4, 0.1, 1.8, 0.8, 0, 0, 0, 0] },
  { long: 420, go: 2 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.35], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 420, go: 3 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 460, go: 3 * TURN - 0.35, spin: 0, rise: 0.4, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 420, go: 4 * TURN - 0.35, spin: TURN, rise: 0.3, hand: [0.3, -0.3], far: 1.1, body: [-0.1, 0.1, 1.6, 0.7, 0, 0, 0, 0] },
  { long: 520, go: 5 * TURN - 0.45, spin: TURN, rise: 0.45, hand: [0.3, -0.3], far: 1.1, body: [-0.2, 0.08, 1.2, 0.6, 0, 0, 0, 0] },
];
const ENDS = OUT.map(numbersOf);
function runningOut(move: number, ms: number): number[] {
  const at = BEGINS[move + 1] ?? ROUND, a = dancing(at), b = dancing(at - 2), { long } = OUT[move]!, q = clamp(ms / long);
  return a.map((v, i) => { const to = ENDS[move]![i]!, speed = (v - b[i]!) / 2, most = Math.abs(to - v) * 3 / long; return curve(v, to, Math.max(-most, Math.min(most, speed)), 0, long, q); });
}
/** How long it takes to get from any other place into the dance, in milliseconds. */
const JOINS = 170;
const SPARK = '#cfeeff';
const momentOf = (n: readonly number[]): Moment => ({ stance: n.slice(8, 17) as unknown as Stance, spin: n[1]!, hop: Math.max(0, n[6]!), blade: { yaw: n[0]! - n[1]!, elev: n[2]!, wrist: 0, roll: 0, far: n[5]!, hands: { yaw: n[3]!, elev: n[4]! }, slide: n[17]!, glow: clamp(n[7]!), light: SPARK } });
const numbersIn = ({ stance, blade, spin = 0, hop }: Moment) => numbersOf({ go: blade.yaw + spin, spin, rise: blade.elev + blade.wrist, hand: [blade.hands?.yaw ?? blade.yaw, blade.hands?.elev ?? blade.elev], far: blade.far, body: stance, hop, glow: blade.glow ?? 0, slide: blade.slide ?? 0 });

/** Out of standing still, the first slice is a cut until it is this far, and part of the dance from there. */
const CUTS_IN = { from: 90, to: 230 };
/** How long after the last swing is over a press still goes on into the next round. Later, they draw back for it as from standing still. */
const GOES_ROUND = 150;
/** The first slices that went on from a round before. */
const again = new WeakSet<Moves>();

/** One swing of the combo, from 0 to 5. was: where they are as it begins, and before: the swing that they come from, with how far into that they are, if they are still in it. slice: the first slice, by its cut. */
export function stormDance(move: number, was: Moment, before: { moves: Moves; ms: number; move: number } | null, slice: Moves): Moves {
  const begins = BEGINS[move]!, ends = (BEGINS[move + 1] ?? ROUND) - begins;
  const plain = (ms: number) => (ms > ends ? runningOut(move, ms - ends) : dancing(begins + ms));
  if (!move && !(before?.move === 5 && before.ms < ROUND - BEGINS[5] + GOES_ROUND)) return ms => {
    if (ms >= CUTS_IN.to) return momentOf(plain(ms));
    const cut = slice(ms), q = clamp((ms - CUTS_IN.from) / (CUTS_IN.to - CUTS_IN.from));
    if (!q) return cut;
    const a = numbersIn(cut), t = q * q * q * (q * (6 * q - 15) + 10); return momentOf(plain(ms).map((v, i) => a[i]! + (v - a[i]!) * t));
  };
  // What is still missing on the way into the dance, and how fast that changes. It fades away, so that neither the place nor the speed ever jumps.
  const start = plain(0), here = numbersIn(before ? before.moves(before.ms) : was), then = before && numbersIn(before.moves(before.ms - 2)), next = plain(2);
  const off = start.map((v, i) => {
    const gap = here[i]! - v;
    if (i === 1) return gap - Math.round(gap / TURN) * TURN;
    // The staff only ever goes on the same way, but for a little.
    return i ? gap : gap - Math.ceil((gap - 0.6) / TURN) * TURN;
  }), drift = start.map((v, i) => (then ? (here[i]! - then[i]!) / 2 : 0) - (next[i]! - v) / 2);
  const goes: Moves = ms => {
    // The trail reaches back into the swing before.
    if (ms < 0 && before) return before.moves(before.ms + ms);
    const q = clamp(Math.max(0, ms) / JOINS), all = plain(Math.max(0, ms)), is = q < 1 ? all.map((v, i) => v + curve(off[i]!, 0, drift[i]!, 0, JOINS, q)) : all;
    return momentOf(is);
  };
  if (!move) again.add(goes);
  return goes;
}
/** Between which moments a swing leaves a trail. It runs on through all of them, and from one round into the next. Only the first slice out of standing still begins without one. */
export const trailOf = (move: number, moves: Moves): { from: number; for: number } => (move || again.has(moves) ? { from: -400, for: 400 + (BEGINS[move + 1] ?? ROUND) - BEGINS[move]! } : { from: 115, for: BEGINS[1] - 115 });
/** The same for the back end of the staff, which strikes only in the twirl. */
export const backTrailOf = (move: number): { from: number; for: number } | null => (move === 3 ? { from: 85, for: 130 } : null);
/** How far they have wound up for the last slice, from 0 to 1. It grows all through the whirl, and is over when they stop on the way. */
export const windingUp = (move: number, ms: number) => (move === 5 ? (ms < 230 ? clamp((ms + 50) / 280) : 0) : move < 2 || ms >= (move === 4 ? RELEASE : BEGINS[move + 1]! - BEGINS[move]!) ? 0 : clamp((BEGINS[move]! + ms - 890) / (BEGINS[4] + RELEASE - 890)));
