// The last blow on a boss. It looks like no other hit: the picture goes slowly for a moment, what the boss is made of and the grass below fly the way the blow went, and it sinks down slowly at first and then all at once.
import type { Fight } from '../../fight';
import { PIECES } from '../../makings/matter';
import { SCATTERS, type Bits } from './bits';

/** Until when its fall is drawn out, in seconds from the blow, and how much. What it does after that stays on time. */
const LINGERS = { until: 0.85, bends: 1.7 };
/** How far it is in its fall so many seconds after it was beaten. */
export const lingers = (age: number) => (age > 0 && age < LINGERS.until ? LINGERS.until * (age / LINGERS.until) ** LINGERS.bends : age);

/** Dry ground, where no grass grows. */
const EARTH = [0xe6d9ba, 0xf0e6cc, 0xc9bda6];
/** dir: where the blow went. high: where it landed on the boss. */
export function lastBlow(fight: Fight, bits: Bits | null, what: keyof typeof SCATTERS, x: number, z: number, high: number, dir: number, calm: boolean) {
  const { sort, colors, large } = SCATTERS[what], own = PIECES[sort], k = 1.5 * Math.min(1, large);
  if (!calm) fight.finishes();
  const piece = { ...own, size: [own.size[0] * k, own.size[1] * k], life: [own.life[0] * 2, own.life[1] * 2.2], up: [own.up[0] + 1.2, own.up[1] + 2.4] } as const;
  // Most go with the blow and past the boss on both sides. The others burst off all around, or its own body would hide them from whoever stands in front.
  for (const side of [-1, 1]) bits?.fling(piece, calm ? 4 : 11, x, z, dir + side * 1.15, 0.55, 17, colors, high, 0.9);
  bits?.fling(piece, calm ? 3 : 12, x, z, dir, Math.PI, 13, colors, high, 0.9);
  bits?.throw('dust', calm ? 8 : 24, x, z, dir, 0.9, 7, EARTH, 0.08, 1.1);
}
