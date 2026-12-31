// What the three enemies of the mountain leave in the world: the Moletain's stones, the Oompaw's blasts, the Fleecer's coat,
// and the warnings on the ground. All of it goes on by itself, also when whoever made it is beaten. crags.ts runs it.
// Apart from that file, because the list of enemies needs this, and combat.ts needs that list.
import type { Adventure, Note as News } from '../adventure';
import type { Player } from '../world';
import type { Foe } from './combat';
import type { Mirror, Way } from './horn-blast';
import type { Imp } from './imps';
import { REMADE } from './kinds/remade';
import { far, round } from '../numbers';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const CRAGS = {
  stone: {
    /** How wide one is for walking, for hits, and for blasts and leaps. Two cuts break one. */
    radius: 0.5, target: 0.55, hp: 12, lasts: 10_000,
    /** Whoever's middle is this near when it comes up is hurt. */
    hits: 0.85, damage: 48, push: 1.3,
    /** The most that can stand at once. The oldest go first. */
    most: 18,
  },
} as const;

export interface Stone { readonly id: number; /** The enemy that brings it up. */ readonly by: number; readonly x: number; readonly z: number; /** When it comes up, and when it crumbles. */ rises: number; readonly ends: number; hp: number; /** Who hit it last. */ hitBy: number; up: boolean; foe: Foe | null; /** What it takes from whoever stands there as it comes up. */ readonly damage: number; /** Whoever's middle is this near then is hurt. */ readonly hits: number }
/** A blast from the horn of `by` that is on its way. `gone`: how far it has come. */
export interface Blast { readonly by: Imp; readonly way: Way; gone: number; readonly hit: Set<Player>; /** What it takes, from what it usually does and how often it has bounced. */ readonly blow: (damage: number, bounces: number) => number; /** How much wider it gets with each bounce. 0: not at all. */ readonly grows: number }

/** What the browser hears. `in` and `left` are milliseconds from now. */
export type CragNews =
  /** A stone that comes up `in` so long and crumbles after `left`. */
  | { t: 'stone'; id: number; x: number; z: number; in: number; left: number }
  /** Someone hit it, or it is gone. */
  | { t: 'chip' | 'crumble'; id: number; /** Who hit it. 0: nobody, its time was over. */ by: number }
  /** The ground splits from the enemy `by` along these points. */
  | { t: 'crack'; by: number; path: number[]; in: number; /** A row that the enemy itself shows no mark for: which way it goes, how long and how far to each side it is, and when its last stone comes up. */ row?: readonly [way: number, long: number, wide: number, ends: number] }
  /** Where the blast of the Oompaw `by` will go, now that it doesn't turn any more: x and z of each point of its way. Then the blast itself. */
  | { t: 'aim' | 'blast'; by: number; way: readonly number[]; /** It still turns, and this is where the blast would go now: off a stone. */ still?: 1 }
  /** The coat of the Fleecer `by` lies here. null: it has it on again. */
  | { t: 'coat'; by: number; at: readonly [number, number] | null }
  /** The zap of a Blarebell made someone slow for `left`, so that they keep `pace` of their speed. left is 0 when it is over. */
  | { t: 'numb'; who: number; left: number; pace: number };

interface Crags { stones: Stone[]; /** The Moletains that are out of the ground. raises: stones are about to come up from it. */ peaks: (Mirror & { readonly raises: boolean })[]; blasts: Blast[]; readonly coats: Map<number, { by: Imp; x: number; z: number }>; next: number; /** Who is slow after a zap, and until when. */ readonly numb: Map<Player, { until: number; pace: number }>; readonly turns: WeakMap<Player, { by: Imp; until: number }> }
const crags = new WeakMap<Adventure, Crags>();
export function cragsIn(adventure: Adventure): Crags {
  let found = crags.get(adventure);
  if (!found) crags.set(adventure, found = { stones: [], peaks: [], blasts: [], coats: new Map(), next: 1, numb: new Map(), turns: new WeakMap() });
  return found;
}
export const tell = (adventure: Adventure, news: CragNews, to?: Player) => adventure.news('crags', news as unknown as News, to);

/** Makes someone slow, except when they dash. */
export function numb(adventure: Adventure, who: Player, lasts: number, pace: number) {
  cragsIn(adventure).numb.set(who, { until: adventure.now + lasts, pace }); adventure.land.numb.set(who, pace);
  tell(adventure, { t: 'numb', who: who.id, left: lasts, pace });
}
export function wakeUp(adventure: Adventure, who: Player) {
  if (!cragsIn(adventure).numb.delete(who)) return;
  adventure.land.numb.delete(who); tell(adventure, { t: 'numb', who: who.id, left: 0, pace: 1 });
}

/** Only one attack is on its way to each person at a time, whichever of the three it comes from. Says whether this one may begin. */
export function takeTurn(adventure: Adventure, who: Player, by: Imp, ms: number): boolean {
  // With the new versions the limit for all kinds counts instead, see `waits` in imps.ts.
  if (REMADE.on) return true;
  const { turns } = cragsIn(adventure), now = turns.get(who);
  if (now && now.by !== by && now.until > adventure.now && now.by.state !== 'dead') return false;
  turns.set(who, { by, until: adventure.now + ms });
  return true;
}

/** Whether a stone can come up there. */
const fits = (adventure: Adventure, at: { x: number; z: number }) => adventure.land.isFree(at.x, at.z, 0.3) && !cragsIn(adventure).stones.some(s => far(s, at) < 0.7);
/** Stones come up one after another along these places, the first after `warns`. Returns how many there will be. */
export function raise(adventure: Adventure, by: Imp, places: readonly { x: number; z: number }[], warns: number, apart: number, damage: number = CRAGS.stone.damage, hits: number = CRAGS.stone.hits, row?: { way: number; long: number; wide: number }): number {
  const here = cragsIn(adventure), { now } = adventure, { lasts, hp, most } = CRAGS.stone, path = [by.x, by.z];
  let i = 0;
  for (const { x, z } of places) {
    path.push(x, z);
    if (!fits(adventure, { x, z })) continue;
    const wait = warns + apart * i++, stone: Stone = { id: here.next++, by: by.id, x: round(x), z: round(z), rises: now + wait, ends: now + wait + lasts, hp, hitBy: 0, up: false, foe: null, damage, hits };
    here.stones.push(stone);
    tell(adventure, { t: 'stone', id: stone.id, x: stone.x, z: stone.z, in: wait, left: wait + lasts });
  }
  tell(adventure, { t: 'crack', by: by.id, path: path.map(round), in: warns, ...(row && i && { row: [round(row.way), round(row.long), round(row.wide), warns + apart * (i - 1)] as const }) });
  // The oldest make room.
  for (const old of here.stones.filter(s => s.up).slice(0, Math.max(0, here.stones.length - most))) old.hp = 0;
  return i;
}
/** The stone that stands within `reach` of a place, measured from its edge. */
export const stoneAt = (adventure: Adventure, at: { x: number; z: number }, reach: number): Stone | undefined => cragsIn(adventure).stones.find(s => s.up && far(s, at) < CRAGS.stone.radius + reach);

/** An Oompaw has made up its mind, or blows. */
export function blow(adventure: Adventure, by: Imp, way: Way, now: boolean, hits: Blast['blow'] = damage => damage, still = false, grows = 0) {
  if (now) cragsIn(adventure).blasts.push({ by, way, gone: 0, hit: new Set(), blow: hits, grows });
  tell(adventure, { t: now ? 'blast' : 'aim', by: by.id, way: way.flatMap(({ x, z }) => [round(x), round(z)]), ...(still && { still: 1 as const }) });
}
/** What a blast comes off now, and whatever of it is still there after `ms`. */
export const mirrorsIn = (adventure: Adventure, ms = 0): Mirror[] => { const { stones, peaks } = cragsIn(adventure); return [...stones.filter(s => s.up && s.ends > adventure.now + ms), ...peaks]; };
/** Whether stones are about to come up. */
export const stonesComing = (adventure: Adventure) => { const { stones, peaks } = cragsIn(adventure); return peaks.some(p => p.raises) || stones.some(s => !s.up); };

export function dropCoat(adventure: Adventure, by: Imp, at: { x: number; z: number }) { cragsIn(adventure).coats.set(by.id, { by, ...at }); tell(adventure, { t: 'coat', by: by.id, at: [round(at.x), round(at.z)] }); }
export function takeCoat(adventure: Adventure, by: Imp) { if (cragsIn(adventure).coats.delete(by.id)) tell(adventure, { t: 'coat', by: by.id, at: null }); }
export const coatOf = (adventure: Adventure, by: Imp) => cragsIn(adventure).coats.get(by.id) ?? null;
