// What the three supporters (drizzlepot.ts, sipcap.ts, coddlehen.ts) have in common: they stay behind their friends, back away from whoever comes close, and a blow stops
// whatever they are casting. From Elite on it takes three, and they get out of reach with one quick leap, because otherwise nobody would ever have to go after them.
import type { Player } from '../../world';
import type { Imp, ImpState } from '../imps';
import type { Kind, KindStep } from './kind';
import { isFrom } from './ranks';

/** Distances are in tiles, times in milliseconds. */
export const SHY = {
  /** It backs away from whoever is nearer than `near`, for `runs` at most, and then catches its breath for `breath`. */
  near: 3, runs: 1200, breath: 1500,
  /** So many blows stop what it casts, from Elite on. Below that, one does. */
  grip: 3,
  /** The leap of the higher ones: how far, how long it takes, how near someone has to be, and from one to the next. */
  leap: 4.6, takes: 420, from: 2.3, again: 6500,
};
const CASTS: ReadonlySet<ImpState> = new Set(['swell', 'toot', 'wind']);

/** What a supporter's numbers share. */
export const SHY_KIND = {
  radius: 0.36, target: 0.6, stroll: 0.9, sight: 0, lose: 12, roam: 12, sprout: 750, range: 0, wind: 650, lock: 200, pounce: 260, leap: 0, tired: 900, bite: 0, damage: 0,
  hurt: 480, dead: 700, temper: Infinity, madPush: 2, killPush: 7, together: 1, tufts: true, forest: null,
  struck: (imp, _angle, was) => {
    if (!CASTS.has(was) || !isFrom('elite', imp.rank)) return null;
    imp.memory.grip = (imp.memory.grip ?? 0) + 1;
    return imp.memory.grip < SHY.grip ? true : null;
  },
} satisfies Partial<Kind>;

/** Begins to cast. Whatever it was hit before doesn't count any more. */
export function cast(imp: Imp, state: ImpState, set: KindStep['set']) { imp.memory.grip = 0; set(state); }
/** Which way is clear, the nearest to `way`. */
const clearWay = (imp: Imp, { adventure: { land } }: KindStep, way: number, long: number) =>
  [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2].map(a => way + a).find(a => [0.6, 1.2, 1.8, long].every(d => land.isFree(imp.x + Math.sin(a) * d, imp.z + Math.cos(a) * d)));
/** Keeps its distance from someone. leaps: whether a higher one of this kind gets away with a leap. Returns true when that was its step. */
export function keepsBack(imp: Imp, who: Player, step: KindStep, leaps: boolean): boolean {
  const { memory } = imp, { now } = step.adventure, gap = step.far(who), away = step.to(who) + Math.PI;
  if (leaps && isFrom('elite', imp.rank) && gap < SHY.from && now >= (memory.leapt ?? 0)) {
    const way = clearWay(imp, step, away, SHY.leap);
    if (way !== undefined) { memory.leapt = now + SHY.again; memory.ran = 0; imp.dir = way; step.set('scoot'); return true; }
  }
  if (gap >= SHY.near) { memory.ran = Math.max(0, (memory.ran ?? 0) - 25); return false; }
  memory.ran = (memory.ran ?? 0) + 50;
  if (memory.ran >= SHY.runs) { memory.ran = 0; memory.rest = SHY.breath; step.set('tired'); return true; }
  const way = clearWay(imp, step, away, 1.8) ?? away;
  step.turn(way, 14); step.go(3.1, way);
  return true;
}
/** The states that all three do in the same way. */
export function rests(imp: Imp, { t, slow, set, who, turn, to }: KindStep): boolean {
  if (imp.state === 'scoot') {
    const speed = SHY.leap / (SHY.takes / 1000);
    imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed; imp.facing = imp.dir;
    if (t >= SHY.takes) { imp.vx *= 0.2; imp.vz *= 0.2; set('chase'); }
    return true;
  }
  if (imp.state !== 'tired') return false;
  slow(9); if (who) turn(to(who), 5);
  if (t >= (imp.memory.rest ?? 700)) set('chase');
  return true;
}
