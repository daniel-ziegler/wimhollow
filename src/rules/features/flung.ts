// Where something flies that a patch throws by itself, such as a Fireball or knives (chains.ts). It is aimed once, as it leaves, and then flies straight on: whatever turned toward an enemy later looked as if it appeared first and then went looking for one.
import type { Adventure } from '../adventure';
import { CHAIN } from '../patchwork';
import type { Player } from '../world';
import { enemiesNear } from './combat';
import { wrap } from './imps';

/** aside: how far to the side of a blow an enemy may be for what that blow throws, in radians. Beyond it, it would leave the blade sideways. ahead: the furthest that it aims in front of somebody who walks, in tiles. */
export const FLUNG = { aside: 1.1, ahead: 1.5 } as const;
/** blow: the way of the blow that throws it, or null if none does, as after a dash. Then it goes to whoever is nearest. speed: in tiles a second. */
export function flungAt(adventure: Adventure, player: Player, blow: number | null, speed: number): { way: number; to: { x: number; z: number } | null } {
  const way = (to: { x: number; z: number }) => Math.atan2(to.x - player.x, to.z - player.z);
  const who = enemiesNear(adventure, player, CHAIN.sees).find(o => blow === null || Math.abs(wrap(way(o) - blow)) < FLUNG.aside);
  if (!who) return { way: blow ?? player.facing, to: null };
  const to = { x: who.x, z: who.z };
  // To where they will be. Whoever is thrown back stops again at once, so that doesn't count.
  if ('kind' in who && who.state !== 'hurt' && who.state !== 'stunned') {
    const far = Math.hypot(who.vx, who.vz), lead = Math.min(FLUNG.ahead, far * Math.hypot(who.x - player.x, who.z - player.z) / speed);
    if (far > 0.1) { to.x += who.vx / far * lead; to.z += who.vz / far * lead; }
  }
  return { way: way(to), to };
}
