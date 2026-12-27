// How the Bloom Staff's beam looks. Every number is read again in each picture, so a slider can change it while the beam is on. It has nothing to do with other effects of life.
import type { Streams } from '../pack/fx';
import { tuned } from '../tune';

/** What draws the beams that are on now. Call `again` after a change of `wisps`, because they are counted when a beam begins. */
const drawn = new Set<() => void>();
export const onAgain = (run: () => void) => { drawn.add(run); };
export const again = () => { for (const run of drawn) run(); };

/** starts: where on the staff the beam starts, in tiles from the foot of its shape: the drop of amber in the middle of the blossom. */
export const BLOOM_BEAM = tuned('bloom_staff', 'Beam', {
  /** 1 is as thick as it was at first. */
  thick: 0.72,
  /** For each tile of its way. It was 9.4. */
  wisps: 7,
  big: 1, spread: 1, high: 0,
  starts: 1.24,
} satisfies Streams & { starts: number }, {
  thick: ['Thickness', 0.1, 2], wisps: ['Number of wisps', 0, 25], big: ['Size of the wisps', 0.2, 3], spread: ['How far the wisps spread', 0, 3], high: ['Beam higher or lower', -0.5, 0.5], starts: ['Where it starts on the staff', 0.6, 1.6],
}, () => again());
