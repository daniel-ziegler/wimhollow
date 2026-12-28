// Moves someone who is pushed without being hurt. Apart from combat.ts, because the list of enemies needs this.
import type { Adventure } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import type { Player } from '../world';
import { fedOf } from './fed';

const STRIDE = WALK_SPEED * STEP_MS / 1000;
export function moveBy(adventure: Adventure, player: Player, way: number, tiles: number) {
  if (fedOf(player).steady) return;
  const body = { x: player.x, z: player.z, facing: player.facing }, parts = Math.ceil(tiles / STRIDE), share = tiles / parts / STRIDE;
  for (let i = 0; i < parts; i++) { adventure.land.walk(body, { dx: Math.sin(way) * share, dz: Math.cos(way) * share }, true); adventure.land.keepOut(body); }
  adventure.moveTo(player, body.x, body.z);
}
