// What the supporter's patches add to everything that their weapon and their Healing Wisp heal, on trial (TENDS in rules/patch-touch.ts). Without that rule no patch has any of it.
import type { Adventure, Note } from '../adventure';
import { TENDS } from '../patch-touch';
import type { Player } from '../world';
import { buildOf } from './build';
import { isDown } from './combat';
import { BRIGHTER } from './glow';
import { HEALED, heal, isHurt, isLast, neediest } from './healing';
import { sendBead, TICKED } from './healing-wisp';
import { givePlate } from './tough';

/** Until when somebody hits harder. */
const all = new WeakMap<Player, number>();
BRIGHTER.push((adventure, player) => ((all.get(player) ?? 0) > adventure.now ? TENDS.bright.stronger : 0));
/** much: what they really got. whole: it is one that counts for plates, so that quick small heals don't bring one each. */
function tend(adventure: Adventure, by: Player, friend: Player, much: number, from: 'weapon' | 'wisp', whole: boolean) {
  const { jumps = 0, bright = 0, plates = 0 } = buildOf(adventure, by).tends[from];
  if (isDown(adventure, friend)) return;
  if (jumps && much > 0) {
    const next = neediest(adventure, friend, TENDS.jumps.reach, [friend]);
    // It goes by what one got, and what jumped never jumps again.
    if (next && isHurt(adventure, next)) { sendBead(adventure, friend, next); heal(adventure, by, next, much * jumps, 'balm', null); }
  }
  if (bright) {
    const had = all.get(friend) ?? 0, until = adventure.now + TENDS.bright.lasts;
    all.set(friend, until);
    if (had < until - 500) adventure.news('healing', { glow: friend.id, ms: TENDS.bright.lasts } as Note);
  }
  if (plates && whole) givePlate(adventure, friend, plates);
}
HEALED.push((adventure, { player, friend, much, pulse }) => { if (adventure.gear) tend(adventure, player, friend, much, 'weapon', isLast(adventure, player, pulse)); });
TICKED.push((adventure, by, to, much, first) => { tend(adventure, by, to, much, 'wisp', first); });
