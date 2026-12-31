// What people get for having 8 pieces with the same tag on their patchwork. Only in worlds with gear.
// work() in patchwork.ts counts the tags, BONUS there has the numbers, and TAG_STEPS says how many it takes. What 4 bring, and 8 of Wind, Shadow or Radiance, only changes stacks: see tagBends in ../elementals.ts.
// Nothing here counts as a blow of a main hand, so no bonus sets off itself. Only enemies who fall can set off more, and each falls once.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import { BONUS, stepOf, type Tag } from '../patchwork';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import { showSweep } from './buckle';
import { buildOf, type Element } from './build';
import { enemiesNear, harm, isDown, KILLED, STRUCK, type Foe, type Struck } from './combat';
import { callBolt, ignite, isBurning } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { heal, showGarden } from './healing';
import { inCombat } from './in-combat';
import type { Imp } from './imps';
import { soak, stacksOn } from './stacks';
import { dealsAs } from './sources';

interface Mine { blows: Struck[]; storm: number; garden: number }
interface World { people: Map<Player, Mine>; later: { at: number; run: () => void }[] }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { people: new Map(), later: [] }).get(adventure)!;
const mineOf = (adventure: Adventure, player: Player): Mine => { const { people } = worldOf(adventure); return people.get(player) ?? people.set(player, { blows: [], storm: 0, garden: 0 }).get(player)!; };
/** How strong the bonus for 8 is for someone, or 0 if they have too few of the tag. */
function power(adventure: Adventure, player: Player, tag: Tag): number {
  const { count, much } = buildOf(adventure, player).tags[tag];
  return stepOf(count) >= 8 ? much * glowOf(adventure, player) : 0;
}
/** A burst all around a spot, on everyone but `but`. Returns whom it hit. Life has a look of its own, which healing.ts shows. */
function burst(adventure: Adventure, player: Player, at: { x: number; z: number }, reach: number, damage: number, element: Element, but: Imp | Foe | null = null): (Imp | Foe)[] {
  if (element !== 'life') showSweep(adventure, { by: player.id, x: at.x, z: at.z, dir: player.facing, reach, arc: Math.PI, element, heals: false });
  const found = enemiesNear(adventure, at, reach).filter(who => who !== but);
  dealsAs(element, () => { for (const who of found) harm(adventure, player, who, round(damage)); });
  return found;
}

STRUCK.push((adventure, struck) => {
  const { tags } = buildOf(adventure, struck.player);
  if (stepOf(tags.fire.count) >= 8) mineOf(adventure, struck.player).blows.push(struck);
});
KILLED.push((adventure, player, imp) => {
  const much = power(adventure, player, 'fire'), { x, z } = imp, { damage, reach } = BONUS.fire.bursts;
  if (!much || !(isBurning(adventure, imp) || stacksOn(adventure, imp, 'fire'))) return;
  // A moment later, so that a whole crowd goes up one after another.
  worldOf(adventure).later.push({ at: adventure.now + 120, run: () => {
    const lit = burst(adventure, player, { x, z }, reach, damage * much, 'fire');
    if (SPIRIT.on) soak(adventure, player, ['fire'], lit.map(who => ({ who, damage: damage * much })));
    else ignite(adventure, player, lit.map(who => ({ who, damage: damage / 2 * much })));
  } });
});
/** What one swing sets off, once all that it hit is known. The first is the nearest. */
function swung(adventure: Adventure, player: Player, hit: readonly Struck[]) {
  const erupts = power(adventure, player, 'fire'), { part, reach } = BONUS.fire.erupts, { who, damage } = hit[0]!;
  if (erupts) burst(adventure, player, who, reach, damage * part * erupts, 'fire');
}

export const tags: Feature = {
  gear: true,
  left(adventure, player) { worldOf(adventure).people.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, due = world.later.filter(o => o.at <= now);
    if (due.length) { world.later = world.later.filter(o => o.at > now); for (const o of due) o.run(); }
    for (const [player, mine] of world.people) {
      const hit = mine.blows;
      if (hit.length) { mine.blows = []; swung(adventure, player, hit); }
      if (!inCombat(adventure, player) || isDown(adventure, player)) continue;
      const storms = power(adventure, player, 'lightning'), gardens = power(adventure, player, 'life'), { storm } = BONUS.lightning, { garden } = BONUS.life;
      if (storms && now >= mine.storm) {
        const near = enemiesNear(adventure, player, storm.reach);
        if (near.length) { mine.storm = now + storm.every; callBolt(adventure, player, near[Math.floor(adventure.random() * near.length)]!, storm.damage * storms, false); }
      }
      if (gardens && now >= mine.garden) {
        mine.garden = now + garden.every;
        const friends = [...adventure.players.values()].filter(p => !isDown(adventure, p) && Math.hypot(p.x - player.x, p.z - player.z) <= garden.reach);
        showGarden(adventure, player, garden.reach, friends);
        burst(adventure, player, player, garden.reach, garden.damage * gardens, 'life');
        for (const friend of friends) heal(adventure, player, friend, garden.heals * gardens, 'garden', null);
      }
    }
  },
};
