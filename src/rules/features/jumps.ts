// What a Honey Drop does for hits, on trial with the rule that patches help all they touch (TENDS in rules/patch-touch.ts): part of each hit jumps on to the nearest other enemy. What jumped never jumps again and sets nothing off. Heals jump in healed-more.ts.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import { TENDS } from '../patch-touch';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, harm, STRUCK, type Foe } from './combat';
import { bendBeam } from './healing';
import { soonAfter, tellJump } from './healing-wisp';
import type { Imp } from './imps';
import { dealsAs } from './sources';

/** The nearest other enemy, or null. */
export const nextFoe = (adventure: Adventure, from: Imp | Foe) => enemiesNear(adventure, from, TENDS.jumps.hits).find(who => who !== from && !('aside' in who && who.aside)) ?? null;
/** A burst jumps on, if a patch says so. Returns whom it got to. */
export function jumpOn(adventure: Adventure, player: Player, from: Imp | Foe, damage: number, by: 'pod'): Imp | Foe | null {
  const { jumps = 0 } = buildOf(adventure, player).tends[by], to = jumps ? nextFoe(adventure, from) : null;
  if (to) dealsAs('patch', () => { harm(adventure, player, to, round(damage * jumps)); });
  return to;
}
/** So long after a blow, in milliseconds. */
const AFTER = 170;
STRUCK.push((adventure, { player, who, damage }) => {
  const { jumps = 0 } = buildOf(adventure, player).tends.weapon, to = jumps ? nextFoe(adventure, who) : null, from = { x: who.x, z: who.z };
  if (!to) return;
  const bent = bendBeam(adventure, player, { foe: who }, { foe: to });
  soonAfter(adventure, player, bent ? 0 : AFTER, () => {
    if (!enemiesNear(adventure, to, 0.5).includes(to)) return;
    if (!bent) tellJump(adventure, player, from, to);
    dealsAs('patch', () => { harm(adventure, player, to, round(damage * jumps)); });
  });
});
