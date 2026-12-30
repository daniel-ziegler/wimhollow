// How enemies help the ones beside them: the Drizzlepot's pool, and what everybody who mends or strengthens others shares.
// Every healing can be seen coming and be stopped, and nobody is mended by more than so many times its own health in one fight, so no fight goes on forever.
// How the Drizzlepot behaves is in kinds/drizzlepot.ts. None of this is saved.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { hurtPlayer, impsIn } from './combat';
import type { Feature } from './feature';
import { pulses } from './healer';
import type { Imp } from './imps';
import { fullHealth, kindOf, type ImpKind } from './kinds';

/** Distances are in tiles, times in milliseconds. `mends` is always a part of the whole health of whoever is mended. They can change while people play, in the combat lab. */
export const TEND = {
  /** How often anything mends. */
  beat: 500,
  /** The Drizzlepot's pool. The first water hits everyone within `splash` and throws them back by `push`. The pool grows while the pot pours, and stays for `stays` after that.
   * mends: with every second in it, and at most `most` times its whole health in one fight. pace: how fast people still are in it. power and quick: what it does for its friends. */
  pool: { splash: 1.35, damage: 10, push: 1.5, wide: 3.1, stays: 6000, mends: 0.2, most: 3, pace: 0.5, power: 1.5, quick: 1.35 },
};

/** What the browser hears. Times are in milliseconds, `by`, `imp` and `to` are enemies. */
export type TendNews =
  /** Water comes down here in `ms`. */
  | { t: 'aim'; id: number; by: number; x: number; z: number; wide: number; ms: number }
  | { t: 'landed'; id: number }
  /** A pool, sent again while it grows. */
  | { t: 'patch'; id: number; by: number; x: number; z: number; wide: number; pace: number; left: number }
  | { t: 'gone'; id: number }
  | { t: 'mend'; to: number[] }
  | { t: 'strong'; imp: number; ms: number };

interface Spot { x: number; z: number }
interface Ground extends Spot { id: number; by: Imp; wide: number; ends: number; pace: number }
interface Tended { next: number; beat: number; grounds: Map<number, Ground> }
const worlds = new WeakMap<Adventure, Tended>();
/** The numbers of its patches begin here, so that they never meet those of the nets, which slow people in the same way. */
export const OURS = 1_000_000;
const tendedIn = (adventure: Adventure) => worlds.get(adventure) ?? worlds.set(adventure, { next: OURS, beat: 0, grounds: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: TendNews, to?: Player) => adventure.news('tending', news as unknown as Note, to);

export const SUPPORTERS: ReadonlySet<ImpKind> = new Set<ImpKind>(['drizzlepot', 'mender']);
const fullOf = (adventure: Adventure, imp: Imp) => fullHealth(kindOf(imp), imp, adventure.gear);
/** How much of its health it has left, from 0 to 1. */
export const healthLeft = (adventure: Adventure, imp: Imp) => imp.hp / fullOf(adventure, imp);
/** Everyone that one of them helps from here: whoever fights, but none of the supporters, or two of them would keep each other up. */
export const friendsOf = (adventure: Adventure, imp: Imp, within: number): Imp[] =>
  [...impsIn(adventure).values()].filter(o => o !== imp && !SUPPORTERS.has(o.kind) && o.state !== 'dead' && o.state !== 'sprout' && o.target !== null && far(o, imp) < within).sort((a, b) => far(a, imp) - far(b, imp));

/** Mends it by a part of its whole health, but in one fight never by more than all of it, or `most` times that. Returns how much that was. */
export function mend(adventure: Adventure, imp: Imp, part: number, most = 1): number {
  const full = fullOf(adventure, imp), given = Math.min(full * part, full - imp.hp, full * (most - (imp.mended ?? 0)));
  if (given <= 0 || kindOf(imp).covered?.(imp)) return 0;
  imp.mended = (imp.mended ?? 0) + given / full; imp.hp = Math.round((imp.hp + given) * 10) / 10;
  return given;
}
/** It hits harder and runs faster for a while. */
export function strengthen(adventure: Adventure, imp: Imp, { power, quick }: { power: number; quick: number }, ms: number) {
  const { now } = adventure, was = imp.vigor && now < imp.vigor.until ? imp.vigor : null;
  if (!was || was.until - now < 250 || ms > 1500) tell(adventure, { t: 'strong', imp: imp.id, ms });
  imp.vigor = { power: Math.max(power, was?.power ?? 1), pace: Math.max(quick, was?.pace ?? 1), until: Math.max(now + ms, was?.until ?? 0) };
}

// Pools.
const share = (adventure: Adventure, g: Ground, to?: Player) => tell(adventure, { t: 'patch', id: g.id, by: g.by.id, x: g.x, z: g.z, wide: g.wide, pace: g.pace, left: Math.round(g.ends - adventure.now) }, to);
/** Lays one, or changes one that is there. Returns its number. */
export function spread(adventure: Adventure, by: Imp, at: Spot, wide: number, stays: number, id = tendedIn(adventure).next++): number {
  const { pace } = TEND.pool, g: Ground = { id, by, x: round(at.x), z: round(at.z), wide: round(wide), ends: adventure.now + stays, pace };
  tendedIn(adventure).grounds.set(id, g);
  adventure.land.snags.set(id, { x: g.x, z: g.z, radius: g.wide, pace });
  share(adventure, g);
  return id;
}
/** Shows where water will come down. Returns its number, for landed(). */
export function aim(adventure: Adventure, by: Imp, at: Spot, wide: number, ms: number): number {
  const id = tendedIn(adventure).next++;
  tell(adventure, { t: 'aim', id, by: by.id, x: round(at.x), z: round(at.z), wide: round(wide), ms: Math.round(ms) });
  return id;
}
/** Leaves rise around everyone who was mended. */
export const showMended = (adventure: Adventure, to: readonly Imp[]) => { if (to.length) tell(adventure, { t: 'mend', to: to.map(o => o.id) }); };
export const landed = (adventure: Adventure, id: number) => tell(adventure, { t: 'landed', id });
/** Hurts whoever stands there. */
export function splash(adventure: Adventure, by: Imp, at: Spot, wide: number, damage: number, push: number) {
  for (const p of adventure.players.values()) if (far(p, at) < wide) hurtPlayer(adventure, p, damage, Math.atan2(p.x - at.x, p.z - at.z), push, by.id);
}

export const tending: Feature = {
  joined(adventure, player) { for (const g of tendedIn(adventure).grounds.values()) share(adventure, g, player); },
  step(adventure) {
    const mine = tendedIn(adventure), { now } = adventure;
    if (!mine.grounds.size) return;
    for (const g of [...mine.grounds.values()]) if (now >= g.ends) { mine.grounds.delete(g.id); adventure.land.snags.delete(g.id); tell(adventure, { t: 'gone', id: g.id }); }
    if (now < mine.beat) return;
    mine.beat = now + TEND.beat;
    const pools = [...mine.grounds.values()], mended: [number, number][] = [];
    if (!pools.length) return;
    // Two pools on top of each other mend no more than one.
    for (const o of impsIn(adventure).values()) {
      if (SUPPORTERS.has(o.kind) || o.state === 'dead' || o.state === 'sprout' || !pools.some(g => far(g, o) < g.wide + kindOf(o).radius)) continue;
      const much = mend(adventure, o, TEND.pool.mends * TEND.beat / 1000, TEND.pool.most);
      if (much) mended.push([o.id, much]);
      strengthen(adventure, o, TEND.pool, TEND.beat * 1.6);
    }
    // The same green numbers as from a Healer imp.
    if (mended.length) pulses(adventure, pools[0]!.by, 0, mended);
  },
};
