// The off-hands for doing damage. They work with any main hand. Their recipes are in gear-items.ts.
// Nothing here can run away: what an off-hand does is no blow of the main hand, so it never sets off another, and a swing counts once however many it hits.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type SlotBuild } from './build';
import { borrow, LENDS } from './buckle';
import { alongLine, enemiesNear, foesIn, harm, impsIn, isDown, STRUCK, type Foe } from './combat';
import { add } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { kindOf } from './kinds';

/** Distances in tiles, times in milliseconds. fast: in tiles a second. each: how much more the main hand of whoever threw them does to an enemy, for each knife in it. lies: how long one that missed stays on the ground. near: how close you have to walk to pick it up. */
export const KNIVES = { most: 4, damage: 8, reach: 7, wide: 0.35, fast: 18, wait: 300, each: 0.05, lies: 8000, near: 0.9, /** How far away an enemy lets go of them. */ lost: 25 } as const;

export type Enemy = Imp | Foe;
export type OffhandNews =
  | { t: 'knife'; by: number; dir: number; far: number; ms: number }
  /** One is in an enemy now. who: as in the news about fights, 0 for a boss, and -1 for anything else, which is drawn where it was hit. */
  | { t: 'stuck'; id: number; by: number; who: number; x: number; z: number; dir: number }
  | { t: 'lies'; id: number; by: number; x: number; z: number; dir: number }
  /** They fly back from here. */
  | { t: 'back'; by: number; ids: readonly number[]; x: number; z: number }
  /** Only for whoever has them. */
  | { t: 'knives'; left: number };

/** A knife that isn't in the hand. who: the enemy that it is in. until: when one on the ground comes back by itself. x, z: where it is, or its enemy last was. */
interface Out { id: number; by: Player; who: Enemy | null; x: number; z: number; dir: number; until: number }
interface State {
  /** How many knives everyone has in their hand. spare: one more throw, for a knife that doesn't stay. */
  knives: Map<Player, { left: number; spare: boolean }>;
  out: Out[]; next: number;
  /** Knives on their way. */
  later: { at: number; run: () => void }[];
}
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { knives: new Map(), out: [], next: 1, later: [] }).get(adventure)!;
const tell = (adventure: Adventure, news: OffhandNews, to?: Player) => adventure.news('offhands', news as unknown as Note, to);
export const tenth = (n: number) => Math.round(n * 10) / 10;
export const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
export const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
/** How much stronger its own damage is. A Twin Cherry makes it half as strong again, as with a main hand. */
export const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);

/** Harm by an off-hand, with what its pendant does on top. */
export function deal(adventure: Adventure, player: Player, who: Enemy, damage: number, piece: SlotBuild) {
  if (!alive(adventure, who)) return;
  harm(adventure, player, who, tenth(damage), piece);
  if (piece.element && (piece.element === 'life' || alive(adventure, who))) add(adventure, player, piece.element, [who], damage);
}

/** 0 for a boss, and -1 for what else can be hit, such as a boss's lamb. */
const idOf = (who: Enemy) => ('kind' in who ? who.id : who.mind ? 0 : -1);

// ---- Silver Throwing Knives: they stay in an enemy until it falls, and your main hand hits it harder for each ----

const knivesOf = (adventure: Adventure, player: Player) => { const { knives } = stateOf(adventure); return knives.get(player) ?? knives.set(player, { left: KNIVES.most, spare: false }).get(player)!; };
const count = (adventure: Adventure, player: Player) => { const { left, spare } = knivesOf(adventure, player); tell(adventure, { t: 'knives', left: left + (spare ? 1 : 0) }, player); };
/** Throws one. stays: it is one of theirs, so it stays in what it hits or lies where it fell. */
function toss(adventure: Adventure, player: Player, piece: SlotBuild, dir: number, stays: boolean) {
  const reach = KNIVES.reach * piece.bigger;
  let long = 0;
  while (long < reach && !adventure.land.stopsShot(player.x + Math.sin(dir) * (long + 0.2), player.z + Math.cos(dir) * (long + 0.2), 0.05)) long += 0.2;
  const first = enemiesNear(adventure, player, reach + 1.5).map(who => ({ who, ...alongLine(who.x - player.x, who.z - player.z, dir) })).filter(o => o.on > 0 && o.on - wideOf(o.who) <= long && o.off <= KNIVES.wide + wideOf(o.who)).sort((a, b) => a.on - b.on)[0];
  const flies = first ? Math.max(0.3, first.on - wideOf(first.who) * 0.5) : long, ms = flies / KNIVES.fast * 1000;
  tell(adventure, { t: 'knife', by: player.id, dir: round(dir), far: round(flies), ms: Math.round(ms) });
  const state = stateOf(adventure), end = { x: player.x + Math.sin(dir) * flies, z: player.z + Math.cos(dir) * flies };
  if (first || stays) state.later.push({ at: adventure.now + ms, run: () => {
    if (first) deal(adventure, player, first.who, KNIVES.damage * might(adventure, player, piece), piece);
    // Whoever left meanwhile has all of them again.
    if (!stays || !state.knives.has(player)) return;
    const who = first?.who ?? null, knife: Out = { id: state.next++, by: player, who, ...(who ? { x: who.x, z: who.z } : end), dir, until: adventure.now + KNIVES.lies };
    state.out.push(knife);
    tell(adventure, where(knife));
  } });
}
const where = ({ id, by, who, x, z, dir }: Out): OffhandNews => (who ? { t: 'stuck', id, by: by.id, who: idOf(who), x: round(x), z: round(z), dir: round(dir) } : { t: 'lies', id, by: by.id, x: round(x), z: round(z), dir: round(dir) });
/** Those that come back do so at once, all from one enemy together. */
function comeBack(adventure: Adventure) {
  const state = stateOf(adventure), { now } = adventure, back = new Map<Player, Map<Enemy | number, Out[]>>();
  state.out = state.out.filter(knife => {
    const { by, who } = knife;
    if (who && alive(adventure, who)) { knife.x = who.x; knife.z = who.z; }
    // An enemy that is far away is out of the fight, and nobody should have to look for it.
    const stays = who ? alive(adventure, who) && far(knife, by) < KNIVES.lost : now < knife.until && (isDown(adventure, by) || far(knife, by) > KNIVES.near);
    if (!stays) { const mine = back.get(by) ?? back.set(by, new Map()).get(by)!, from = who ?? knife.id; mine.set(from, [...(mine.get(from) ?? []), knife]); }
    return stays;
  });
  for (const [player, all] of back) {
    for (const knives of all.values()) { knivesOf(adventure, player).left += knives.length; tell(adventure, { t: 'back', by: player.id, ids: knives.map(o => o.id), x: round(knives[0]!.x), z: round(knives[0]!.z) }); }
    if (knivesOf(adventure, player).left >= KNIVES.most) knivesOf(adventure, player).spare = false;
    count(adventure, player);
  }
}
/** What makes other pieces ready sooner gives one more throw, once some of them are gone. */
export function spareKnife(adventure: Adventure, player: Player) {
  const mine = knivesOf(adventure, player);
  if (mine.spare || mine.left >= KNIVES.most) return;
  mine.spare = true;
  count(adventure, player);
}
const fling: Ability = {
  wait: KNIVES.wait,
  use(adventure, player, { dir }, piece) {
    const mine = knivesOf(adventure, player), own = mine.left > 0;
    if (!own && !mine.spare) return false;
    if (own) mine.left--; else mine.spare = false;
    toss(adventure, player, piece, dir, own);
    count(adventure, player);
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
STRUCK.push((adventure, { player, who, damage }) => {
  if (buildOf(adventure, player).slots.offhand?.item !== 'silver_knives') return;
  const stuck = stateOf(adventure).out.filter(o => o.by === player && o.who === who).length;
  if (stuck && alive(adventure, who)) harm(adventure, player, who, tenth(damage * KNIVES.each * stuck));
});

Object.assign(ABILITIES, { silver_knives: fling });
// One for nothing.
LENDS.silver_knives = (adventure, player, piece, dir) => toss(adventure, player, piece, dir, false);

export const offhands: Feature = {
  gear: true,
  joined(adventure, player) { count(adventure, player); for (const knife of stateOf(adventure).out) tell(adventure, where(knife), player); },
  left(adventure, player) {
    const state = stateOf(adventure), mine = state.out.filter(o => o.by === player);
    state.knives.delete(player); state.out = state.out.filter(o => o.by !== player);
    if (mine.length) tell(adventure, { t: 'back', by: player.id, ids: mine.map(o => o.id), x: round(player.x), z: round(player.z) });
  },
  step(adventure) {
    const state = stateOf(adventure), due = state.later.filter(o => o.at <= adventure.now);
    state.later = state.later.filter(o => o.at > adventure.now);
    for (const o of due) o.run();
    comeBack(adventure);
  },
};
