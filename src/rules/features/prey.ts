// The closest enemies worth fighting, for the goal of the first level (goals.ts). While XP was missing it led only to the shrine, where nobody could do anything yet.
import type { Adventure } from '../adventure';
import { levelThere } from '../hard-places';
import { far } from '../numbers';
import type { Player } from '../world';
import { areDensPlanned, densOf } from './combat';
import type { Den } from './dens';
import { canLevelUp, levelOf } from './levels';

export interface Prey { readonly x: number; readonly z: number }
/** Their home may be in ground so many levels above somebody's own. */
const ABOVE = 1;
/** Another home has to be this much closer, in tiles, before the goal moves on while the last one still has enemies. */
const CLOSER = 20;
const sent = new WeakMap<Player, Den>();

/** Null for whoever has the XP for the next level, and above the first one, where no goal asks for it. */
export function preyFor(adventure: Adventure, player: Player): Prey | null {
  const level = levelOf(adventure, player);
  if (level > 1 || !adventure.intro || canLevelUp(adventure, player) || !areDensPlanned(adventure)) return null;
  const { land, now } = adventure, side = land.beyond(player.x, player.z);
  // Strongholds, rare enemies and those who guard a puzzle are too strong for a first level.
  const lives = (den: Den) => (den.left > 0 || now >= den.due) && !den.big && !den.rare && !den.post && land.beyond(den.x, den.z) === side && (levelThere(land, den.x, den.z) ?? 1) <= level + ABOVE;
  let best: Den | null = null, least = Infinity;
  for (const den of densOf(adventure).all) { const away = far(den, player); if (away < least && lives(den)) { best = den; least = away; } }
  const last = sent.get(player);
  if (last && lives(last) && far(last, player) < least + CLOSER) best = last;
  if (best) sent.set(player, best); else sent.delete(player);
  return best && { x: Math.round(best.x), z: Math.round(best.z) };
}
