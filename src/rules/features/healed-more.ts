// What the supporter's patches add to everything that their weapon and their Healing Wisp heal, on trial (TENDS in rules/patch-touch.ts). Without that rule no patch has any of it. What jumps on between enemies is in jumps.ts.
import type { Adventure } from '../adventure';
import { TENDS } from '../patch-touch';
import type { Player } from '../world';
import { buildOf } from './build';
import { HURTS, isDown } from './combat';
import { BRIGHTER } from './glow';
import { far } from '../numbers';
import { bendBeam, HEALED, heal, isHurt, isLast } from './healing';
import { showCandles, TICKED, wispOn } from './healing-wisp';
import { givePlate } from './tough';

/** Each one's candles: whose they are and what healed, and until when they burn. */
const all = new WeakMap<Player, Map<string, { much: number; until: number }>>();
const burning = (adventure: Adventure, player: Player) => Math.min(TENDS.candle.most, [...all.get(player)?.values() ?? []].reduce((sum, c) => sum + (c.until > adventure.now ? c.much : 0), 0));
BRIGHTER.push((adventure, player) => (TENDS.candle.gives === 'stronger' ? burning(adventure, player) : 0));
HURTS.push((adventure, player, damage) => (TENDS.candle.gives === 'guards' ? damage * (1 - burning(adventure, player)) : damage));
function light(adventure: Adventure, by: Player, friend: Player, much: number, from: string) {
  const mine = all.get(friend) ?? all.set(friend, new Map()).get(friend)!, until = adventure.now + TENDS.candle.lasts;
  for (const [key, c] of mine) if (c.until <= adventure.now) mine.delete(key);
  // The same source only keeps its own burning.
  const had = mine.get(`${by.id} ${from}`);
  mine.set(`${by.id} ${from}`, { much, until });
  if (!had || until - had.until > 400) showCandles(adventure, friend, [...mine.values()].map(c => c.until - adventure.now));
}
/** much: what they really got. whole: it is an ability, so a Finisher or the first moment of a wisp, and not every small heal brings a plate. */
function tend(adventure: Adventure, by: Player, friend: Player, much: number, from: 'weapon' | 'wisp', whole: boolean) {
  const { jumps = 0, candle = 0, plates = 0 } = buildOf(adventure, by).tends[from];
  if (isDown(adventure, friend)) return;
  if (jumps && much > 0) {
    // It goes by what one got, and what jumped never jumps again.
    const [next] = [...adventure.players.values()].filter(p => p !== friend && !isDown(adventure, p) && isHurt(adventure, p) && far(p, friend) <= TENDS.jumps.heals).sort((a, b) => far(a, friend) - far(b, friend));
    if (next) {
      heal(adventure, by, next, much * jumps, 'balm', null);
      if (from === 'wisp' || !bendBeam(adventure, by, { to: friend }, { to: next })) wispOn(adventure, friend, next);
    }
  }
  if (candle) light(adventure, by, friend, candle, from);
  if (plates && whole && friend !== by) givePlate(adventure, friend, plates);
}
HEALED.push((adventure, { player, friend, much, pulse }) => { if (adventure.gear) tend(adventure, player, friend, much, 'weapon', isLast(adventure, player, pulse)); });
TICKED.push((adventure, by, to, much, first) => { tend(adventure, by, to, much, 'wisp', first); });
