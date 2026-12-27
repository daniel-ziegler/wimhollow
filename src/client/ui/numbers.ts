// What a piece really does with everything that is attached to it: each hit of a combo as an enemy feels it, each heal, each cooldown.
// The tooltips (stats.ts) and the board (board-text.ts) both read it, so they always say the same. Every number comes from the rules, and tests/shown-numbers.test.ts compares them with what the game does.
import { CLOVER, TRAIL } from '../../rules/features/boots';
import { LENT } from '../../rules/features/buckle';
import type { Element, SlotBuild } from '../../rules/features/build';
import { isWeapon, WEAPONS } from '../../rules/features/combat';
import { FIRE, LIFE, LIGHTNING, STRENGTH, THROW, TWICE } from '../../rules/features/elements';
import { BALM, SICKLE, staffOf } from '../../rules/features/healing';
import { KNIVES } from '../../rules/features/offhands';
import { BOOMERANG, GLOVE, POT, WHIP } from '../../rules/features/thistle-offhands';
import { GUARD } from '../../rules/features/shield';
import { itemInfo, type ItemId } from '../../rules/items';

export interface Numbers {
  /** For each hit of a combo, or each throw: all that the nearest enemy takes. */
  deals?: readonly number[];
  /** The same for the enemies close to it, where that is less. */
  near?: readonly number[];
  /** What lightning does to each enemy that it jumps on to. */
  jumps?: readonly number[];
  /** Health for each hit, pulse or light, for each person who gets it. */
  heals?: readonly number[];
  /** How much of that comes bit by bit, and only once at a time. */
  grows?: number;
  /** How much of it is stolen life, which has a limit for each second. */
  stolen?: number;
  /** What the Balm Leaf adds in its own moments, so it isn't in `heals`. */
  balm?: number;
  /** One combo, and one cooldown, in milliseconds. */
  time?: number; wait?: number;
  /** Dashes in a row. */
  charges?: number;
  /** 1.3 is 30% further and wider. */
  bigger: number;
}
/** A piece with nothing attached. */
export const plain = (item: ItemId): SlotBuild => ({ item, element: null, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false });
const tenth = (n: number) => Math.round(n * 10) / 10;
/** What a burn adds to a hit. It comes in bites, and each is rounded. */
const burns = (damage: number) => tenth(tenth(damage * FIRE.part / FIRE.bites) * FIRE.bites);
const jumps = (damage: number) => tenth(damage * LIGHTNING.part);
/** On top of the last hit of a combo. */
export const LAST = { fire: FIRE.third, lightning: LIGHTNING.bolt } as const;
/** What a combo steals from one enemy, hit by hit. At first there is room for a whole second of it, and that fills up again as the combo goes on. */
function steals(hits: readonly number[], gaps: readonly number[]): number[] {
  const { part, most } = LIFE.steal;
  let room: number = most;
  return hits.map((damage, i) => { const much = Math.min(room, damage * part); room = Math.min(most, room - much + gaps[i]! / 1000 * most); return much; });
}
/** The Silver Bow's second shot is two arrows, and both hit whoever stands there. */
const arrowsIn = (item: ItemId, move: number) => (item === 'ramhorn_bow' && move === 1 ? 2 : 1);
/** Things that happen twice with a Twin Cherry, the second time weaker. */
const again = (n: number, twice: boolean) => (twice ? [tenth(n), tenth(n * TWICE.part)] : [tenth(n)]);
/** A main hand and a shield don't act twice with it: they are this much stronger. */
export const powerOf = ({ stronger, twice }: SlotBuild) => stronger * (twice ? 1 + TWICE.part : 1);
/** What an element adds to a hit that isn't a main hand's own. */
const withElement = (damage: number, element: Element | null) => ({ deals: [tenth(damage + (element === 'fire' ? burns(damage) : 0))], ...(element === 'lightning' && { jumps: [jumps(damage)] }) });

export function numbersOf(piece: SlotBuild): Numbers {
  const { item, element, stronger, quicker, bigger, twice, mends } = piece, power = powerOf(piece), wait = itemInfo(item).dash?.recharge ?? 0;
  const all = { bigger, ...(mends && { balm: BALM.heals }) }, dash = { wait: wait / quicker, charges: (itemInfo(item).dash?.charges ?? 0) + (twice ? 1 : 0) };
  if (isWeapon(item)) {
    const staff = staffOf(item), { moves } = WEAPONS[item], hits = (staff ? staff.pulses.map(p => p.damage) : moves.map(m => m.damage)).map(n => tenth(n * power)), end = hits.length - 1, stolen = element === 'life' && !staff ? steals(hits.map((n, i) => n * arrowsIn(item, i)), moves.map(m => m.time / quicker)) : [];
    const heals = hits.map((_, i) => tenth((staff ? staff.pulses[i]!.heals * power : item === 'harvest_sickle' && i === end ? SICKLE.heals * power : 0) + (stolen[i] ?? 0) + (staff && element === 'life' && i === end ? LIFE.health : 0)));
    return {
      ...all, time: moves.reduce((sum, m) => sum + m.time, 0) / quicker,
      deals: hits.map((n, i) => tenth((n + (element === 'fire' ? burns(n) : 0)) * arrowsIn(item, i) + (element && element !== 'life' && i === end ? LAST[element] : 0))),
      ...(element === 'lightning' && { jumps: hits.map(jumps) }), ...(heals[end] && { heals }), ...(staff && element === 'life' && { grows: LIFE.health }), ...(stolen.length && { stolen: stolen.reduce((a, b) => a + b, 0) }),
    };
  }
  switch (item) {
    case 'acorn_shield': {
      const extra = STRENGTH * power;
      return { ...all, wait: GUARD.wait / quicker, deals: [tenth(tenth(GUARD.damage * power) + (element === 'fire' ? burns(extra) : 0))], ...(element === 'lightning' && { jumps: [jumps(extra)] }), ...(element === 'life' && { heals: [LIFE.health], grows: LIFE.health }) };
    }
    case 'thistle_boomerang': return { ...all, wait: BOOMERANG.wait / quicker, ...withElement(tenth(BOOMERANG.damage * power), element) };
    case 'thistle_whip': return { ...all, wait: WHIP.wait / quicker, ...withElement(tenth(WHIP.damage * power), element) };
    case 'thistle_pot': return { ...all, wait: POT.wait / quicker };
    case 'thistle_glove': return { ...all, wait: GLOVE.wait / quicker, ...withElement(tenth(GLOVE.damage * power), element) };
    case 'silver_knives': return { ...all, wait: KNIVES.wait / quicker, ...withElement(tenth(KNIVES.damage * power), element) };
    case 'leather_boots': return { ...all, ...dash, ...(element && { deals: [tenth(TRAIL.damage * stronger)] }) };
    case 'clover_boots': return { ...all, ...dash, heals: [tenth(CLOVER.heals * stronger)], ...(element && withElement(tenth(CLOVER.damage * stronger), element)), ...(element === 'life' && { grows: LIFE.health }) };
    case 'life_pendant': { const [first = 0, ...more] = again(LIFE.heals * stronger, twice); return { ...all, wait: THROW.every / quicker, heals: [tenth(first + LIFE.health), ...more], grows: LIFE.health }; }
    case 'fire_pendant': case 'lightning_pendant': return { ...all, wait: THROW.every / quicker, deals: again(THROW.damage * stronger, twice), near: again(THROW.near * stronger, twice) };
  }
  return all;
}

/** What a Bloom Staff's last pulse does to the enemies around the friend it heals. */
export const aroundFriend = ({ element, stronger }: SlotBuild) => (element === 'fire' ? burns(STRENGTH * stronger) : element === 'lightning' ? jumps(STRENGTH * stronger) : 0);
/** The small move that this piece lends through a Buckle. */
export function lentBy(piece: SlotBuild): Numbers {
  const power = powerOf(piece), hit = LENT.hits[piece.item], heals = LENT.heals[piece.item] ?? 0;
  return { bigger: piece.bigger, ...(hit && withElement(tenth(hit.damage * power), piece.element)), ...(heals && { heals: [tenth(heals * power)] }), ...(hit && piece.element === 'life' && { grows: LIFE.health }) };
}
