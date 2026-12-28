// The off-hands for doing damage. They work with any main hand. Their recipes are in gear-items.ts.
// Nothing here can run away: what an off-hand does is no blow of the main hand, so it never sets off another, and a swing counts once however many it hits.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { borrow, LENDS, LENT } from './buckle';
import { alongLine, enemiesNear, foesIn, harm, hurled, impsIn, isDown, STRUCK, WEAPONS, type Blow, type Foe } from './combat';
import { add } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { kindOf } from './kinds';
import { SPIRIT } from '../spirit';

/** Distances in tiles, times in milliseconds. fast: in tiles a second, and freeFast for one from a Buckle, which flies beside the light of the Silver Sword (tiers.ts). each: how much more the main hand of whoever threw them does to an enemy, for each knife in it. lies: how long one stays in an enemy or on the ground. near: how close you have to walk to pick it up. */
export const KNIVES = { most: 4, damage: 8, reach: 7, wide: 0.35, fast: 18, freeFast: 28, wait: 300, each: 0.05, lies: 8000, near: 0.9, /** How far away an enemy lets go of them. */ lost: 25 } as const;

/** Knives from a patch: how many, and how far apart, in radians. */
export const FAN = { many: 3, apart: 0.16 } as const;
type Enemy = Imp | Foe;
export type OffhandNews =
  | { t: 'knife'; by: number; dir: number; far: number; ms: number; free?: true }
  /** One is in an enemy now. who: as in the news about fights, 0 for a boss, and -1 for anything else, which is drawn where it was hit. */
  | { t: 'stuck'; id: number; by: number; who: number; x: number; z: number; dir: number; free?: true }
  | { t: 'lies'; id: number; by: number; x: number; z: number; dir: number }
  /** They fly back from here. */
  | { t: 'back'; by: number; ids: readonly number[]; x: number; z: number }
  /** Free ones, which vanish where they are. */
  | { t: 'gone'; ids: readonly number[] }
  /** Only for whoever has them. */
  | { t: 'knives'; left: number };

/** A knife that isn't in the hand. who: the enemy that it is in. until: when it comes back by itself. x, z: where it is, or its enemy last was. free: from a Buckle, so it isn't one of theirs. */
interface Out { id: number; free: boolean; by: Player; who: Enemy | null; x: number; z: number; dir: number; until: number }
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
const tenth = (n: number) => Math.round(n * 10) / 10;
const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
/** How much stronger its own damage is. A Twin Cherry makes it half as strong again, as with a main hand. */
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);

/** Harm by an off-hand, with what its pendant does on top. */
function deal(adventure: Adventure, player: Player, who: Enemy, damage: number, piece: SlotBuild) {
  if (!alive(adventure, who)) return;
  harm(adventure, player, who, tenth(damage), piece);
  for (const element of piece.elements) if (element === 'life' || alive(adventure, who)) add(adventure, player, element, [who], damage, piece.efficacy);
}

/** 0 for a boss, and -1 for what else can be hit, such as a boss's lamb. */
const idOf = (who: Enemy) => ('kind' in who ? who.id : who.mind ? 0 : -1);

// ---- Silver Throwing Knives: they stay in an enemy for a while, and your main hand hits it harder for each ----

const knivesOf = (adventure: Adventure, player: Player) => { const { knives } = stateOf(adventure); return knives.get(player) ?? knives.set(player, { left: KNIVES.most, spare: false }).get(player)!; };
const count = (adventure: Adventure, player: Player) => { const { left, spare } = knivesOf(adventure, player); tell(adventure, { t: 'knives', left: left + (spare ? 1 : 0) }, player); };
/** Throws one. own: it is one of theirs, so it stays in what it hits or lies where it fell, and comes back. spare: it does the same harm and is gone. free: it comes from a Buckle, stays in what it hits, and is gone afterwards. */
/** thrown: it is the right click of the Silver Sword, so it does what a blow of the main hand does, and goes this far. */
function toss(adventure: Adventure, player: Player, piece: SlotBuild, dir: number, sort: 'own' | 'spare' | 'free', thrown?: { blow: Blow; reach: number }) {
  const free = sort === 'free', damage = free ? LENT.hits.silver_knives!.damage : KNIVES.damage;
  const reach = (thrown?.reach ?? KNIVES.reach) * piece.bigger;
  let long = 0;
  while (long < reach && !adventure.land.stopsShot(player.x + Math.sin(dir) * (long + 0.2), player.z + Math.cos(dir) * (long + 0.2), 0.05)) long += 0.2;
  const first = enemiesNear(adventure, player, reach + 1.5).map(who => ({ who, ...alongLine(who.x - player.x, who.z - player.z, dir) })).filter(o => o.on > 0 && o.on - wideOf(o.who) <= long && o.off <= KNIVES.wide + wideOf(o.who)).sort((a, b) => a.on - b.on)[0];
  const flies = first ? Math.max(0.3, first.on - wideOf(first.who) * 0.5) : long, ms = flies / (free ? KNIVES.freeFast : KNIVES.fast) * 1000;
  tell(adventure, { t: 'knife', by: player.id, dir: round(dir), far: round(flies), ms: Math.round(ms), ...(free && { free }) });
  const state = stateOf(adventure), end = { x: player.x + Math.sin(dir) * flies, z: player.z + Math.cos(dir) * flies };
  if (first || sort === 'own') state.later.push({ at: adventure.now + ms, run: () => {
    if (first) {
      if (!thrown) deal(adventure, player, first.who, damage * might(adventure, player, piece), piece);
      else if (alive(adventure, first.who)) hurled(adventure, player, first.who, dir, thrown.blow, WEAPONS.moonsliver.moves.length - 1);
      // What the Buckle adds happens where the knife hit. A free one adds nothing, so nothing goes round in circles.
      if (!free) borrow(adventure, player, 'offhand', { x: first.who.x, z: first.who.z }, dir);
    }
    // Whoever left meanwhile has all of them again.
    if (sort === 'spare' || !state.knives.has(player)) return;
    const who = first?.who ?? null;
    if (free && who && !alive(adventure, who)) return;
    const knife: Out = { id: state.next++, free, by: player, who, ...(who ? { x: who.x, z: who.z } : end), dir, until: adventure.now + KNIVES.lies };
    state.out.push(knife);
    tell(adventure, where(knife));
  } });
}
/** The Silver Sword's right click. */
export const throwKnife = (adventure: Adventure, player: Player, piece: SlotBuild, dir: number, blow: Blow, reach: number) => { toss(adventure, player, piece, dir, 'free', { blow, reach }); };
const where = ({ id, by, who, x, z, dir, free }: Out): OffhandNews => (who ? { t: 'stuck', id, by: by.id, who: idOf(who), x: round(x), z: round(z), dir: round(dir), ...(free && { free }) } : { t: 'lies', id, by: by.id, x: round(x), z: round(z), dir: round(dir) });
/** Those that come back do so at once, all from one enemy together. */
function comeBack(adventure: Adventure) {
  const state = stateOf(adventure), { now } = adventure, gone: number[] = [], back = new Map<Player, Map<Enemy | number, Out[]>>();
  state.out = state.out.filter(knife => {
    const { by, who } = knife;
    if (who && alive(adventure, who)) { knife.x = who.x; knife.z = who.z; }
    // An enemy that is far away is out of the fight, and nobody should have to look for it.
    const stays = now < knife.until && (who ? alive(adventure, who) && far(knife, by) < KNIVES.lost : isDown(adventure, by) || far(knife, by) > KNIVES.near);
    if (!stays && knife.free) gone.push(knife.id);
    else if (!stays) { const mine = back.get(by) ?? back.set(by, new Map()).get(by)!, from = who ?? knife.id; mine.set(from, [...(mine.get(from) ?? []), knife]); }
    return stays;
  });
  if (gone.length) tell(adventure, { t: 'gone', ids: gone });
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
/** Several at once, next to each other, from a patch. They are gone after they hit. */
export function fan(adventure: Adventure, player: Player, dir: number, power: number, elements: readonly Element[]) {
  const { weapon } = buildOf(adventure, player).slots;
  if (!weapon) return;
  const piece: SlotBuild = { ...weapon, item: 'silver_knives', elements, element: elements[0] ?? null, stronger: power, efficacy: 1, bigger: 1, twice: false, mends: false };
  for (let i = 0; i < FAN.many; i++) toss(adventure, player, piece, dir + (i - (FAN.many - 1) / 2) * FAN.apart, 'spare');
}
const fling: Ability = {
  wait: KNIVES.wait,
  use(adventure, player, { dir }, piece) {
    const mine = knivesOf(adventure, player), own = mine.left > 0;
    if (!own && !mine.spare) return false;
    if (own) mine.left--; else mine.spare = false;
    toss(adventure, player, piece, dir, own ? 'own' : 'spare');
    count(adventure, player);
    return true;
  },
};
STRUCK.push((adventure, { player, who, damage }) => {
  const { offhand, weapon } = buildOf(adventure, player).slots, knives = offhand?.item === 'silver_knives' ? offhand : SPIRIT.on && weapon?.item === 'moonsliver' ? weapon : null;
  if (!knives) return;
  const stuck = stateOf(adventure).out.filter(o => o.by === player && o.who === who).length;
  if (stuck && alive(adventure, who)) harm(adventure, player, who, tenth(damage * KNIVES.each * knives.efficacy * stuck));
});

Object.assign(ABILITIES, { silver_knives: fling });
// One that goes where the blow went. It has the damage in LENT.hits.
LENDS.silver_knives = (adventure, player, piece, dir) => { toss(adventure, player, piece, dir, 'free'); };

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
