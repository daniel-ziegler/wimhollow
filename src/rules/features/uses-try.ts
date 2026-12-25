// One of everything you can use, side by side, for trying it alone. A server never calls this.
import type { Adventure } from '../adventure';
import type { ThingKind, ThingState } from '../things';
import type { Player } from '../world';
import { bringHog } from './hogs';
import { forgive } from './waves';

const APART = 2.6; // tiles, so that only one is in reach at a time
const ROW: readonly [ThingKind, ThingState?][] = [
  ['test_lamp'], ['chest'], ['pickup', { item: 'glowcap' }], ['workbench'], ['door', { turn: 0 }], ['loot', { item: 'branch', count: 5, placed: true }],
  ['storage_chest', { stone: 3 }], ['gem_plant', { stage: 3 }], ['pickup', { item: 'branch' }], ['chest', { lock: 'key' }], ['pickup', { item: 'gem_seed' }], ['pickup', { item: 'stone' }],
];

/** Puts them on the free ground closest to you, each where there is room for it. */
export function layOut(adventure: Adventure, player: Player) {
  const taken: { x: number; z: number }[] = [player];
  for (const [kind, state = {}] of ROW) {
    let best: { x: number; z: number; far: number } | null = null;
    for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
      const x = Math.floor(player.x) + dx + 0.5, z = Math.floor(player.z) + dz + 0.5, far = Math.hypot(dx, dz);
      if (far > (best?.far ?? Infinity) || taken.some(t => Math.hypot(t.x - x, t.z - z) < APART) || !adventure.land.isFree(x, z, 0.9)) continue;
      best = { x, z, far };
    }
    if (!best) continue;
    taken.push(best);
    adventure.clearGround(best.x, best.z);
    const at = { x: best.x, z: kind === 'door' ? Math.floor(best.z) : best.z };
    adventure.add(kind, at.x, at.z, state);
    if (kind === 'door') for (const side of [-1, 1]) adventure.add('wall', at.x + side, at.z, { turn: 0 });
  }
  forgive(adventure);
  bringHog(adventure, player);
}
