// The ground around the old spirit's stump: grass all around, as Becca asked, and a little loose earth right at the foot of the trunk, so that it looks as if it came out of the ground.
import type { WorldMap } from '../../../rules/map';
import { noise } from '../../../rules/forest';
import { hasSpirit, SPIRIT_AT } from '../../../rules/stump-spirit';

/** Up to where no patch of earth shows, and from where on patches are as everywhere, in tiles from the middle of the stump. The waystone beside it is still in the grass. */
const GRASS = 9, AS_EVER = 12;
/** How the stump is turned: it looks down the screen. */
const SIN = 0.6691, COS = 0.7431;
/** The outline of its foot with the roots, as `hollowStump` in concept/stump-spirit/kit.ts makes it. b is the angle around it, from its back. */
const DEEP = 0.88, footAt = (b: number) => 1.78 * (1 + 0.025 * Math.sin(b * 5 + 0.6) + 0.018 * Math.sin(b * 8 + 1)) + 0.62 * (0.25 + Math.max(0, Math.cos(b * 7 + 0.9)) ** 2);
const soft = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

/** How far the ground is worn to earth here, from 0 to 1, given how far it would be without the stump. */
export function wornBySpirit(map: WorldMap, x: number, z: number, worn: number): number {
  const dx = x - SPIRIT_AT.x, dz = z - SPIRIT_AT.z, far = Math.hypot(dx, dz);
  if (far > AS_EVER || !hasSpirit(map)) return worn;
  const right = dx * COS - dz * SIN, down = (dx * SIN + dz * COS) / DEEP, b = Math.atan2(right, -down), out = Math.hypot(right, down) - footAt(b);
  // Wider in some places and almost nothing in others.
  const wide = 0.12 + 0.75 * noise(x * 0.85, z * 0.85, 47);
  return Math.max(worn * soft(GRASS, AS_EVER, far), 1 - soft(wide * 0.35, wide + 0.3, out));
}
