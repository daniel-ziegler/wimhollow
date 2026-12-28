// What a piece really does with everything that is attached to it: each hit of a combo as an enemy feels it, each heal, each cooldown.
// The tooltips (stats.ts) and the board (board-text.ts) both read it, so they always say the same. Every number comes from the rules, and tests/shown-numbers.test.ts compares them with what the game does.
import { HELPING, sweepHeals } from '../../rules/helping';
import { finalePower } from '../../rules/features/finale';
import { CLOVER, TRAIL } from '../../rules/features/boots';
import { LENT } from '../../rules/features/buckle';
import type { Element, SlotBuild } from '../../rules/features/build';
import { isWeapon, moveIn, WEAPONS } from '../../rules/features/combat';
import { FIRE, grows, LIFE, LIGHTNING, STRENGTH, THROW, TWICE } from '../../rules/features/elements';
import { BALM, mendsWith, SICKLE, staffOf } from '../../rules/features/healing';
import { KNIVES } from '../../rules/features/offhands';
import { GUARD } from '../../rules/features/shield';
import { itemInfo, type ItemId } from '../../rules/items';
import { SPIRIT } from '../../rules/spirit';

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
export const plain = (item: ItemId): SlotBuild => ({ item, elements: [], element: null, efficacy: 1, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false });
const tenth = (n: number) => Math.round(n * 10) / 10;
/** What a burn adds to a hit. It comes in bites, and each is rounded. */
const burns = (damage: number) => tenth(tenth(damage * FIRE.part / FIRE.bites) * FIRE.bites);
const jumps = (damage: number) => tenth(damage * LIGHTNING.part);
/** On top of the last hit of a combo. */
export const LAST = { fire: FIRE.third, lightning: LIGHTNING.bolt } as const;
/** What a combo steals from one enemy, hit by hit. At first there is room for a whole second of it, and that fills up again as the combo goes on. */
function steals(hits: readonly number[], gaps: readonly number[], efficacy: number): number[] {
  const { part } = LIFE.steal, most = LIFE.steal.most * efficacy;
  let room: number = most;
  return hits.map((damage, i) => { const much = Math.min(room, damage * part); room = Math.min(most, room - much + gaps[i]! / 1000 * most); return much; });
}
/** The Birch Bow's second shot is two arrows, and both hit whoever stands there. */
const arrowsIn = (item: ItemId, move: number) => (item === 'ramhorn_bow' && move === 1 ? 2 : 1);
/** Things that happen twice with a Twin Cherry, the second time weaker. */
const again = (n: number, twice: boolean) => (twice ? [tenth(n), tenth(n * TWICE.part)] : [tenth(n)]);
/** A main hand and a shield don't act twice with it: they are this much stronger. */
export const powerOf = ({ stronger, twice }: SlotBuild) => stronger * (twice ? 1 + TWICE.part : 1);
/** Elements that add something to the hit itself. With the newer gear they put stacks on whoever is hit instead, which effects.ts tells. */
const instant = (elements: readonly Element[]): readonly Element[] => (SPIRIT.on ? [] : elements);
/** What an element adds to a hit that isn't a main hand's own. */
const withElement = (damage: number, all: readonly Element[]) => { const elements = instant(all); return  ({ deals: [tenth(damage + (elements.includes('fire') ? burns(damage) : 0))], ...(elements.includes('lightning') && { jumps: [jumps(damage)] }) }); };

export function numbersOf(piece: SlotBuild): Numbers {
  const { item, elements, efficacy, stronger, quicker, bigger, twice, mends, finales = 0, grander } = piece, [fire, lightning] = [instant(elements).includes('fire'), instant(elements).includes('lightning')], life = elements.includes('life'), grown = grows(efficacy), power = powerOf(piece), wait = itemInfo(item).dash?.recharge ?? 0;
  const all = { bigger, ...(mends && { balm: BALM.heals }) }, dash = { wait: wait / quicker, charges: (itemInfo(item).dash?.charges ?? 0) + (twice ? 1 : 0) };
  if (isWeapon(item)) {
    const staff = staffOf(item), { moves } = WEAPONS[item], own = staff ? staff.pulses.map(p => p.damage) : moves.map(m => m.damage), combo = own.map((damage, i) => ({ damage, of: i, power }));
    // Each finale is the last hit again, or a whole beam, see finale.ts.
    for (let nth = 1; nth <= finales; nth++) combo.push(...(staff ? own : own.slice(-1)).map((damage, i) => ({ damage, of: staff ? i : own.length - 1, power: power * finalePower(nth, grander) })));
    const hits = combo.map(h => tenth(h.damage * h.power)), ends = (i: number) => combo[i]!.of === own.length - 1, times = [...moves.map((_, i) => moveIn(item, i)), ...Array.from({ length: finales }, (_, i) => moveIn(item, moves.length - 1, i + 1, i + 1 < finales))].map(m => m.time / quicker), stolen = life && !SPIRIT.on && !staff ? steals(hits.map((n, i) => n * arrowsIn(item, combo[i]!.of)), times, efficacy) : [];
    const mends = mendsWith(piece), heals = hits.map((_, i) => tenth((mends && staff ? staff.pulses[combo[i]!.of]!.heals * combo[i]!.power * (piece.friends ?? 1) : piece.friends && item === 'storm_staff' && ends(i) ? HELPING.twirl * combo[i]!.power * piece.friends : item === 'harvest_sickle' && ends(i) && (mends || piece.friends) ? (piece.friends ? sweepHeals() * piece.friends : SICKLE.heals) * power : 0) + (stolen[i] ?? 0) + (staff && life && ends(i) ? grown : 0)));
    return {
      ...all, time: times.reduce((sum, t) => sum + t, 0),
      deals: hits.map((n, i) => tenth((n + (fire ? burns(n) : 0)) * arrowsIn(item, combo[i]!.of) + (ends(i) ? tenth(((fire ? LAST.fire : 0) + (lightning ? LAST.lightning : 0)) * efficacy) : 0))),
      ...(lightning && { jumps: hits.map(jumps) }), ...(heals.some(h => h) && { heals }), ...(staff && life && { grows: grown }), ...(stolen.length && { stolen: stolen.reduce((a, b) => a + b, 0) }),
    };
  }
  switch (item as ItemId) {
    case 'acorn_shield': {
      const extra = STRENGTH * power;
      return { ...all, wait: GUARD.wait / quicker, deals: [tenth(tenth(GUARD.damage * power) + (fire ? burns(extra) : 0))], ...(lightning && { jumps: [jumps(extra)] }), ...(life && { heals: [grown], grows: grown }) };
    }
    case 'silver_knives': return { ...all, wait: KNIVES.wait / quicker, ...withElement(tenth(KNIVES.damage * power), elements) };
    case 'leather_boots': return { ...all, ...dash, ...(elements.length && { deals: [tenth(TRAIL.damage * stronger)] }) };
    case 'clover_boots': return { ...all, ...dash, ...(elements.length && withElement(tenth(CLOVER.damage * stronger), elements)), ...(life && !SPIRIT.on && { heals: [grown], grows: grown }) };
    case 'life_pendant': { const [first = 0, ...more] = again(LIFE.heals * stronger, twice); return { ...all, wait: THROW.every / quicker, heals: [tenth(first + grown), ...more], grows: grown }; }
    case 'fire_pendant': case 'lightning_pendant': return { ...all, wait: THROW.every / quicker, deals: again(THROW.damage * stronger, twice), near: again(THROW.near * stronger, twice) };
  }
  return all;
}

/** The small move that this piece lends through a Buckle. */
export function lentBy(piece: SlotBuild): Numbers {
  const power = powerOf(piece), hit = LENT.hits[piece.item], heals = (mendsWith(piece) && LENT.heals[piece.item]) || 0;
  return { bigger: piece.bigger, ...(hit && withElement(tenth(hit.damage * power), piece.elements)), ...(heals && { heals: [tenth(heals * power)] }), ...(hit && !SPIRIT.on && piece.elements.includes('life') && { grows: grows(piece.efficacy) }) };
}
