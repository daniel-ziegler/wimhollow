// Only for a page made for trying the building tray (/?test=tray): beside the wooden house of furnish-try.ts, one of two stories with windows, stairs and a roof in a style of a pack. A server never calls this.
import type { Adventure } from '../adventure';
import type { ThingState } from '../things';
import type { Player } from '../world';
import { openGround } from './raid-try';

export function tryTray(adventure: Adventure, player: Player) {
  adventure.give(player, { stone_wall: 60 });
  const at = [[-1, -9], [1, -9], [-3, -10], [2, -11], [8, 0], [-9, 0], [0, 9], [9, 7], [-9, 7]].map(([x, z]) => openGround(adventure, { x: player.x + x!, z: player.z + z! }, 3, 3, 4)).find(spot => spot && [...adventure.thingsOf('floor')].every(f => Math.hypot(f.x - spot.x, f.z - spot.z) > 4));
  if (!at) return;
  const { x, z } = at, style = 'stone';
  for (let tz = -3; tz <= 4; tz += 2) for (let tx = -3; tx <= 3; tx += 2) adventure.clearGround(x + tx, z + tz);
  // Two stories: the stairs go up along the left wall, and the rest of the upper floor is a room.
  for (const story of [0, 1]) {
    const piece: ThingState = { style, ...(story && { story }) };
    for (let i = -2; i <= 2; i++) {
      adventure.add('wall', x + i, z - 2.5, { ...piece, turn: 0, pane: i === 0, ...(!i && { cut: 'twin' }) });
      adventure.add(i === 0 && !story ? 'door' : 'wall', x + i, z + 2.5, { ...piece, turn: 0, ...(i || story ? { pane: i % 2 !== 0 || story === 1, cut: story ? (i ? 'tall' : 'round') : i % 2 ? 'shut' : '' } : { cut: 'dutch' }) });
      adventure.add('wall', x - 2.5, z + i, { ...piece, turn: 1, pane: i === 2 }); adventure.add('wall', x + 2.5, z + i, { ...piece, turn: 1, pane: i % 2 !== 0, ...(i % 2 && { cut: 'wide' }) });
      for (let j = -2; j <= 2; j++) {
        if (!story || i > -2 || Math.abs(j) > 1) adventure.add('floor', x + i, z + j, piece);
        if (story) adventure.add('roof', x + i, z + j, { ...piece, gable: true, turn: 0 });
      }
    }
  }
  adventure.add('stairs', x - 2, z, { turn: 0, style, tall: true });
}
