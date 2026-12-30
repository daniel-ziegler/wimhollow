// Trying the four ways of a gatherer out in the world, only in the lab: it does nothing until `startGathering` is called, which a page does for `&gather` in its address (client/alone.ts).
import type { Adventure } from '../adventure';
import { FROM, KNACK, knacksAt, levelAt, bigsOf } from '../professions';
import type { Player } from '../world';
import { setOuting } from './found';
import { keepPicked, learnedOf, pickedBy, setLearned, tellLearned } from './skills';

/** In the order in which each big level offers them. */
export const WAYS = ['Chains', 'Runs', 'The hunt', 'Staying out'] as const;
/** almost: one point short of the next level. way: every knack of this one that the level has. long: as if they had been out for long. */
export interface GatherAsk { level?: unknown; almost?: unknown; way?: unknown; long?: unknown }
const trying = new WeakSet<Adventure>();
export const isTrying = (adventure: Adventure) => trying.has(adventure);
export function startGathering(adventure: Adventure, player: Player) {
  trying.add(adventure);
  adventure.give(player, { axe_silver: 1, pick_silver: 1, thorn_sword: 1, leather_boots: 1, glow_gem: 20 });
  adventure.news('knacks', { trial: true }, player);
}
export function askGathering(adventure: Adventure, player: Player, { level, almost, way, long }: GatherAsk) {
  const from = FROM.gathering, now = learnedOf(adventure, player, 'gathering'), points = typeof level === 'number' ? from[level - 1] : almost === true ? (from[levelAt('gathering', now)] ?? now + 1) - 1 : undefined;
  if (points !== undefined) {
    setLearned(adventure, player, 'gathering', points);
    keepPicked(adventure, player, pickedBy(adventure, player).filter(id => !bigsOf('gathering').some(at => at > levelAt('gathering', points) && knacksAt('gathering', at).includes(id))));
    tellLearned(adventure, player, 'gathering');
  }
  if (typeof way === 'number' && WAYS[way]) {
    const all = bigsOf('gathering'), at = levelAt('gathering', learnedOf(adventure, player, 'gathering'));
    keepPicked(adventure, player, [...pickedBy(adventure, player).filter(id => !all.some(big => knacksAt('gathering', big).includes(id))), ...all.filter(big => big <= at).map(big => knacksAt('gathering', big)[way]!)]);
  }
  if (long === true) setOuting(adventure, player, KNACK.out.from);
}
