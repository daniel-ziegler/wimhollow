// What the dishes with something from an enemy do in a fight, in worlds with gear. The sausage draws small enemies to whoever ate it, the egg strikes all around them now and then, and the cheese softens some of what hits them. The honey's bee is in bee.ts.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { enemiesNear, harm, HURTS, isDown, STRUCK } from './combat';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { fights } from './stars';
import { dealsAs } from './sources';

export { LURE } from './lure';
/** Every so many swings that hit somebody, whoever is this close and fights takes so much damage. One swing is one hit, however many it meets. */
export const WHIRLS = { hits: 8, reach: 2, damage: 12 } as const;
/** Of every so many hits that someone takes, one hurts them only this part. */
export const SOFTENS = { hits: 4, keeps: 0.5 } as const;
/** puff: whom the wool saved from half a hit. whirl: who struck all around them. */
export interface LarderNews { puff?: number; whirl?: number }

interface Count { struck: number; /** When the last hit that counted was. */ at: number; whirls: boolean; taken: number }
const counts = new WeakMap<Player, Count>();
const countOf = (player: Player): Count => counts.get(player) ?? counts.set(player, { struck: 0, at: -1, whirls: false, taken: 0 }).get(player)!;
const tell = (adventure: Adventure, news: LarderNews) => { adventure.news('larder', news as unknown as Note); };

STRUCK.push((adventure, { player }) => {
  if (!fedOf(player).whirls) return;
  const mine = countOf(player);
  if (mine.at === adventure.now) return;
  mine.at = adventure.now;
  // Struck in the next step, after everything that the blow itself does.
  if (++mine.struck % WHIRLS.hits === 0) mine.whirls = true;
});
HURTS.push((adventure, player, damage) => {
  if (!fedOf(player).softens || ++countOf(player).taken % SOFTENS.hits) return damage;
  tell(adventure, { puff: player.id });
  return round(damage * SOFTENS.keeps);
});

export const larder: Feature = {
  gear: true,
  step(adventure) {
    for (const player of adventure.players.values()) {
      const mine = counts.get(player);
      if (!mine) continue;
      const { whirls, softens } = fedOf(player);
      if (!whirls && !softens) { counts.delete(player); continue; }
      if (!mine.whirls) continue;
      mine.whirls = false;
      if (isDown(adventure, player)) continue;
      tell(adventure, { whirl: player.id });
      for (const who of enemiesNear(adventure, player, WHIRLS.reach)) if (fights(who) && far(who, player) <= WHIRLS.reach + 1) dealsAs('food', () => { harm(adventure, player, who, WHIRLS.damage); });
    }
  },
};
