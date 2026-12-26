// The bosses after the Wartlock, only in worlds with gear. So far that is the Seamantis: she hangs in her silk where the land has a place for her.
import type { Adventure } from '../../adventure';
import type { Feature } from '../feature';
import { backAt, BOSS, type Boss } from './boss';
import { far } from './marks';
import { Seamantis } from './seamantis';

export { BOSS, type BossKind, type BossNews } from './boss';

const here = new WeakMap<Adventure, Boss>();
export const bossOf = (adventure: Adventure): Boss | null => { const boss = here.get(adventure); return boss && !boss.gone ? boss : null; };

const BACK = backAt('seamantis');
/** Lets her live where the land has a place for her, and never appear on top of someone. */
function settle(adventure: Adventure) {
  const { mantis: home } = adventure.land.map;
  if (!home || adventure.now < Number(adventure.recall(BACK) ?? 0) || [...adventure.players.values()].some(p => far(p, home) < BOSS.home.clear)) return;
  const boss = new Seamantis(adventure, { x: home.x, z: home.z });
  here.set(adventure, boss);
  boss.arrive();
}
/** For trying it: she is back home at once, also in the middle of a fight. */
export function hurryMantis(adventure: Adventure) {
  if (adventure.recall(BACK)) adventure.remember(BACK, 0);
  bossOf(adventure)?.leave();
}

export const bosses: Feature = {
  gear: true,
  joined(adventure, player) { bossOf(adventure)?.share(player); },
  step(adventure) {
    const boss = bossOf(adventure);
    if (!boss) { settle(adventure); return; }
    boss.tick();
  },
};
