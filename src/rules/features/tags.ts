// What people get for having 2, 4 or 8 pieces with the same tag on their patchwork. Only in worlds with gear.
// work() in patchwork.ts counts the tags, BONUS there has the numbers, and TAG_STEPS says how many it takes. Speed and Life Steal are in work() too, and everything else is here.
// Nothing here counts as a blow of a main hand, so no bonus sets off itself. Only enemies who fall can set off more, and each falls once.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import { BONUS, stepOf, type Tag } from '../patchwork';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import { showSweep } from './buckle';
import { buildOf, type Element } from './build';
import { enemiesNear, harm, HURT, isDown, KILLED, STRUCK, type Foe, type Struck } from './combat';
import { callBolt, ignite, isBurning } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { GIVEN, heal, showFlowers, showGarden } from './healing';
import type { Imp } from './imps';
import { soak, stacksOn } from './stacks';

/** fights: until when they are in a fight. given: health since the last flowers. */
interface Mine { blows: Struck[]; hits: number; fights: number; given: number; storm: number; garden: number }
interface World { people: Map<Player, Mine>; later: { at: number; run: () => void }[] }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { people: new Map(), later: [] }).get(adventure)!;
const mineOf = (adventure: Adventure, player: Player): Mine => { const { people } = worldOf(adventure); return people.get(player) ?? people.set(player, { blows: [], hits: 0, fights: 0, given: 0, storm: 0, garden: 0 }).get(player)!; };
/** How strong a bonus is for someone, or 0 if they have too few of the tag. */
function power(adventure: Adventure, player: Player, tag: Tag, step: 2 | 4 | 8): number {
  const { count, much } = buildOf(adventure, player).tags[tag];
  return stepOf(count) >= step ? much * glowOf(adventure, player) : 0;
}
/** A burst all around a spot, on everyone but `but`. Returns whom it hit. Life has a look of its own, which healing.ts shows. */
function burst(adventure: Adventure, player: Player, at: { x: number; z: number }, reach: number, damage: number, element: Element, but: Imp | Foe | null = null): (Imp | Foe)[] {
  if (element !== 'life') showSweep(adventure, { by: player.id, x: at.x, z: at.z, dir: player.facing, reach, arc: Math.PI, element, heals: false });
  const found = enemiesNear(adventure, at, reach).filter(who => who !== but);
  for (const who of found) harm(adventure, player, who, round(damage));
  return found;
}

STRUCK.push((adventure, struck) => {
  const { tags } = buildOf(adventure, struck.player);
  if (stepOf(tags.fire.count) || stepOf(tags.lightning.count) || stepOf(tags.life.count)) mineOf(adventure, struck.player).blows.push(struck);
});
HURT.push((adventure, player) => { mineOf(adventure, player).fights = adventure.now + BONUS.fight; });
KILLED.push((adventure, player, imp) => {
  const much = power(adventure, player, 'fire', 4), { x, z } = imp, { damage, reach } = BONUS.fire.bursts;
  if (!much || !(isBurning(adventure, imp) || stacksOn(adventure, imp, 'fire'))) return;
  // A moment later, so that a whole crowd goes up one after another.
  worldOf(adventure).later.push({ at: adventure.now + 120, run: () => {
    const lit = burst(adventure, player, { x, z }, reach, damage * much, 'fire');
    if (SPIRIT.on) soak(adventure, player, ['fire'], lit.map(who => ({ who, damage: damage * much })));
    else ignite(adventure, player, lit.map(who => ({ who, damage: damage / 2 * much })));
  } });
});
GIVEN.push((adventure, player, much) => {
  const strong = power(adventure, player, 'life', 4), { health, damage, reach } = BONUS.life.blooms;
  if (!strong) return;
  const mine = mineOf(adventure, player);
  mine.given += much;
  if (mine.given < health) return;
  mine.given %= health;
  showFlowers(adventure, player, reach);
  burst(adventure, player, player, reach, damage * strong, 'life');
});

/** What one swing sets off, once all that it hit is known. The first is the nearest. */
function swung(adventure: Adventure, player: Player, mine: Mine, hit: readonly Struck[]) {
  const burns = power(adventure, player, 'fire', 2), erupts = power(adventure, player, 'fire', 8), bolts = power(adventure, player, 'lightning', 4), [first] = hit, { bolt } = BONUS.lightning;
  mine.fights = adventure.now + BONUS.fight;
  if (erupts) { const { part, reach } = BONUS.fire.erupts, { who, damage } = first!; burst(adventure, player, who, reach, damage * part * erupts, 'fire'); }
  // With elements as stacks there is only one Burn, and this bonus makes it stronger: see tagBends in elementals.ts.
  if (burns && !SPIRIT.on) ignite(adventure, player, hit.map(({ who, damage }) => ({ who, damage: damage * BONUS.fire.burns * burns })), !!erupts);
  if (bolts && ++mine.hits % bolt.hits === 0) callBolt(adventure, player, first!.who, bolt.damage * bolts, true);
}

export const tags: Feature = {
  gear: true,
  left(adventure, player) { worldOf(adventure).people.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, due = world.later.filter(o => o.at <= now);
    if (due.length) { world.later = world.later.filter(o => o.at > now); for (const o of due) o.run(); }
    for (const [player, mine] of world.people) {
      const hit = mine.blows;
      if (hit.length) { mine.blows = []; swung(adventure, player, mine, hit); }
      if (now >= mine.fights || isDown(adventure, player)) continue;
      const storms = power(adventure, player, 'lightning', 8), gardens = power(adventure, player, 'life', 8), { storm } = BONUS.lightning, { garden } = BONUS.life;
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
