// Finding something in the wild teaches gathering. For someone with the knack for it, every tenth wild plant or hiding place brings an heirloom seed.
import type { Adventure } from '../adventure';
import { KNACK } from '../professions';
import type { Player } from '../world';
import { hasKnack, nthsIn, teachAll } from './skills';

export function found(adventure: Adventure, player: Player, kind: string, points: number) {
  if (!adventure.gear) return;
  const before = teachAll(adventure, player, 'gathering', [[kind, points]]);
  if (!nthsIn(before, 1, KNACK.tenth) || !hasKnack(adventure, player, 'lucky_tenth')) return;
  adventure.give(player, { heirloom_seed: 1 });
  adventure.news('bag', { got: 'heirloom_seed' }, player);
}
