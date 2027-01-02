// What patches add to every hit of a main hand: a Lucky Penny's critical hits, a Stag Beetle's extra damage to enemies who are almost beaten, and a Mosquito's Life Steal. Only in worlds with gear.
// It goes by the blows that landed, so it works the same for blades, bows and staffs.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import { NEW } from '../new-board';
import { TANK } from '../tank-trial';
import type { Player } from '../world';
import { acted, buildOf } from './build';
import { harm, STRUCK, type Foe, type Struck } from './combat';
import { steal } from './elements';
import type { Feature } from './feature';
import type { Imp } from './imps';
import { fullHealth, kindOf } from './kinds';

/** Only on the page with the Black Cat: where a critical hit landed. */
export interface KeenNews { crit: readonly [number, number] }
/** Called for each critical hit. */
export const CRITS: ((adventure: Adventure, player: Player) => void)[] = [];
/** crit: how much more a critical hit does, 1 is twice as much. low: below this part of its health an enemy is almost beaten. most: no chance gets higher. */
export const KEEN = { crit: 1, low: 0.35, most: 0.75 } as const;

const blows = new WeakMap<Adventure, Map<Player, Struck[]>>();
const blowsIn = (adventure: Adventure) => blows.get(adventure) ?? blows.set(adventure, new Map()).get(adventure)!;
/** The part of its health that an enemy has left. */
const leftOf = (adventure: Adventure, who: Imp | Foe) => ('kind' in who ? who.hp / fullHealth(kindOf(who), who, adventure.gear) : who.left ?? 1);

STRUCK.push((adventure, struck) => {
  const { crits, finishes, steals } = buildOf(adventure, struck.player).slots.weapon ?? {};
  if (!steals && !crits && !finishes) return;
  const all = blowsIn(adventure), mine = all.get(struck.player);
  if (mine) mine.push(struck); else all.set(struck.player, [struck]);
});

export const keen: Feature = {
  gear: true,
  left(adventure, player) { blowsIn(adventure).delete(player); },
  step(adventure) {
    const all = blowsIn(adventure);
    for (const [player, hit] of all) {
      const { steals = 0, crits = 0, finishes = 0 } = buildOf(adventure, player).slots.weapon ?? {}, crit = crits > 0 && adventure.random() < Math.min(NEW.on ? 1 : KEEN.most, crits);
      let finished = false;
      for (const { who, damage } of hit) {
        const low = finishes > 0 && leftOf(adventure, who) < KEEN.low, more = (crit ? KEEN.crit : 0) + (low ? finishes : 0);
        finished ||= low;
        if (more) harm(adventure, player, who, round(damage * more));
      }
      if (crit) { acted(adventure, player, 'lucky_penny'); if ((TANK.cat || NEW.on) && hit[0]) adventure.news('keen', { crit: [round(hit[0].who.x), round(hit[0].who.z)] } satisfies KeenNews as unknown as Note, player); for (const heard of CRITS) heard(adventure, player); }
      if (finished) acted(adventure, player, 'stag_beetle');
      if (steals) steal(adventure, player, hit.map(h => ({ ...h, damage: h.damage * (crit ? 1 + KEEN.crit : 1) })), steals);
    }
    all.clear();
  },
};
