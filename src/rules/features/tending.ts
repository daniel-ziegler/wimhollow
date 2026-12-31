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
  /** The Drizzlepot's water. It lands within `splash` around a spot and leaves a puddle that grows to `wide` and stays for `stays`. pace: how fast people still are in it.
   * Every friend that the water touches, in the air or on the ground, is better at everything for `lasts`, and mends `mends` of its health with every second, but at most `most` times its whole health in one fight:
   * it hits `power` times as hard, walks `quick` and attacks `haste` times as fast, and only `tough` of a blow hurts it. damage and push: only where it pours at a person, because no friend is there. */
  pool: { splash: 1.1, wide: 1.7, stays: 2600, pace: 0.6, lasts: 4000, mends: 0.1, most: 3, power: 1.35, quick: 1.25, haste: 1.2, tough: 0.8, damage: 10, push: 1.5 },
};

/** What the browser hears. Times are in milliseconds, `by`, `imp` and `to` are enemies. */
export type TendNews =
  /** Water comes down here in `ms`. harms: it is for people, so it gets a red mark. */
  | { t: 'aim'; id: number; by: number; x: number; z: number; wide: number; ms: number; harms: boolean }
  | { t: 'landed'; id: number }
  /** An attack of a Drizzlepot that is the last one left comes in `ms` (kinds/drizzlepot-rage.ts). */
  | { t: 'rage'; id: number; by: number } & Shown
  /** A pool, sent again while it grows. */
  | { t: 'patch'; id: number; by: number; x: number; z: number; wide: number; pace: number; left: number }
  | { t: 'gone'; id: number }
  | { t: 'mend'; to: number[] }
  | { t: 'strong'; imp: number; ms: number }
  /** It hits softer for so long. */
  | { t: 'weak'; imp: number; ms: number };

/** What its attacks show on the ground: a jet that then flows for `flows`, water that comes down from above, or a burst around itself. harm: about how much it hurts. */
export type Shown = { x: number; z: number; wide: number; ms: number; harm: number } & ({ shape: 'lane'; way: number; long: number; flows: number } | { shape: 'fall' } | { shape: 'burst' });
interface Spot { x: number; z: number }
interface Fall extends Spot { by: Imp; wide: number; at: number; damage: number; push: number }
interface Ground extends Spot { id: number; by: Imp; wide: number; ends: number; pace: number }
interface Tended { next: number; beat: number; drips: number; grounds: Map<number, Ground>; /** Water on its way down to people. */ falls: Fall[]; /** Who is wet, and until when. */ wet: Map<Imp, { until: number; by: Imp }> }
const worlds = new WeakMap<Adventure, Tended>();
/** The numbers of its patches begin here, so that they never meet those of the nets, which slow people in the same way. */
export const OURS = 1_000_000;
const tendedIn = (adventure: Adventure) => worlds.get(adventure) ?? worlds.set(adventure, { next: OURS, beat: 0, drips: 0, grounds: new Map(), falls: [], wet: new Map() }).get(adventure)!;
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
/** It is better at everything for a while. */
export function strengthen(adventure: Adventure, imp: Imp, { power, quick, haste, tough }: { power: number; quick: number; haste: number; tough: number }, ms: number) {
  imp.vigor = { power, pace: quick, haste, tough, until: adventure.now + ms };
  tell(adventure, { t: 'strong', imp: imp.id, ms });
}
/** Whom a Drizzlepot waters: everyone who fights but other Drizzlepots. A Healer imp gets better at everything too, but doesn't mend, or the two would keep each other up. */
export const watersIn = (adventure: Adventure): Imp[] => [...impsIn(adventure).values()].filter(o => o.kind !== 'drizzlepot' && o.state !== 'dead' && o.state !== 'sprout' && o.target !== null);
/** How long it still is wet, in milliseconds. */
export const wetFor = (adventure: Adventure, imp: Imp) => Math.max(0, (tendedIn(adventure).wet.get(imp)?.until ?? 0) - adventure.now);
/** The water touches it. */
function soak(adventure: Adventure, by: Imp, imp: Imp) { tendedIn(adventure).wet.set(imp, { until: adventure.now + TEND.pool.lasts, by }); strengthen(adventure, imp, TEND.pool, TEND.pool.lasts); }
/** Wets everyone of them who stands there. */
export function waters(adventure: Adventure, by: Imp, at: Spot, wide: number) { for (const o of watersIn(adventure)) if (far(o, at) < wide + kindOf(o).radius) soak(adventure, by, o); }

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
export function aim(adventure: Adventure, by: Imp, at: Spot, wide: number, ms: number, harms: boolean): number {
  const id = tendedIn(adventure).next++;
  tell(adventure, { t: 'aim', id, by: by.id, x: round(at.x), z: round(at.z), wide: round(wide), ms: Math.round(ms), harms });
  return id;
}
/** The same for the attacks of one that is the last left. */
export function announce(adventure: Adventure, by: Imp, shown: Shown): number {
  const id = tendedIn(adventure).next++;
  tell(adventure, { ...shown, t: 'rage', id, by: by.id, x: round(shown.x), z: round(shown.z), wide: round(shown.wide), ms: Math.round(shown.ms) });
  return id;
}
/** Water comes down there in `ms`, hurts whoever stands there and leaves a small puddle, whatever becomes of the one who threw it. harm: the damage before its rank counts. */
export function fallsAt(adventure: Adventure, by: Imp, { x, z }: Spot, wide: number, ms: number, damage: number, harm: number, push: number) {
  announce(adventure, by, { shape: 'fall', x, z, wide, ms, harm });
  tendedIn(adventure).falls.push({ by, x, z, wide, at: adventure.now + ms, damage, push });
}
/** All of its puddles are gone at once. */
export function drinks(adventure: Adventure, by: Imp) { for (const g of tendedIn(adventure).grounds.values()) if (g.by === by) g.ends = adventure.now; }
/** Its own health goes up to this part of the whole, and the same green number shows it. */
export function mendsItself(adventure: Adventure, imp: Imp, to: number) {
  const much = Math.round(fullOf(adventure, imp) * to - imp.hp);
  if (much > 0) { imp.hp += much; pulses(adventure, imp, 0, [[imp.id, much]]); }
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
    for (const f of mine.falls.filter(f => now >= f.at)) { splash(adventure, f.by, f, f.wide, f.damage, f.push); spread(adventure, f.by, f, f.wide * 0.8, 1500); }
    mine.falls = mine.falls.filter(f => now < f.at);
    if (!mine.grounds.size && !mine.wet.size) return;
    for (const g of [...mine.grounds.values()]) if (now >= g.ends) { mine.grounds.delete(g.id); adventure.land.snags.delete(g.id); tell(adventure, { t: 'gone', id: g.id }); }
    if (now < mine.beat) return;
    mine.beat = now + TEND.beat;
    // Whoever walks through a puddle gets wet too.
    for (const g of mine.grounds.values()) waters(adventure, g.by, g, g.wide);
    for (const [o, w] of [...mine.wet]) if (now >= w.until || o.state === 'dead' || !impsIn(adventure).has(o.id)) mine.wet.delete(o);
    // They mend once a second, with the same green numbers as from a Healer imp.
    if (now < mine.drips) return;
    mine.drips = now + 1000;
    const mended: [number, number][] = [];
    let by: Imp | null = null;
    for (const [o, w] of mine.wet) { const much = SUPPORTERS.has(o.kind) ? 0 : mend(adventure, o, TEND.pool.mends, TEND.pool.most); if (much) { mended.push([o.id, much]); by = w.by; } }
    if (by) pulses(adventure, by, 0, mended);
  },
};
