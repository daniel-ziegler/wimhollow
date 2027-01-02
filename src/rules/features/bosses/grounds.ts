// The ground that a boss clears of tall grass when it comes, which would hide where it is about to strike.
import type { Spot } from './marks';

function* around({ x, z }: Spot, reach: number, within: number): Generator<Spot> {
  for (let dz = -reach; dz <= reach; dz += 2) for (let dx = -reach; dx <= reach; dx += 2) if (Math.hypot(dx, dz) < within) yield { x: x + dx, z: z + dz };
}
export const bossGround = (at: Spot) => around(at, 12, 13);
export const toadGround = (at: Spot) => around(at, 4, 5);
