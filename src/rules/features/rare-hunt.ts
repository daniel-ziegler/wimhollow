// The rare enemy to hunt now, as a goal for whoever grows strong after the Tollstorm. Each is in another area every night (rares.ts), so it sends people somewhere else each time.
// One at a time: once it is beaten the next one, and after all three nothing more until nightfall.
import type { Adventure } from '../adventure';
import { ROUND_MS, nextNight } from '../daytime';
import { biomeAt, type BiomeId } from '../weapon-maps';
import type { Player } from '../world';
import { areDensPlanned, densOf } from './combat';
import { fightersIn } from './kinds/for-few';
import { levelOf, MOST_LEVEL } from './levels';
import { RARE_KINDS, type RareKind } from './rares';
import { hasStorm } from './tower';

/** From this level on. At the last one the bosses behind the storm doors are what to do. */
const FROM = 11;
export interface RareNews { /** Which ones somebody has beaten since nightfall. */ readonly beaten: readonly RareKind[]; readonly next?: { readonly kind: RareKind; readonly biome: BiomeId; readonly x: number; readonly z: number } }

/** Which one this person could hunt now, or null for whoever has something else to do. Nobody is sent alone: good simulated players won a third of those fights or fewer (`balance:lone` with these kinds, level 7 and level 10 gear), and two won all but one of 72. Somebody alone gets a camp to clear instead (camp-hunt.ts). */
export function rareNews(adventure: Adventure, player: Player): RareNews | null {
  if (!areDensPlanned(adventure) || !hasStorm(adventure, player) || fightersIn(adventure) < 2) return null;
  const level = levelOf(adventure, player);
  if (level < FROM || level >= MOST_LEVEL) return null;
  const dens = densOf(adventure), night = Math.round(nextNight(adventure.moment) / ROUND_MS), there = RARE_KINDS.filter(kind => dens.rareHome(kind));
  if (!there.length) return null;
  const beaten = there.filter(kind => !dens.rareNow(kind));
  for (let i = 0; i < there.length; i++) {
    const kind = there[(night + i) % there.length]!, home = dens.rareNow(kind), biome = home && biomeAt(adventure.land, home.x, home.z);
    if (home && biome) return { beaten, next: { kind, biome, x: Math.round(home.x), z: Math.round(home.z) } };
  }
  return { beaten };
}
