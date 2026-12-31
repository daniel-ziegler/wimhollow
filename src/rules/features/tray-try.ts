// Only for a page made for trying the building tray (/?test=tray): beside the wooden house of furnish-try.ts, a small raised one with windows, stairs and a roof in a style of a pack. A server never calls this.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { openGround } from './raid-try';

export function tryTray(adventure: Adventure, player: Player) {
  adventure.give(player, { stone_wall: 60 });
  const at = [[-1, -9], [1, -9], [-3, -10], [2, -11], [8, 0], [-9, 0], [0, 9], [9, 7], [-9, 7]].map(([x, z]) => openGround(adventure, { x: player.x + x!, z: player.z + z! }, 3, 3, 4)).find(spot => spot && [...adventure.thingsOf('floor')].every(f => Math.hypot(f.x - spot.x, f.z - spot.z) > 4));
  if (!at) return;
  const { x, z } = at, style = 'stone';
  for (let tz = -3; tz <= 4; tz += 2) for (let tx = -3; tx <= 3; tx += 2) adventure.clearGround(x + tx, z + tz);
  for (let i = -2; i <= 2; i++) {
    adventure.add('wall', x + i, z - 1.5, { turn: 0, style, pane: i === 0 });
    adventure.add(i === 0 ? 'door' : 'wall', x + i, z + 1.5, { turn: 0, style, ...(i && { pane: true }) });
    for (let j = -1; j <= 1; j++) { adventure.add('floor', x + i, z + j, { style, up: true }); adventure.add('roof', x + i, z + j, { style, gable: true, turn: 0 }); }
  }
  for (let j = -1; j <= 1; j++) for (const side of [-2.5, 2.5]) adventure.add('wall', x + side, z + j, { turn: 1, style, pane: j === 0 });
  adventure.add('stairs', x, z + 2, { turn: 0, style });
}
