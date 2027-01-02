// The Silver Greatsword takes both hands, so the right mouse button belongs to it too: whoever holds it spins around and around with it, while they walk on, and cuts everyone around them once in every turn.
// The body begins to turn with the blade still up on the shoulder, whose weight then brings it down and out. It gains speed with every turn, and at the end its momentum carries it up again. It always takes the same time. The quicker the weapon, the more turns fit into it. It is of the second tier, see tiers.ts, and how hard and how far a turn cuts is its `special` in WEAPONS in combat.ts.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { clamp, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { cleave, isDown, special, STRUCK, SWUNG, WEAPONS, weaponOf, type Foe, type Struck, type Weapon } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import type { Imp } from './imps';

/** wait: the cooldown, in milliseconds. turns: how many there are without anything that makes the weapon quicker. walks: how fast they walk meanwhile. flings: how hard the last turn pushes everyone away. runs: how much further the blade goes after its last cut, in radians, while it comes up. The sliders of ?test=feel change these. */
export const SPIN = { wait: 8000, turns: 5, walks: 0.9, flings: 5, runs: 5.6 };
const TURN = Math.PI * 2, blow = (): Weapon['moves'][number] => WEAPONS.frostfang.special, LAST = WEAPONS.frostfang.moves.length - 1;
/** How many whole turns there are, and which part of its damage each cut does. Half a turn too few or too many goes into the damage, so nothing that makes the weapon quicker is ever lost. */
export function turnsOf(quick: number): { many: number; each: number } {
  const all = SPIN.turns * quick, many = Math.max(1, Math.round(all));
  return { many, each: all / many };
}
/** Where the blade's way begins, from the way they looked, as the body begins to turn with the blade up on the shoulder. */
export const RAISED = -1.9;
/** How it gains speed, as a power of time (2 would be evenly), and how it runs out. */
const GAINS = 1.8, FADES = 2.2;
/** Which way it points once it has come down, behind them in their first turn. From here it cuts, and all turns are counted from here. */
export const DRAWN = 2.2;
/** The heavy blade gains speed until the last turn begins, which is its fastest moment. From there nobody drives it any more, and it gets slower and slower until it lies still, a little past the last full turn. All of it takes the same time, however many turns there are.
 * gains, runs: how far it goes in each of the two parts, in radians. up, down: how long they take. most: its highest speed, in radians for each millisecond. */
function paceOf(many: number) {
  const { contact, time } = blow(), last = TURN * Math.min(1, many / 2), gains = DRAWN - RAISED + TURN * many - last, runs = last + SPIN.runs, most = (GAINS * gains + FADES * runs) / (time - contact);
  return { from: contact, gains, runs, most, up: GAINS * gains / most, down: FADES * runs / most };
}
/** Which way the blade points so many milliseconds into the special, counted on over all turns, also while it is still up or already up again. */
export function bladeWay(ms: number, many: number): number {
  const { from, gains, runs, up, down } = paceOf(many), t = Math.max(0, ms - from);
  return RAISED + (t < up ? gains * (t / up) ** GAINS : gains + runs * (1 - (1 - clamp((t - up) / down)) ** FADES));
}
/** How fast it is then, from 0 to 1 for its fastest moment, and how much of its running out is over. */
export function bladeSpeed(ms: number, many: number): { speed: number; out: number } {
  const { from, up, down } = paceOf(many), t = Math.max(0, ms - from), out = clamp((t - up) / down);
  return { speed: t < up ? (t / up) ** (GAINS - 1) : (1 - out) ** (FADES - 1), out };
}
/** When so many turns are full, in milliseconds into the special. */
export function fullAt(turns: number, many: number): number {
  const { from, gains, runs, up, down } = paceOf(many), way = DRAWN - RAISED + TURN * Math.max(0, turns);
  return from + (way <= gains ? up * (way / gains) ** (1 / GAINS) : up + down * (1 - (1 - (way - gains) / runs) ** (1 / FADES)));
}
/** Where the blade is for whatever it cuts: nowhere before it is down, and no further than its last turn. */
export const cutsTo = (ms: number, many: number) => Math.max(DRAWN, Math.min(DRAWN + TURN * many, bladeWay(ms, many)));
/** From when until when it cuts: from when it is down until the last turn is full. */
export const spinning = (many: number = SPIN.turns) => { const from = fullAt(0, many); return { from, for: fullAt(many, many) - from }; };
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
      const { was, many, each, dir, met, last } = spin, { damage, stagger, push, reach = 0 } = blow(), end = DRAWN + TURN * many, is = cutsTo(adventure.now - spin.at, many);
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
