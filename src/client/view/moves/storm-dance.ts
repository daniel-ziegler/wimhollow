// The combo of the Silver Staff as one single movement: three slashes that go to and fro, each out of the wind-up that the one before has run into, and then a charge that lets go into a whole turn of the body, which strikes twice: as it sets off, and with one long sweep as it comes around.
// Every hit is made like that last sweep: hips and chest go first, the hands follow, the staff hangs back behind them and then whips through past the front. Where it runs out, it comes up over the shoulder in a loop and is drawn back already.
// All of it is one closed curve through the keys below: the last sweep runs on into the first slash of the next round. So nothing can stop where one swing ends and the next begins. Only the first slash out of standing still begins as a cut in features/combat.ts.
import { clamp } from '../../../rules/numbers';
import { tuned } from '../../tune';
import type { Blade, More } from '../../game';
import type { Stance } from '../features/combat';

/** A moment of a swing. */
export interface Moment { stance: Stance; blade: Blade; spin?: number; hop: number; more?: More | null }
type Moves = (ms: number) => Moment;
/** Where they are at a moment. go: which way the staff points, counted on over all turns, and spin: how far the whole body has turned, in radians, both seen from the way of the blow. hand: which way the arms reach, and far: how far. */
interface Key { at: number; go: number; spin: number; rise: number; hand: readonly [yaw: number, elev: number]; far: number; body: Stance; hop?: number; glow?: number; /** How far the hands have slid down to the end of the staff, in tiles. */ slide?: number }

const TURN = Math.PI * 2, mod = (a: number, n: number) => ((a % n) + n) % n;
/** When each swing begins on the one clock of the dance, in milliseconds. These are the `time`s in WEAPONS, added up. */
export const BEGINS = [0, 320, 660, 960, 1480] as const;
/** How long one round is, until the first slice begins again, and what has turned by then: both the body and the staff once, in the last turn. */
const ROUND = 2160, AROUND = { go: TURN, spin: TURN };
/** When the charge lets go, on the same clock. */
const RELEASE = 1290;
/** Drawn back for the last slice: low, turned away, with the crystal high behind the shoulder. */
export const WOUND = { yaw: -2.4, rise: 0.36, hand: [-1, 0.2], far: 1.2, body: [-1.45, 0.16, 7.6, -1.5, 0, 0, 0, 0, 0.3] } as const satisfies { yaw: number; body: Stance; rise: number; hand: readonly [number, number]; far: number };
/** What the body, the arms and the grip do. How the staff itself turns is in BLOWS below.
 * Before each blow the body has drawn away, and then it goes ahead of the staff and through with it, with one foot after the other. */
const DANCE: readonly Omit<Key, 'go'>[] = [
  // From their left down to the right.
  { at: 95, spin: 0, rise: 0.8, hand: [0.95, 0.5], far: 1.8, body: [1.3, -0.1, 1.2, 1, 0, 0, 0, 0], slide: 0.1 },
  { at: 140, spin: 0, rise: 0.4, hand: [0.45, 0.15], far: 1.9, body: [0.35, 0.1, 3, 0, 0, 0, 0, 0] },
  { at: 185, spin: 0, rise: -0.08, hand: [-0.35, -0.12], far: 2.3, body: [-0.6, 0.26, 4.4, -1.4, 0, 0, 0, 0, 0.12], slide: 0.3 },
  { at: 265, spin: 0, rise: 0.02, hand: [-0.95, 0], far: 2.2, body: [-1.05, 0.2, 3.8, -1.5, 0, 0, 0, 0, 0.1], slide: 0.3 },
  // Up over that shoulder, and back down across.
  { at: 435, spin: 0, rise: 1.1, hand: [-1, 0.6], far: 1.8, body: [-1.35, -0.12, 1, -1, 0, 0, 0, 0], slide: 0.12 },
  { at: 478, spin: 0, rise: 0.6, hand: [-0.45, 0.15], far: 1.9, body: [-0.35, 0.1, 3.2, 0.2, 0, 0, 0, 0] },
  { at: 520, spin: 0, rise: -0.12, hand: [0.35, -0.14], far: 2.35, body: [0.65, 0.34, 5.2, 1.7, 0, 0, 0, 0, 0.2], slide: 0.36 },
  { at: 605, spin: 0, rise: 0.02, hand: [0.95, 0.02], far: 2.2, body: [1.1, 0.26, 4.4, 1.7, 0, 0, 0, 0, 0.12], slide: 0.34 },
  // The third is the biggest of them. They rise with it, high over the other shoulder, and throw all of it down across into the charge.
  { at: 795, spin: 0, rise: 1.25, hand: [0.95, 0.9], far: 1.95, body: [1.45, -0.22, 0, 1.1, 0, 0, 0, 0], hop: 1, glow: 0.15, slide: 0.14 },
  { at: 842, spin: 0, rise: 0.75, hand: [0.45, 0.5], far: 2.05, body: [0.5, 0, 1.6, 0.2, 0, 0, 0, 0], hop: 3, glow: 0.25 },
  { at: 885, spin: 0, rise: -0.18, hand: [-0.35, -0.16], far: 2.45, body: [-0.65, 0.42, 6.6, -1.9, 0, 0, 0, 0, 0.35], glow: 0.4, slide: 0.44 },
  { at: 970, spin: 0, rise: -0.06, hand: [-0.95, -0.1], far: 2.25, body: [-1.15, 0.34, 6.4, -1.8, 0, 0, 0, 0, 0.32], glow: 0.5, slide: 0.4 },
  { at: 1110, spin: 0, rise: 0.25, hand: [-1.05, 0.12], far: 1.45, body: [-1.4, 0.2, 6.8, -1.6, 0, 0, 0, 0, 0.28], glow: 0.65, slide: 0.1 },
  { at: 1230, spin: 0, rise: 0.38, hand: [-1.05, 0.22], far: 1.25, body: [-1.55, 0.14, 7.8, -1.7, 0, 0, 0, 0, 0.32], glow: 0.9 },
  { at: RELEASE, spin: 0.2, rise: WOUND.rise, hand: WOUND.hand, far: WOUND.far, body: WOUND.body, glow: 1 },
  // It lets go, hips first, and the staff snaps through past the front. There it stays, while the feet step around and the body goes on turning away from it.
  // On the way the hands slide down to its end, so that it reaches out long when they have wound up far enough and it is whipped all the way around for the last blow.
  { at: 1335, spin: 0.55, rise: 0.16, hand: [-0.95, 0.08], far: 1.35, body: [-1, 0.26, 7, -0.6, 0, 0, 0, 0, 0.32], glow: 0.9 },
  { at: BEGINS[3] + 420, spin: 1.1, rise: -0.08, hand: [-0.1, -0.12], far: 2.5, body: [-0.1, 0.38, 6, 1.7, 0, 0, 0, 0, 0.36], glow: 0.7, slide: 0.3 },
  { at: 1440, spin: 1.6, rise: -0.02, hand: [0.75, -0.02], far: 2.5, body: [0.4, 0.3, 5, 0.6, 0, 0, 0, 0, 0.26], glow: 0.6, slide: 0.3 },
  { at: 1545, spin: 2.6, rise: 0.1, hand: [-0.35, 0.08], far: 1.55, body: [0.05, 0.2, 5, -1.4, 0, 0, 0, 0, 0.2], hop: 1, glow: 0.8, slide: 0.28 },
  { at: 1650, spin: 3.8, rise: 0.26, hand: [-0.85, 0.2], far: 1.5, body: [-0.5, 0.16, 6, 1, 0, 0, 0, 0, 0.22], hop: 2.5, glow: 1, slide: 0.36 },
  { at: 1725, spin: 4.75, rise: 0.22, hand: [-0.95, 0.12], far: 1.6, body: [-0.6, 0.24, 7, -0.6, 0, 0, 0, 0, 0.3], glow: 1, slide: 0.4 },
  { at: BEGINS[4] + 310, spin: 5.66, rise: -0.1, hand: [0.1, -0.16], far: 2, body: [0.6, 0.42, 7.4, 2.1, 0, 0, 0, 0, 0.45], glow: 1, slide: 0.44 },
  { at: 1860, spin: 6.1, rise: -0.08, hand: [0.65, -0.18], far: 2, body: [1.05, 0.38, 7.4, 2.1, 0, 0, 0, 0, 0.45], glow: 0.7, slide: 0.43 },
  // It isn't caught there. It runs out behind them and comes up over the shoulder, and from there it goes down into the first slash of the next round.
  { at: 1955, spin: TURN, rise: 0.01, hand: [1.05, 0], far: 2, body: [1.3, 0.24, 5, 1.6, 0, 0, 0, 0, 0.22], glow: 0.3, slide: 0.32 },
  { at: 2045, spin: TURN, rise: 0.7, hand: [1.03, 0.36], far: 1.88, body: [1.32, 0.06, 2.8, 1.2, 0, 0, 0, 0, 0.05], slide: 0.2 },
  { at: 2120, spin: TURN, rise: 1.28, hand: [1, 0.6], far: 1.8, body: [1.2, -0.02, 1.8, 1, 0, 0, 0, 0], slide: 0.1 },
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
/** The tip has to go around a bend in an arc, also where the staff hangs back while the body turns around under it. So each number is taken together with those shortly before and after it. In milliseconds: for the three slashes, and for the whole turn, which goes wider. */
const EVEN = { rise: [26, 75], hand: [30, 95], body: [27, 50] } as const;
const evenOf = (i: number, at: number) => { const [tight, wide] = i === 2 ? EVEN.rise : i === 3 || i === 4 || i === 5 ? EVEN.hand : EVEN.body, t = clamp((at - 1410) / 100) * clamp((1960 - at) / 100); return tight + (wide - tight) * t * t * (3 - 2 * t); };
/** One whole round in steps of STEP milliseconds, from the first key. */
const STEP = 4, STEPS = ROUND / STEP;
const SMOOTH: readonly number[][] = (() => {
  const raw = Array.from({ length: STEPS }, (_, k) => keyed(DANCE[0]!.at + k * STEP));
  return raw.map((all, k) => all.map((_, i) => { const wide = evenOf(i, DANCE[0]!.at + k * STEP) / STEP, far = Math.ceil(wide * 3); let sum = 0, weight = 0; for (let d = -far; d <= far; d++) { const w = Math.exp(-0.5 * (d / wide) ** 2), at = k + d; sum += (raw[mod(at, STEPS)]![i]! + (i === 1 ? Math.floor(at / STEPS) * AROUND.spin : 0)) * w; weight += w; } return sum / weight; }));
})();
const smoothOf = (k: number, i: number) => SMOOTH[mod(k, STEPS)]![i]! + (i === 1 ? Math.floor(k / STEPS) * AROUND.spin : 0);
/** After the fourth blow the staff stays where it has run out, and only drifts on at this speed while the body turns, in radians a second. */
const TURNS = tuned('storm_staff', 'Rotation', { drifts: 1.2 }, { drifts: ['How fast the staff drifts on before the last whip', 0, 8] });
/** What it goes on with besides the blows: that drift, and what carries it on behind them after the last one, which begins under the whip. From when to when, how long it takes to get there and to stop again, in milliseconds, and how fast, in radians a second. */
const KEEPS_ON = [{ from: 1400, sets: 80, to: 1690, stops: 100, fast: 0 }, { from: 1690, sets: 80, to: 1810, stops: 260, fast: 7 }] as const;
/** Each blow: when it lands, and where the staff points then. rises: how long it speeds up before that, and falls: how long it slows down again after it, in milliseconds. It is fastest as it lands. How fast follows from how far it still has to go, so a longer fall lets it run out further. whips: it hangs back longer and goes through all the faster. */
const BLOWS = [
  { at: 185, go: 0, rises: 140, falls: 110, whips: true }, { at: 520, go: 0, rises: 130, falls: 110, whips: true }, { at: 885, go: 0, rises: 135, falls: 125, whips: true },
  { at: BEGINS[3] + 420, go: 0, rises: 125, falls: 80, whips: true }, { at: BEGINS[4] + 310, go: TURN, rises: 145, falls: 76, whips: false },
] as const;
/** Before each of the first four blows the staff goes on drawing back, slowly, and lets go into the whip. by: so far, in radians, and which way. from and to: when it begins and when all of it is let go. In milliseconds. */
const DRAWS = tuned('storm_staff', 'Winding up', { back: 0.45, last: 0.16 }, { back: ['How far the staff still draws back, radians', 0, 1.2], last: ['How late it lets go, as a part of the way', 0.05, 0.6] });
const DRAWN = [{ from: 1990 - ROUND, to: 185, by: 1 }, { from: 265, to: 520, by: -1 }, { from: 605, to: 885, by: 1 }, { from: 985, to: BEGINS[3] + 420, by: -0.7 }] as const;
const drawn = (t: number) => { let all = 0; for (const { from, to, by } of DRAWN) for (const at of [t, t - ROUND]) { const q = (at - from) / (to - from), lets = 1 - DRAWS.last * 2; if (q > 0 && q < 1) all += by * DRAWS.back * (q < lets ? (1 - Math.cos(Math.PI * q / lets)) / 2 : (1 + Math.cos(Math.PI * (q - lets) / (1 - lets))) / 2); } return all; };
/** How much of a swell of `long` milliseconds, from nothing to all, is through after t of them. */
const swell = (t: number, long: number, whips = false) => { const q = clamp(t / long), a = Math.PI * q; return long * (whips ? (30 * a - 45 * Math.sin(a) + 9 * Math.sin(2 * a) - Math.sin(3 * a)) / (96 * Math.PI) : q / 2 - Math.sin(a) / (2 * Math.PI)); };
const ebbs = (ms: number, long: number, whips = false) => (ms <= 0 ? 0 : swell(long, long, whips) - swell(long - Math.min(ms, long), long, whips));
/** How far it goes on by itself until a moment within a round. */
const keepsOn = (t: number, drifts: number) => KEEPS_ON.reduce((all, { from, sets, to, stops, fast }) => all + (fast / 1000 || drifts) * (swell(t - from, sets) + Math.max(0, Math.min(t, to) - from - sets) + ebbs(t - to, stops)), 0);
/** How far it has turned by a moment. How fast it gets for each blow follows from where it has to point then. */
let turned: { drifts: number; peaks: number[] } | null = null;
function goAt(at: number): number {
  const v = TURNS.drifts / 1000, first = BLOWS[0], rounds = Math.floor((at - first.at) / ROUND), t = at - rounds * ROUND, whole = keepsOn(ROUND, v);
  if (turned?.drifts !== v) {
    // What is left of the last swell runs on into the next round, so they are counted until that is even.
    let left = 0; const peaks: number[] = BLOWS.map(() => 0);
    for (let k = 0; k < 12 * BLOWS.length; k++) {
      const i = k % BLOWS.length, blow = BLOWS[i]!, was = i ? BLOWS[i - 1]! : { at: BLOWS.at(-1)!.at - ROUND, go: BLOWS.at(-1)!.go - AROUND.go }, by = i ? keepsOn(blow.at, v) - keepsOn(was.at, v) : whole - keepsOn(was.at + ROUND, v);
      left = (peaks[i] = (blow.go - was.go - left - by) / swell(blow.rises, blow.rises, blow.whips)) * swell(blow.falls, blow.falls, blow.whips);
    }
    turned = { drifts: v, peaks };
  }
  const { peaks } = turned;
  let go = rounds * AROUND.go + first.go + keepsOn(Math.min(t, ROUND), v) + peaks[0]! * (ebbs(t - first.at, first.falls, first.whips) + swell(t - ROUND - first.at + first.rises, first.rises, first.whips));
  for (let i = 1; i < BLOWS.length; i++) { const blow = BLOWS[i]!; go += peaks[i]! * (swell(t - blow.at + blow.rises, blow.rises, blow.whips) + ebbs(t - blow.at, blow.falls, blow.whips)); }
  return go + drawn(t);
}
/** Where they are at any moment, counted on over all rounds. */
function dancing(at: number): number[] {
  const k = (at - DANCE[0]!.at) / STEP, a = Math.floor(k), t = k - a, slope = (j: number, i: number) => (smoothOf(j + 1, i) - smoothOf(j - 1, i)) / 2 / STEP;
  return SMOOTH[0]!.map((_, i) => (i ? curve(smoothOf(a, i), smoothOf(a + 1, i), slope(a, i), slope(a + 1, i), STEP, t) : goAt(at)));
}
/** Where they run out if no other swing follows, and how long that takes: into the way it is held between two fights. From their left side it has to cross in front of them. lifts: so far it stands up on that way, in radians, so that it passes in front of the robe and not through it. */
const RESTS: Pick<Key, 'hand' | 'far' | 'rise' | 'slide' | 'body'> = { hand: [0.3, -0.3], far: 1.25, rise: 0.5, slide: 0.35, body: [-0.2, 0.08, 1.2, 0.6, 0, 0, 0, 0] }, ACROSS = -1.15;
const OUT: readonly (Omit<Key, 'at'> & { long: number; lifts: number })[] = [
  { ...RESTS, long: 420, go: ACROSS, spin: 0, lifts: 0 },
  { ...RESTS, long: 520, go: ACROSS, spin: 0, lifts: 1 },
  { ...RESTS, long: 460, go: ACROSS, spin: 0, lifts: 0 },
  { ...RESTS, long: 520, go: TURN + ACROSS, spin: TURN, lifts: 1 },
  { ...RESTS, long: 560, go: TURN + ACROSS, spin: TURN, lifts: 1 },
];
const ENDS = OUT.map(numbersOf);
function runningOut(move: number, ms: number): number[] {
  const at = BEGINS[move + 1] ?? ROUND, a = dancing(at), b = dancing(at - 2), { long, lifts } = OUT[move]!, q = clamp(ms / long), up = lifts * Math.sin(Math.PI * q ** 1.3) ** 2;
  return a.map((v, i) => { const to = ENDS[move]![i]!, speed = (v - b[i]!) / 2, most = Math.abs(to - v) * 3 / long; return curve(v, to, Math.max(-most, Math.min(most, speed)), 0, long, q) + (i === 2 ? up : 0); });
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

/** One swing of the combo, from 0 to 4. was: where they are as it begins, and before: the swing that they come from, with how far into that they are, if they are still in it. slice: the first slice, by its cut. */
export function stormDance(move: number, was: Moment, before: { moves: Moves; ms: number; move: number } | null, slice: Moves): Moves {
  const begins = BEGINS[move]!, ends = (BEGINS[move + 1] ?? ROUND) - begins;
  const plain = (ms: number) => (ms > ends ? runningOut(move, ms - ends) : dancing(begins + ms));
  if (!move && !(before?.move === 4 && before.ms < ROUND - BEGINS[4] + GOES_ROUND)) return ms => {
    if (ms >= CUTS_IN.to) return momentOf(plain(ms));
    const cut = slice(ms), q = clamp((ms - CUTS_IN.from) / (CUTS_IN.to - CUTS_IN.from));
    if (!q) return cut;
    const a = numbersIn(cut), t = q * q * q * (q * (6 * q - 15) + 10); return momentOf(plain(ms).map((v, i) => a[i]! + (v - a[i]!) * t));
  };
  // What is still missing on the way into the dance, and how fast that changes. It fades away, so that neither the place nor the speed ever jumps.
  const start = plain(0), here = numbersIn(before ? before.moves(before.ms) : was), then = before && numbersIn(before.moves(before.ms - 2)), next = plain(2);
  const off = start.map((v, i) => {
    const gap = here[i]! - v;
    // Whole turns don't count.
    return i < 2 ? gap - Math.round(gap / TURN) * TURN : gap;
  }), drift = start.map((v, i) => (then ? (here[i]! - then[i]!) / 2 : 0) - (next[i]! - v) / 2);
  const goes: Moves = ms => {
    // The trail reaches back into the swing before.
    if (ms < 0 && before) return before.moves(before.ms + ms);
    const q = clamp(Math.max(0, ms) / JOINS), all = plain(Math.max(0, ms)), is = q < 1 ? all.map((v, i) => v + curve(off[i]!, 0, drift[i]!, 0, JOINS, q)) : all;
    return momentOf(is);
  };
  return goes;
}
/** How long before and after each blow lands the staff really cuts, in milliseconds. Only then it leaves a trail. In between it is drawn back in loops, and a trail there only looks messy. */
const CUTS = [[35, 45], [45, 40], [50, 50], [50, 40], [85, 45]] as const;
/** Between which moments a swing leaves a trail: only from the start to the end of its real slash. The right click has none of this. */
export const trailOf = (move: number): { from: number; for: number } | null => { const cut = CUTS[move]; return cut ? { from: BLOWS[move]!.at - BEGINS[move]! - cut[0], for: cut[0] + cut[1] } : null; };
/** How far they have wound up for the last slice, from 0 to 1. It grows all through the whirl, and is over when they stop on the way. */
export const windingUp = (move: number, ms: number) => (move === 4 ? (ms < 270 ? clamp((ms + 50) / 320) : 0) : move < 2 || ms >= Math.min(RELEASE, BEGINS[move + 1]!) - BEGINS[move]! ? 0 : clamp((BEGINS[move]! + ms - 890) / (RELEASE - 890)));
