// Every kind of enemy that imps.ts runs. Add new ones at the end, because the browser gets the place in this list.
import type { ImpState } from '../imps';
import { BARKGUARD } from './barkguard';
import { BLAREBELL } from './blarebell';
import { BELLSTILT_KIND } from './bellstilt';
import { CUB } from './cub';
import { fierceOf, mostOf, sturdyOf } from './dread';
import { DRIZZLEPOT_KIND } from './drizzlepot';
import { FLEECER } from './fleecer';
import { PRISMHORN } from './prismhorn';
import { GLUEHIVE } from './gluehive';
import { GRUMPEAK } from './grumpeak';
import { HIVE } from './hive';
import { HUFFBALL } from './huffball';
import { IMP } from './imp';
import { NEW_BELLSTILT, NEW_IMP, NEW_TOTTER, NEW_WHIRL } from './lighter';
import type { Kind } from './kind';
import { MENDER_KIND } from './mender';
import { NEW_MENDER } from './new-mender';
import { MOLETAIN } from './moletain';
import { NETTER } from './netter';
import { OOMPAW } from './oompaw';
import { REMADE } from './remade';
import { HARDER } from './harder';
import { FORGET, grownBy, levelOfChampion, powerOf, THREAT } from './ranks';
import { shareOf, threatOf as threat } from './strength';
import { THISTLE_CUB } from './thistle-cub';
import { THISTLURK } from './thistlurk';
import { tempoOf } from './tells';
import { TOTTER } from './totter';
import { WHIRLIGILL } from './whirl';
import { WOOLGATHER } from './woolgather';

export type { Kind, KindStep } from './kind';
export { blowOf, fullHealth } from './strength';
export const IMP_KINDS = { imp: IMP, cub: CUB, hive: HIVE, totter: TOTTER, whirl: WHIRLIGILL, bellstilt: BELLSTILT_KIND, fleecer: FLEECER, oompaw: OOMPAW, moletain: MOLETAIN, netter: NETTER, thistlurk: THISTLURK, mender: MENDER_KIND, huffball: HUFFBALL, prismhorn: PRISMHORN, drizzlepot: DRIZZLEPOT_KIND, barkguard: BARKGUARD } as const satisfies Record<string, Kind>;
export type ImpKind = keyof typeof IMP_KINDS;
export const IMP_KIND_IDS = Object.keys(IMP_KINDS) as ImpKind[];
/** New versions that are being tried, see remade.ts. */
const NEWER: Partial<Record<ImpKind, Kind>> = { cub: THISTLE_CUB, fleecer: WOOLGATHER, hive: GLUEHIVE, oompaw: BLAREBELL, moletain: GRUMPEAK, imp: NEW_IMP, totter: NEW_TOTTER, whirl: NEW_WHIRL, bellstilt: NEW_BELLSTILT, mender: NEW_MENDER };
/** The numbers of a plain one: today's, or those of its new version while that is tried. */
export const plainOf = (kind: ImpKind): Kind => (REMADE.on && NEWER[kind]) || IMP_KINDS[kind];
/** Its numbers, with what its step on the ladder makes of them (ranks.ts). Health and damage are still the plain ones there: ask `fullHealth` and `blowOf`. */
export const kindOf = (imp: { readonly kind: ImpKind; readonly rank?: number; readonly form?: number }): Kind => {
  const own = imp.rank || HARDER.much ? ranked(imp.kind, imp.rank ?? 0) : plainOf(imp.kind), wide = imp.form === undefined ? 1 : own.bodyOf?.(imp.form) ?? 1;
  return wide === 1 ? own : sized(own, wide);
};
const bySize = new WeakMap<Kind, Map<number, Kind>>();
/** The same one, so many times as wide. */
function sized(own: Kind, wide: number): Kind {
  let all = bySize.get(own);
  if (!all) bySize.set(own, all = new Map());
  let made = all.get(wide);
  if (!made) all.set(wide, made = Object.create(own, { radius: { value: own.radius * wide }, target: { value: own.target * wide } }) as Kind);
  return made;
}
/** What it does before a blow lands. */
const WINDS: ReadonlySet<ImpState> = new Set(['wind', 'peek', 'bounce', 'crouch', 'snarl', 'brace', 'emerge']);
/** Whether it is about to attack. */
export const isWinding = (state: ImpState) => WINDS.has(state);
/** How fast time runs for one in its state: a higher tier winds up faster and rests for less long, and wind on it (`held`) slows both down. Both sides count with it, so that what people see fits what happens. */
export function paceOf(imp: { readonly kind: ImpKind; readonly rank?: number; readonly state: ImpState; readonly held?: number | undefined }): number {
  const { power, opens } = kindOf(imp), winds = WINDS.has(imp.state), held = winds || imp.state === 'tired' ? imp.held ?? 1 : 1, tempo = tempoOf(imp.kind);
  return (winds ? 1 / tempo.winds : imp.state === 'tired' ? 1 / tempo.rests : 1) * (!power ? 1 : winds ? power.haste : imp.state === 'tired' && !opens ? 1 / power.rest : 1) * held;
}
/** So many times as large as a Champion 1 of its kind, for its levels above that (`GROWS` in ranks.ts). Kinds that are big already grow less. */
export const largerOf = ({ kind, rank = 0 }: { readonly kind: ImpKind; readonly rank?: number }): number => grownBy(levelOfChampion(rank) - 1, shareOf(plainOf(kind).hp));
const known = new Map<string, Kind>();
FORGET.push(() => known.clear());
function ranked(id: ImpKind, rank: number): Kind {
  const key = `${id} ${rank}`, old = known.get(key);
  if (old) return old;
  const own = plainOf(id), power = powerOf(id, rank), size = (1 + (power.size - 1) * shareOf(own.hp)) * largerOf({ kind: id, rank }), made: Kind = {
    ...own, ...own.ofRank?.(rank), power: { ...power, size }, sturdy: sturdyOf(id, rank), fierce: fierceOf(id, rank), heavy: mostOf(id, rank), radius: own.radius * size, target: own.target * size, bite: own.bite * size * power.reach, range: own.range * power.reach, leap: own.leap * power.reach,
    speed: own.speed * power.speed, stroll: own.stroll * power.speed, sight: Math.max(own.sight, power.spots), lose: own.lose * power.chase, roam: own.roam * power.chase,
    hurt: own.hurt * power.dazed, together: own.together + power.together,
    // A kind with its own answer to many hits keeps that.
    temper: Number.isFinite(own.temper) ? Math.max(1, own.temper - power.stubborn) : own.temper,
  };
  known.set(key, made);
  return made;
}
/** How hard one is to beat, for whoever picks enemies up to a limit. A plain imp is 1. */
export const threatOf = (imp: { readonly kind: ImpKind; readonly rank?: number }, gear: boolean): number => threat(kindOf(imp), THREAT[imp.kind], gear);

/** Whoever is large stays on the ground: nothing throws it through the air, it only staggers for a moment, and what drags others along hardly moves it. target and radius: from this size on, in tiles. pushed: or whatever a blow moves so little. comes: the most of a pull that moves it. staggers: for how long, in milliseconds. */
export const LARGE = { target: 0.85, radius: 0.8, pushed: 0.3, comes: 0.35, staggers: 500 };
type Sized = Parameters<typeof kindOf>[0];
export const isLarge = (imp: Sized): boolean => { const { target, radius, power } = kindOf(imp); return target >= LARGE.target || radius >= LARGE.radius || (power?.pushed ?? 1) < LARGE.pushed; };
/** How much of a pull moves it. The browser asks too. */
export const comesAlong = (imp: Sized): number => Math.min(kindOf(imp).power?.pushed ?? 1, isLarge(imp) ? LARGE.comes : Infinity);
