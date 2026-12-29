// Only for a page made for trying the furniture (/?test=furnish): a wooden house with one room, all packs, and plenty to make them of. A server never calls this.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { noFirstBench } from './crafting';
import { refusalOf } from '../furniture';
import { closedOn, giveAllPacks } from './furnishing';
import { openGround } from './raid-try';

export function tryFurnish(adventure: Adventure, player: Player) {
  noFirstBench(adventure, player);
  giveAllPacks(adventure, player);
  adventure.give(player, { deeper_backpack: 3, builders_wand: 1, branch: 360, stone: 360, reed: 90, thistle_tuft: 60, glowcap: 90, glow_gem: 60 });
  // Not where everyone arrives, because nothing may stand there.
  const at = [[-16, 0], [0, -16], [0, 16], [16, 0]].map(([x, z]) => openGround(adventure, { x: player.x + x!, z: player.z + z! }, 5, 4, 4)).find(spot => spot && refusalOf(adventure.land, [], closedOn(adventure.land), { piece: 'stone_special', ...spot, way: 0, on: 0 }) === null);
  if (!at) return;
  const { x, z } = at;
  for (let tz = -5; tz <= 5; tz += 2) for (let tx = -5; tx <= 5; tx += 2) adventure.clearGround(x + tx, z + tz);
  for (let i = -3; i <= 3; i++) {
    adventure.add('wall', x + i, z - 2.5, { turn: 0 });
    adventure.add(i === 1 ? 'door' : 'wall', x + i, z + 2.5, { turn: 0 });
    for (let j = -2; j <= 2; j++) adventure.add('floor', x + i, z + j);
  }
  for (let j = -2; j <= 2; j++) { adventure.add('wall', x - 3.5, z + j, { turn: 1 }); adventure.add('wall', x + 3.5, z + j, { turn: 1 }); }
  adventure.moveTo(player, x + 1, z + 1);
}
