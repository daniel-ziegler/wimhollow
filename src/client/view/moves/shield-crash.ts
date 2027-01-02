// The end of the Nightglass Shield's combo: the turn of the whole body and the huge bash that it runs out into. Both are one motion on one clock, which begins with the turn, so that nothing can stop between them.
// The turn hits everyone around, tightens and slows down, and while it still goes around they sink onto their back foot, lift the front one and wind up behind the shield. Then all of it goes off ahead.
// The shield is tipped up on the way and never rolls over: its `roll` stays at half a turn, and `elev` past a quarter turn shows its face to the front.
import { bodyOf, heldOf, PARTS, still, TURNS, type Body, type PartOf } from './body';
import type { Moment } from './dagger-dance';
import { through } from './whip';
import { WEAPONS } from '../../../rules/features/combat';

const { PI } = Math, ROUNDS = PI * 4;
type Part = PartOf | 'spin';
type Track = readonly (readonly [ms: number, at: number])[];
const ALL: readonly Part[] = [...PARTS, 'spin'], ROUND = new Set<Part>(TURNS);
/** Which moves of the combo these are. */
export const TURNING = WEAPONS.nightglass_shield.moves.length - 2, CRASHES = TURNING + 1;
const BEGINS = WEAPONS.nightglass_shield.moves[TURNING]!.time, LANDS = BEGINS + WEAPONS.nightglass_shield.moves[CRASHES]!.contact;

/** Where each part is at which moment since the turn began, with the shield coming from the right. The bash lands at LANDS. The angles of hand and shield are seen from the body's turn (`spin`), and all of them together only ever go on the same way around. */
const TRACKS: { readonly [P in Part]?: Track } = {
  spin: [[60, 1.1], [220, 7], [330, 11], [430, 12.2], [LANDS - 50, ROUNDS]],
  twist: [[110, 1], [220, -0.5], [330, -1.5], [430, -1.95], [LANDS - 62, -1.8], [LANDS - 4, 1.05], [LANDS + 80, 1.3], [LANDS + 400, 0.7]],
  armYaw: [[120, 0.9], [220, -0.6], [330, -2.3], [430, -2.68], [500, -2.25], [LANDS - 42, -1.65], [LANDS, 0.05], [LANDS + 70, 0.14], [LANDS + 400, 0.3]],
  armElev: [[120, 0.15], [330, 0.18], [430, 0.16], [LANDS - 50, 0.34], [LANDS, 0.34], [LANDS + 70, 0.58], [LANDS + 200, 0.56], [LANDS + 400, 0.2]],
  yaw: [[120, 0.9], [220, -0.6], [330, -2.15], [430, -2.75], [LANDS - 45, -3], [LANDS, -PI], [LANDS + 400, -2.9]],
  elev: [[120, 0.24], [330, 0.15], [430, 0.5], [500, 1.15], [LANDS - 35, 1.66], [LANDS, 1.72], [LANDS + 120, 1.7], [LANDS + 400, 1.5]],
  roll: [[60, PI], [LANDS + 400, PI]],
  far: [[120, 1.3], [220, 1.58], [330, 1.55], [430, 1.36], [LANDS - 50, 1.15], [LANDS, 2.15], [LANDS + 80, 2.24], [LANDS + 400, 1.3]],
  lean: [[120, 0.02], [220, 0.05], [330, -0.04], [LANDS - 60, -0.24], [LANDS, 0.54], [LANDS + 90, 0.56], [LANDS + 400, 0.24]],
  bend: [[220, 0.04], [LANDS - 60, -0.14], [LANDS, 0.16], [LANDS + 90, 0.16], [LANDS + 400, 0.06]],
  drop: [[120, 2.4], [220, 2.8], [330, 4.4], [450, 7.2], [LANDS - 42, 7.6], [LANDS, 4.8], [LANDS + 70, 6.2], [LANDS + 400, 3.6]],
  hop: [[40, 0], [180, 4.6], [320, 0], [LANDS - 40, 0], [LANDS - 16, 2.6], [LANDS + 14, 0], [LANDS + 60, 0]],
  side: [[220, -0.1], [430, -0.2], [LANDS - 50, -0.14], [LANDS, 0.08], [LANDS + 400, 0]],
  x: [[330, -0.6], [LANDS - 50, -1.8], [LANDS, 0], [LANDS + 400, 0]],
  z: [[220, 0], [330, -1.2], [LANDS - 50, -5.2], [LANDS, 5.2], [LANDS + 90, 7], [LANDS + 400, 2.6]],
  give: [[330, 0.02], [LANDS - 50, 0.16], [LANDS - 12, -0.14], [LANDS + 50, 0.08], [LANDS + 170, 0]],
  headLean: [[LANDS - 60, 0.12], [LANDS, -0.25], [LANDS + 400, -0.1]],
  freeYaw: [[120, 2.2], [330, 1.5], [460, 0.25], [LANDS - 50, 0.1], [LANDS, 2.3], [LANDS + 90, 2.6], [LANDS + 400, 1.6]],
  freeElev: [[220, 0.25], [LANDS - 50, 0.3], [LANDS, 0.1], [LANDS + 90, 0.35], [LANDS + 400, -0.3]],
  freeFar: [[220, 1.3], [LANDS - 50, 1.45], [LANDS, 1.25], [LANDS + 400, 1]],
  lx: [[220, 0.5], [LANDS, 1], [LANDS + 400, 0.6]], rx: [[220, -0.5], [LANDS, -1], [LANDS + 400, -0.6]],
  ly: [[400, 0], [LANDS - 75, 4], [LANDS - 22, 2.6], [LANDS, 0], [LANDS + 60, 0]],
  lz: [[220, 1.5], [330, 2.5], [LANDS - 70, 5.5], [LANDS, 8], [LANDS + 90, 7.6], [LANDS + 400, 3.4]],
  rz: [[220, -1.5], [330, -3.4], [450, -6], [LANDS, -7], [LANDS + 90, -5.5], [LANDS + 400, -3]],
  rturn: [[330, -0.3], [450, -0.8], [LANDS + 400, -0.3]],
};
/** From the other side it is the same in a mirror, but it is the same arm that holds it: across the chest it doesn't get as far back. */
const MIRRORED = new Set<Part>(['spin', 'twist', 'armYaw', 'yaw', 'side', 'x', 'headYaw', 'headSide']);
const ACROSS: { readonly [P in Part]?: Track } = {
  armYaw: [[120, -0.9], [220, 0.6], [330, 1.9], [430, 2.15], [500, 1.9], [LANDS - 42, 1.45], [LANDS, -0.05], [LANDS + 70, -0.14], [LANDS + 400, -0.3]],
  armElev: [[120, 0.15], [330, 0.25], [LANDS - 50, 0.5], [LANDS, 0.34], [LANDS + 70, 0.58], [LANDS + 200, 0.56], [LANDS + 400, 0.2]],
  freeYaw: [[120, 1.6], [330, 2], [LANDS - 50, 2.2], [LANDS, 1.1], [LANDS + 90, 0.9], [LANDS + 400, 1]],
};
const FEET: Partial<Record<Part, Part>> = { lx: 'rx', rx: 'lx', ly: 'ry', ry: 'ly', lz: 'rz', rz: 'lz', lturn: 'rturn', rturn: 'lturn' }, TURNED_OVER = new Set<Part>(['lx', 'rx', 'lturn', 'rturn']);
const turnedOver = (track: Track): Track => track.map(([ms, v]) => [ms, -v] as const);
const trackOf = (p: Part, other: boolean): Track => {
  if (!other) return TRACKS[p] ?? [];
  const track = ACROSS[p] ?? TRACKS[FEET[p] ?? p] ?? [];
  return ACROSS[p] || !(MIRRORED.has(p) || TURNED_OVER.has(p)) ? track : turnedOver(track);
};
/** How long they take to stand at ease after it, and how. */
const BACK = 260, WAITS: Body = { ...still(), lean: 0.06, drop: 1.8, lz: 1.6, rz: -1.6, far: 1.1, elev: 1.4, roll: PI, armElev: -0.05, freeYaw: 0.9, freeElev: -0.4 };
const atEase = (p: Part, last: number): number => (p === 'spin' || p === 'yaw' || p === 'armYaw' ? last : WAITS[p]);
/** All of them strain against it while it is drawn back furthest: so much, in radians. */
const STRAINS = 0.035;

type Was = Omit<Moment, 'hop'> & { hop?: number };
/** The turn, or the bash after it. other: it comes from the left. was: how they stood, and before: the swing before it, if that is still going. */
export function crashMoves(move: number, other: boolean, was: Was, before: { moves: (ms: number) => Was; ms: number; move: number } | null): (ms: number) => Moment {
  const way = other ? -1 : 1, crashes = move === CRASHES, turns = crashes && before?.move === TURNING, since = crashes ? BEGINS : 0, until = crashes ? Infinity : LANDS - 50;
  const flat = (m: Was): Record<Part, number> => ({ ...bodyOf({ stance: m.stance, blade: m.blade, more: m.more ?? null }), hop: m.hop ?? 0, spin: m.spin ?? 0 });
  const from = flat(was), a = before && flat(before.moves(Math.max(0, before.ms - 6))), b = before && flat(before.moves(Math.max(6, before.ms))), parts = {} as Record<Part, (ms: number) => number>;
  if (!from.free) { from.freeYaw = other ? 1.2 : 0.8; from.freeElev = -0.2; }
  for (const p of ALL) {
    const own = trackOf(p, other).filter(([ms]) => ms > since + 14 && ms <= until).map(([ms, v]) => [ms - since, v] as const), first = own[0]?.[1] ?? WAITS[p as PartOf] ?? 0;
    // Without the turn before it, the bash has none of its own.
    if (p === 'spin' && crashes && !turns) { parts[p] = () => 0; continue; }
    const start = p === 'spin' ? (turns ? from[p] : 0) : p === 'roll' || ROUND.has(p) ? from[p] + Math.round((first - from[p]) / (PI * 2)) * PI * 2 : from[p];
    const cap = p === 'spin' ? 0.05 : p === 'drop' || p === 'hop' || p === 'z' || p === 'lz' || p === 'rz' || p === 'ly' || p === 'ry' ? 0.06 : 0.02, sped = a && b && !(p === 'spin' && !turns) ? Math.max(-cap, Math.min(cap, (b[p] - a[p]) / 6)) : 0;
    const last = own.at(-1) ?? [0, start] as const;
    parts[p] = through([[0, start], ...own, [last[0] + BACK, p === 'spin' ? way * ROUNDS : atEase(p, last[1])]], sped);
  }
  return ms => {
    const at = Math.max(0, ms), out = {} as Record<Part, number>; for (const p of ALL) out[p] = parts[p](at);
    const q = (at + since - 400) / (LANDS - 40 - 400); if (q > 0 && q < 1) { const shake = STRAINS * q * Math.sin(at / 7.5); out.twist += shake; out.armElev += shake; out.side += shake * 0.5; }
    out.free = Math.min(1, Math.max(from.free, at / 90));
    return { ...heldOf(out as Body), hop: Math.max(0, out.hop), spin: out.spin };
  };
}
