// The way with an animator's clips: what somebody who does this for a living made for another figure, read off and put on the explorer.
// Only the pace is ours, because the rules say when a blow lands: the wind-up is squeezed into the time before the slice, the slice takes as long as today's, and the end runs on as the animator made it.
import { CLIPS } from './clips-data';
import { ease, mixed, near, still, type Body } from './body';
import { clamp, mix } from '../../../rules/numbers';

const FPS = 30;
interface Played { clip: keyof typeof CLIPS; /** Where in the clip it is drawn back, and where its slice begins and ends, in milliseconds. */ back: number; slice: readonly [number, number]; /** How the edge lies on its way. */ roll: number; /** How fast its end goes on. */ after: number }
const PLAYED: readonly Played[] = [
  { clip: 'side', back: 60, slice: [195, 312], roll: 0, after: 0.8 },
  { clip: 'back', back: 190, slice: [340, 452], roll: 0.35, after: 0.8 },
  { clip: 'down', back: 60, slice: [530, 612], roll: 1.5, after: 0.8 },
];
/** How much bigger than for the animator's own figure everything goes, because the explorer is small on the screen. */
const BIGGER = { body: 1.15, feet: 0.8, arm: 1 };

const way = (x: number, y: number, z: number) => { const long = Math.hypot(x, y, z) || 1; return { yaw: Math.atan2(x, z), elev: Math.asin(Math.max(-1, Math.min(1, y / long))) }; };
/** The clip at a moment. Directions are mixed as directions, because their angles jump when a blade goes over the head. */
function read({ clip, roll }: Played, ms: number): Body {
  const all = CLIPS[clip], at = clamp(ms / 1000 * FPS / (all.length - 1)) * (all.length - 1), i = Math.min(all.length - 2, Math.floor(at)), a = all[i]!, b = all[i + 1]!, v = a.map((n, k) => mix(n, b[k]!, at - i)), n = (k: number) => v[k]!;
  const blade = way(n(9), n(10), n(11)), arm = way(n(12), n(13), n(14)), free = way(n(16), n(17), n(18)), { body, feet } = BIGGER;
  return { ...still(), twist: n(0) * body, lean: n(1) * body, drop: n(2), side: n(3) * body, x: n(4) * body, z: n(5) * 0.55, headYaw: n(6), headLean: n(7), headSide: n(8),
    ...blade, roll, armYaw: arm.yaw, armElev: arm.elev, far: Math.min(1.45, n(15)), freeYaw: free.yaw, freeElev: free.elev, freeFar: Math.min(1.25, n(19) * 0.85), free: 1,
    lx: n(20) * feet, ly: n(21) * feet, lz: n(22) * feet, rx: n(23) * feet, ry: n(24) * feet, rz: n(25) * feet };
}
/** Follows an angle through its turns, from the slice on: whatever is nearest to where it was. */
function unwound(played: Played, ms: number): Body {
  let last = read(played, played.slice[0]);
  const steps = Math.ceil(Math.abs(ms - played.slice[0]) / 12);
  for (let i = 1; i <= steps; i++) { const next = read(played, mix(played.slice[0], ms, i / steps)); for (const p of ['yaw', 'armYaw', 'freeYaw'] as const) next[p] += Math.round((last[p] - next[p]) / (2 * Math.PI)) * 2 * Math.PI; last = next; }
  return last;
}
export function clipAt(move: number, ms: number, from: Body, cut: { from: number; for: number }): Body {
  const played = PLAYED[move]!, { back, slice: [begins, ends], after } = played;
  if (ms >= cut.from) { const past = ms - cut.from - cut.for; return unwound(played, past < 0 ? mix(begins, ends, (ms - cut.from) / cut.for) : ends + past * after); }
  const to = unwound(played, mix(back, begins, ms / cut.from));
  return mixed(near(from, to), to, ease(ms / cut.from * 1.15));
}
