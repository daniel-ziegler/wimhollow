// The Silver Greatsword takes both hands, so the right mouse button belongs to it too: whoever holds it spins around and around with it, while they walk on, and cuts everyone around them once in every turn.
// It always takes the same time. The quicker the weapon, the more turns fit into it. It is of the second tier, see tiers.ts, and how hard and how far a turn cuts is its `special` in WEAPONS in combat.ts.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { clamp, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { cleave, isDown, special, STRUCK, SWUNG, WEAPONS, weaponOf, type Foe, type Struck, type Weapon } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import type { Imp } from './imps';

/** wait: the cooldown, and ends: how long it takes to come to rest after the last turn, both in milliseconds. turns: how many there are without anything that makes the weapon quicker. walks: how fast they walk meanwhile. flings: how hard the last turn pushes everyone away. The sliders of ?test=feel change these. */
export const SPIN = { wait: 8000, ends: 380, turns: 5, walks: 0.9, flings: 5 };
const TURN = Math.PI * 2, blow = (): Weapon['moves'][number] => WEAPONS.frostfang.special, LAST = WEAPONS.frostfang.moves.length - 1;
/** Between which moments of the special they turn. */
export const spinning = () => { const { contact, time } = blow(); return { from: contact, for: time - contact - SPIN.ends }; };
/** How many whole turns there are, and which part of its damage each cut does. Half a turn too few or too many goes into the damage, so nothing that makes the weapon quicker is ever lost. */
export function turnsOf(quick: number): { many: number; each: number } {
  const all = SPIN.turns * quick, many = Math.max(1, Math.round(all));
  return { many, each: all / many };
}
/** Which way the blade points as the first turn begins, from the way they looked: drawn back beside them. */
export const DRAWN = -2;
/** So much of the time it takes to get up to speed. */
const SETS_OFF = 0.1;
/** Which way the blade points so many milliseconds into the special, counted on over all turns. It sets off softly and then goes evenly until the last turn is full. */
export function bladeWay(ms: number, many: number): number {
  const { from, for: long } = spinning(), t = clamp((ms - from) / long);
  return DRAWN + TURN * many * (t < SETS_OFF ? t * t / (2 * SETS_OFF) : t - SETS_OFF / 2) / (1 - SETS_OFF / 2);
}
/** Whether the blade came past this way between two moments. */
export const passes = (way: number, was: number, is: number) => Math.floor((is - way) / TURN) > Math.floor((was - way) / TURN);

interface Spin { at: number; dir: number; dashes: number; many: number; each: number; /** Where the blade was a step ago. */ was: number; /** Whom this turn cut. */ met: Map<Imp | Foe, Struck>; /** Where the blade last cut each of them. */ last: Map<Imp | Foe, number> }
const spins = new WeakMap<Adventure, Map<Player, Spin>>();
const spinsIn = (adventure: Adventure) => spins.get(adventure) ?? spins.set(adventure, new Map()).get(adventure)!;

const twirl: Ability = {
  get wait() { return SPIN.wait; },
  use(adventure, player, { dir, power }, piece) {
    const { now } = adventure, { many, each } = turnsOf(piece.quicker);
    return special(adventure, player, dir, () => { spinsIn(adventure).set(player, { at: now, dir, dashes: player.dashes, many, each: each * power, was: DRAWN, met: new Map(), last: new Map() }); }, { turns: many });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { frostfang: twirl });

/** A turn is full. Whatever comes on top of a blow does so once for all that it cut, as with any swing, and the last turn counts as the end of a combo. */
function turned(adventure: Adventure, player: Player, spin: Spin, move: number) {
  const { damage } = blow(), hit = [...spin.met.values()];
  spin.met.clear();
  for (const struck of hit) for (const heard of STRUCK) heard(adventure, { ...struck, move });
  for (const heard of SWUNG) heard(adventure, { player, damage: hit[0]?.damage ?? round(damage * spin.each), dir: spin.dir, move });
}

export const twirling: Feature = {
  gear: true,
  left(adventure, player) { spinsIn(adventure).delete(player); },
  step(adventure) {
    for (const [player, spin] of spinsIn(adventure)) {
      const over = () => { spinsIn(adventure).delete(player); };
      // A dash is the way out of it.
      if (isDown(adventure, player) || player.dashes !== spin.dashes || weaponOf(wornBy(adventure, player)) !== 'frostfang') { over(); continue; }
      const { was, many, each, dir, met, last } = spin, { damage, stagger, push, reach = 0 } = blow(), is = bladeWay(adventure.now - spin.at, many), end = DRAWN + TURN * many;
      const turnOf = (way: number) => Math.floor((way - DRAWN) / TURN + 1e-6), nth = turnOf(was), closing = nth === many - 1, { most } = WEAPONS.frostfang;
      for (const struck of cleave(adventure, player, reach, (who, way) => {
        // Whoever goes around with the blade isn't cut twice in one turn.
        if (met.size >= most || !passes(way - dir, was, is) || is - (last.get(who) ?? -Infinity) < TURN / 2) return null;
        last.set(who, is);
        return { damage: damage * each, stagger, push: closing ? SPIN.flings : push };
      })) met.set(struck.who, struck);
      spin.was = is;
      if (turnOf(is) > nth) turned(adventure, player, spin, closing ? LAST : LAST - 1);
      if (is >= end - 1e-6) over();
    }
  },
};
