// For trying a dangerous evening: the first one beside a workbench, with what a lantern needs in the bag, or a later one in a yard with a gate that only needs its lantern. A server never calls this.
import type { Adventure } from '../adventure';
import { phaseAt } from '../daytime';
import type { Player } from '../world';
import { STONE_SHAPES } from './building';
import { noFirstBench } from './crafting';
import { beginNights, NIGHTS } from './night';
import { openGround } from './raid-try';

export function tryNight(adventure: Adventure, player: Player, yard: boolean) {
  NIGHTS.on = true;
  const at = openGround(adventure, player, 4, 4, 5), wide = 3.5;
  for (const recipe of ['thorn_sword', 'stone_wall', 'lantern', 'storage_chest'] as const) adventure.learn(recipe);
  noFirstBench(adventure, player);
  adventure.give(player, { thorn_sword: 1, leather_boots: 1, stone_wall: yard ? 24 : 0, lantern: yard ? 1 : 0, stone: 10, branch: 10 });
  // A later night, or one that has already begun.
  if (yard) { adventure.remember('night:first', 0); adventure.remember('night:walls', true); } else if (phaseAt(adventure.now).phase === 'night') beginNights(adventure);
  if (!at) return;
  const { x, z } = at, shape = () => Math.floor(adventure.random() * STONE_SHAPES);
  for (let tz = -4; tz <= 5; tz++) for (let tx = -4; tx <= 4; tx++) adventure.clearGround(x + tx, z + tz);
  if (yard) for (let i = -3; i <= 3; i++) {
    adventure.add('stone_wall', x + i, z - wide, { turn: 0, shape: shape() });
    if (i) adventure.add('stone_wall', x + i, z + wide, { turn: 0, shape: shape() }); else adventure.add('stone_gate', x, z + wide, { turn: 0 });
    for (const side of [-wide, wide]) adventure.add('stone_wall', x + side, z + i, { turn: 1, shape: shape() });
  }
  adventure.add('workbench', x + 1.5, z - 2);
  adventure.moveTo(player, yard ? x : x + 1, yard ? z + 1 : z - 0.8);
}
