// What the three enemies of the mountain leave in the world: the Moletain's stones, the Oompaw's notes, the Fleecer's coat,
// and the warnings on the ground. All of it goes on by itself, also when whoever made it is beaten. crags.ts runs it.
// Apart from that file, because the list of enemies needs this, and combat.ts needs that list.
import type { Adventure, Note as News } from '../adventure';
import type { Player } from '../world';
import type { Foe } from './combat';
import type { Imp } from './imps';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const CRAGS = {
  stone: {
    /** How wide one is for walking, for hits, and for notes and leaps. Two cuts break one. */
    radius: 0.5, target: 0.55, hp: 12, lasts: 10_000,
    /** Whoever's middle is this near when it comes up is hurt. */
    hits: 0.85, damage: 24, push: 1.3,
    /** The most that can stand at once. The oldest go first. */
    most: 18,
  },
  note: {
    radius: 0.4, speed: 4.8, lasts: 4600, bounces: 5, damage: 16, push: 0.9,
    /** How near someone's middle has to be. */
    hits: 0.62,
    /** Someone knocked it back: it is faster, and finds an enemy this near to its way, in radians. */
    batted: { speed: 11, aims: 0.75, damage: 10, push: 3, target: 0.7 },
    /** It can't roll back into its own horn before this. */
    leaves: 450,
  },
} as const;

export interface Stone { readonly id: number; readonly x: number; readonly z: number; /** When it comes up, and when it crumbles. */ readonly rises: number; readonly ends: number; hp: number; /** Who hit it last. */ hitBy: number; up: boolean; foe: Foe | null }
export interface Note { readonly id: number; readonly by: Imp; x: number; z: number; dir: number; speed: number; readonly from: number; readonly ends: number; bounces: number; /** Who knocked it back. */ batted: Player | null; foe: Foe | null }

/** What the browser hears. `in` and `left` are milliseconds from now. */
export type CragNews =
  /** A stone that comes up `in` so long and crumbles after `left`. */
  | { t: 'stone'; id: number; x: number; z: number; in: number; left: number }
  /** Someone hit it, or it is gone. */
  | { t: 'chip' | 'crumble'; id: number; /** Who hit it. 0: nobody, its time was over. */ by: number }
  /** The ground splits from the enemy `by` along these points. */
  | { t: 'crack'; by: number; path: number[]; in: number }
  /** A note rolls this way from now on. Sent again whenever it turns. */
  | { t: 'note'; id: number; x: number; z: number; dir: number; speed: number; why: 'blown' | 'bounce' | 'batted'; /** Who knocked it back, or 0. */ by: number }
  | { t: 'pop'; id: number; x: number; z: number; hit: boolean }
  /** The two places where a Fleecer lands, one after the other. */
  | { t: 'spots'; by: number; at: readonly [x: number, z: number, x2: number, z2: number]; radius: number; first: number; second: number }
  /** Its coat lies here. null: it has it on again. */
  | { t: 'coat'; by: number; at: readonly [number, number] | null };

interface Crags { stones: Stone[]; notes: Note[]; readonly coats: Map<number, { by: Imp; x: number; z: number }>; next: number; readonly turns: WeakMap<Player, { by: Imp; until: number }> }
const crags = new WeakMap<Adventure, Crags>();
export function cragsIn(adventure: Adventure): Crags {
  let found = crags.get(adventure);
  if (!found) crags.set(adventure, found = { stones: [], notes: [], coats: new Map(), next: 1, turns: new WeakMap() });
  return found;
}
export const tidy = (n: number) => Math.round(n * 100) / 100;
export const tell = (adventure: Adventure, news: CragNews, to?: Player) => adventure.news('crags', news as unknown as News, to);
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Only one attack is on its way to each person at a time, whichever of the three it comes from. Says whether this one may begin. */
export function takeTurn(adventure: Adventure, who: Player, by: Imp, ms: number): boolean {
  const { turns } = cragsIn(adventure), now = turns.get(who);
  if (now && now.by !== by && now.until > adventure.now && now.by.state !== 'dead') return false;
  turns.set(who, { by, until: adventure.now + ms });
  return true;
}

/** Whether a stone can come up there. */
const fits = (adventure: Adventure, at: { x: number; z: number }) => adventure.land.isFree(at.x, at.z, 0.3) && !cragsIn(adventure).stones.some(s => far(s, at) < 0.7);
/** Stones come up one after another along these places, the first after `warns`. Returns how many there will be. */
export function raise(adventure: Adventure, by: Imp, places: readonly { x: number; z: number }[], warns: number, apart: number): number {
  const here = cragsIn(adventure), { now } = adventure, { lasts, hp, most } = CRAGS.stone, path = [by.x, by.z];
  let i = 0;
  for (const { x, z } of places) {
    path.push(x, z);
    if (!fits(adventure, { x, z })) continue;
    const wait = warns + apart * i++, stone: Stone = { id: here.next++, x: tidy(x), z: tidy(z), rises: now + wait, ends: now + wait + lasts, hp, hitBy: 0, up: false, foe: null };
    here.stones.push(stone);
    tell(adventure, { t: 'stone', id: stone.id, x: stone.x, z: stone.z, in: wait, left: wait + lasts });
  }
  tell(adventure, { t: 'crack', by: by.id, path: path.map(tidy), in: warns });
  // The oldest make room.
  for (const old of here.stones.filter(s => s.up).slice(0, Math.max(0, here.stones.length - most))) old.hp = 0;
  return i;
}
/** The stone that stands within `reach` of a place, measured from its edge. */
export const stoneAt = (adventure: Adventure, at: { x: number; z: number }, reach: number): Stone | undefined => cragsIn(adventure).stones.find(s => s.up && far(s, at) < CRAGS.stone.radius + reach);

export function blow(adventure: Adventure, by: Imp, from: { x: number; z: number }, dir: number) {
  const here = cragsIn(adventure), { now } = adventure, { speed, lasts } = CRAGS.note;
  const note: Note = { id: here.next++, by, ...from, dir, speed, from: now, ends: now + lasts, bounces: 0, batted: null, foe: null };
  here.notes.push(note);
  roll(adventure, note, 'blown');
}
export const roll = (adventure: Adventure, { id, x, z, dir, speed, batted }: Note, why: 'blown' | 'bounce' | 'batted', to?: Player) => tell(adventure, { t: 'note', id, x: tidy(x), z: tidy(z), dir: Math.round(dir * 1000) / 1000, speed, why, by: batted?.id ?? 0 }, to);

export function dropCoat(adventure: Adventure, by: Imp, at: { x: number; z: number }) { cragsIn(adventure).coats.set(by.id, { by, ...at }); tell(adventure, { t: 'coat', by: by.id, at: [tidy(at.x), tidy(at.z)] }); }
export function takeCoat(adventure: Adventure, by: Imp) { if (cragsIn(adventure).coats.delete(by.id)) tell(adventure, { t: 'coat', by: by.id, at: null }); }
export const coatOf = (adventure: Adventure, by: Imp) => cragsIn(adventure).coats.get(by.id) ?? null;
