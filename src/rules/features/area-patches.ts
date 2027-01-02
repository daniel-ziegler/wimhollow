// On trial, only in the lab (rules/area-patches.ts): what a Candle and a Star Lantern do with a Finisher.
import type { Adventure, Note } from '../adventure';
import { FLAMES, HALO } from '../area-patches';
import { TANK } from '../tank-trial';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, harm, isDown, STRUCK, type Struck } from './combat';
import type { Feature } from './feature';
import { isLast } from './healing';
import { dealsAs } from './sources';
import { fresh, isGone, markOf, ring, soak, type Enemy, type Mark } from './stacks';

/** Flames on their way: whom each is for, and when it lands. */
export interface AreaNews { by: number; to: { at: Mark; ms: number }[] }
interface World { hits: Struck[]; flames: { player: Player; who: Enemy; at: number }[] }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { hits: [], flames: [] }).get(adventure)!;
STRUCK.push((adventure, struck) => { if (TANK.areas && isLast(adventure, struck.player, struck.move)) worldOf(adventure).hits.push(struck); });

/** One for each, the nearest first. With more flames than enemies they go around again, so that all of them count against a single one too. */
function throws(adventure: Adventure, player: Player, who: Enemy, many: number) {
  const near = enemiesNear(adventure, who, FLAMES.near).filter(o => o !== who && !isGone(adventure, o)), all = isGone(adventure, who) ? near : [who, ...near]; if (!all.length) return;
  const to = Array.from({ length: many }, (_, i) => ({ who: all[i % all.length]!, ms: FLAMES.wait + i * FLAMES.apart }));
  worldOf(adventure).flames.push(...to.map(f => ({ player, who: f.who, at: adventure.now + f.ms })));
  adventure.news('areaPatches', { by: player.id, to: to.map(f => ({ at: markOf(f.who), ms: f.ms })) } satisfies AreaNews as unknown as Note);
}
export const areaPatches: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.hits = world.hits.filter(h => h.player !== player); world.flames = world.flames.filter(f => f.player !== player); },
  step(adventure) {
    if (!TANK.areas) return;
    const world = worldOf(adventure), hits = world.hits.splice(0);
    for (const player of new Set(hits.map(h => h.player))) {
      // Several that one blow hits count once, for the one that took the most.
      const [most] = hits.filter(h => h.player === player).sort((a, b) => b.damage - a.damage), { flames = 0, halos = 0 } = buildOf(adventure, player).slots.weapon ?? {}, { who } = most!;
      if (flames) throws(adventure, player, who, Math.round(flames));
      if (halos) { const reach = HALO.reach + HALO.wider * (halos - 1); ring(adventure, player, [{ at: markOf(who), who, damage: HALO.damage + HALO.more * (halos - 1), reach, near: enemiesNear(adventure, who, reach), from: fresh(adventure, player) }], p => p === player || Math.hypot(p.x - who.x, p.z - who.z) <= reach + 2); }
    }
    const land = world.flames.filter(f => f.at <= adventure.now); world.flames = world.flames.filter(f => f.at > adventure.now);
    for (const { player, who } of land) {
      if (isDown(adventure, player) || isGone(adventure, who)) continue;
      dealsAs('fire', () => { harm(adventure, player, who, FLAMES.damage); });
      soak(adventure, player, ['fire'], [{ who, damage: FLAMES.damage }]);
    }
  },
};
