// How the Wooden Staff's beam looks. Every number is read again in each picture, so a slider can change it while the beam is on. It has nothing to do with other effects of life.
import type { Streams } from '../pack/fx';
import { tuned } from '../tune';

/** What draws the beams that are on now. Call `again` after a change of `wisps`, because they are counted when a beam begins. */
const drawn = new Set<() => void>();
export const onAgain = (run: () => void) => { drawn.add(run); };
export const again = () => { for (const run of drawn) run(); };

/** What runs along the beam with every hit. each and last: how large, 1 is as other beams have it, and the last one is the Finisher. gathers: how much the tip lights up before that one, for so many milliseconds. lands: how much it flares where it arrives, for so long. */
export const PULSE = tuned('bloom_staff', 'Pulse with each hit', { each: 1.3, last: 4, gathers: 0.9, before: 170, lands: 1, after: 260 }, {
  each: ['Size of a pulse', 0, 8], last: ['Size on the Finisher', 0, 10], gathers: ['Tip lights up before the Finisher', 0, 3], before: ['For how long, ms', 40, 400], lands: ['Flare where the Finisher arrives', 0, 2], after: ['How long that flare lasts, ms', 60, 800],
});

/** starts: where on the staff the beam starts, in tiles from the foot of its shape: the burl of pale wood in its crook. */
export const BLOOM_BEAM = tuned('bloom_staff', 'Beam', {
  /** 1 is as thick as it was at first. */
  thick: 0.72,
  /** For each tile of its way. It was 9.4. */
  wisps: 7,
  big: 1, spread: 1, high: 0,
  starts: 1.24,
  /** One constant beam, on which only the pulses of the hits run along. */
  steady: 0.85,
} satisfies Streams & { starts: number }, {
  thick: ['Thickness', 0.1, 2], wisps: ['Number of wisps', 0, 25], big: ['Size of the wisps', 0.2, 3], spread: ['How far the wisps spread', 0, 3], high: ['Beam higher or lower', -0.5, 0.5], steady: ['How even it is between two pulses', 0, 1], starts: ['Where it starts on the staff', 0.6, 1.6],
}, () => again());
