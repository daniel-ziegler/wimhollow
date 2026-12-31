// What the levels and knacks of a farmer do (rules/professions.ts), for farming.ts and ghost-gardener.ts. How something grows goes by who planted it, whose name is saved with the plant, and what a harvest gives by who harvests.
import type { Adventure } from '../adventure';
import { bedOf, cropInfo, cropOf } from '../crops';
import { ROUND_MS } from '../daytime';
import type { ItemId, Items } from '../items';
import { HARVEST_TEACHES, harvestFrom, KNACK, quickFrom, starsFrom, waterFrom, type KnackId } from '../professions';
import type { Thing } from '../things';
import type { Named, Player } from '../world';
import { hasKnack, learnedOf, setLearned, teach } from './skills';

const { farm } = KNACK, learned = (adventure: Adventure, who: Named) => learnedOf(adventure, who, 'farming'), hasOf = (adventure: Adventure, who: Named) => (id: KnackId) => hasKnack(adventure, who, id);
/** Who planted what grows here, also while they are away. What was planted before there were levels has nobody. */
export const planterOf = ({ state }: Thing): Named | null => (typeof state.by === 'string' && state.by ? { name: state.by } : null);
/** What is saved with a plant that begins to grow, or grows on, for whoever planted it. quick: how much faster it grows. giant: it is huge. */
export const begins = (adventure: Adventure, who: Named | null) => (who ? { by: who.name, quick: quickFrom(learned(adventure, who), hasOf(adventure, who)), giant: hasKnack(adventure, who, 'giants') && adventure.random() < farm.giant ? 1 : 0 } : { by: '', quick: 0, giant: 0 });
/** How many times as likely this plant has a Starlit Fruit or an heirloom seed. */
export const starsOf = (adventure: Adventure, planter: Thing) => { const who = planterOf(planter); return who ? starsFrom(learned(adventure, who), hasOf(adventure, who)) : 1; };
/** How many more waterings fit in someone's pail. */
export const moreWater = (adventure: Adventure, player: Named) => waterFrom(learned(adventure, player));
/** Whether this grows in a garden plot or a row where nothing else does. Empty squares don't count. */
export function isAlike(adventure: Adventure, planter: Thing) { const bed = bedOf(adventure.thingsOf('planter'), planter); return bed.length > 1 && bed.every(one => (cropOf(one) ?? cropOf(planter)) === cropOf(planter)); }
/** How many times as much someone harvests here. */
export const shareOf = (adventure: Adventure, who: Named, alike: boolean) => harvestFrom(learned(adventure, who), hasOf(adventure, who), alike);

/** The parts of fruit that people haven't got yet. It isn't saved. */
const owed = new WeakMap<Adventure, Map<string, number>>();
/** Not by chance: what doesn't make a whole piece counts toward the next one. */
export function wholeOf(adventure: Adventure, who: Named, item: ItemId, much: number, least = 1): number {
  const all = owed.get(adventure) ?? new Map<string, number>(), key = `${adventure.key(who as Player)}/${item}`, sum = (all.get(key) ?? 0.5) + much, whole = Math.max(least, Math.floor(sum + 1e-6));
  owed.set(adventure, all); all.set(key, Math.max(0, sum - whole));
  return whole;
}

/** What lies in the soil: things that otherwise come out of trees, and now and then one of the finer ones. */
const SOIL: readonly ItemId[] = ['owl_feather', 'golden_acorn', 'red_resin'], FINER: readonly ItemId[] = ['blue_egg', 'glow_mushroom', 'ember_feather'], FINE = 1 / 20;
const one = (adventure: Adventure, some: readonly ItemId[]) => some[Math.min(some.length - 1, Math.floor(adventure.random() * some.length))]!;
/** Saved with a world, so never rename it. */
const countNote = (adventure: Adventure, player: Player) => `farming:harvested:${adventure.key(player)}`;
/** Somebody harvests these themselves: it teaches them, and their knacks add to what they get. Called before the plants change. */
export function reaps(adventure: Adventure, player: Player, plants: readonly Thing[], got: Items) {
  const add = (item: ItemId, many = 1) => { got[item] = (got[item] ?? 0) + many; }, real = plants.map(cropOf).filter(crop => crop !== null && crop !== 'gem');
  if (hasKnack(adventure, player, 'in_the_soil')) for (const _ of real) if (adventure.random() < farm.digs) add(one(adventure, adventure.random() < FINE ? FINER : SOIL));
  if (real.length && hasKnack(adventure, player, 'star_harvest')) {
    const count = (Number(adventure.recall(countNote(adventure, player))) || 0) + real.length, stars = Math.floor(count / farm.star);
    adventure.remember(countNote(adventure, player), count % farm.star);
    if (stars) add('starlit_fruit', stars);
  }
  if (hasKnack(adventure, player, 'twins')) for (const item of ['starlit_fruit', 'heirloom_seed'] as const) for (let i = got[item] ?? 0; i > 0; i--) if (adventure.random() < farm.twins) add(item);
  // One lesson for each kind, because each is a line saved and a message.
  for (const crop of new Set(real)) { const { grows, again = grows } = cropInfo(crop); teach(adventure, player, 'farming', crop, real.filter(other => other === crop).length * (again >= ROUND_MS ? HARVEST_TEACHES.slow : HARVEST_TEACHES.quick)); }
  const gems = plants.filter(plant => cropOf(plant) === 'gem').length;
  if (gems) setLearned(adventure, player, 'farming', learnedOf(adventure, player, 'farming') + gems * HARVEST_TEACHES.gem);
}
