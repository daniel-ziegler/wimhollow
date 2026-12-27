// A yard with a gate that only needs its lantern, which is in the bag, for trying a dangerous evening: first Wim's warning, and then a safe place. A server never calls this.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { STONE_SHAPES } from './building';
import { noFirstBench } from './crafting';
import { openGround } from './raid-try';

export function tryNight(adventure: Adventure, player: Player) {
  const at = openGround(adventure, player, 4, 4, 5), wide = 3.5;
  for (const recipe of ['thorn_sword', 'stone_wall', 'lantern', 'storage_chest'] as const) adventure.learn(recipe);
  noFirstBench(adventure, player);
  adventure.give(player, { thorn_sword: 1, leather_boots: 1, stone_wall: 24, lantern: 1, stone: 10, branch: 10, glow_gem: 3 });
  if (!at) return;
  const { x, z } = at, shape = () => Math.floor(adventure.random() * STONE_SHAPES);
  for (let tz = -4; tz <= 5; tz++) for (let tx = -4; tx <= 4; tx++) adventure.clearGround(x + tx, z + tz);
  for (let i = -3; i <= 3; i++) {
    adventure.add('stone_wall', x + i, z - wide, { turn: 0, shape: shape() });
    if (i) adventure.add('stone_wall', x + i, z + wide, { turn: 0, shape: shape() }); else adventure.add('stone_gate', x, z + wide, { turn: 0 });
    for (const side of [-wide, wide]) adventure.add('stone_wall', x + side, z + i, { turn: 1, shape: shape() });
  }
  adventure.add('workbench', x + 1.5, z - 2);
  adventure.moveTo(player, x, z + 1);
}
