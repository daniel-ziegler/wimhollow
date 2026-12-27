// Lightning that jumps from one enemy to the next, and what it does to whoever it hits. Everything that makes it jump uses these numbers: pendants, patches, boots, the shield and the Silver Storm Staff.
// Times are in milliseconds and distances in tiles. Effects.leap and Effects.zap in fx.ts draw it, sting.ts moves the enemy, and `middleOf` in view/features/cores.ts finds the middle of a body.
import { tuned } from '../tune';

export const ARC = tuned('lightning_pendant', 'Jumps between enemies', {
  /** Of the bolt, where 1 is as thick as LOOK.lightning says. bright: how much of that is the white middle. */
  thick: 1, bright: 0.5,
  /** How far its corners stray, and how many there are in each tile. */
  jagged: 0.25, corners: 3.2,
  /** How high it arches over the straight line, for each tile that it goes. */
  bow: 0.03,
  /** How long it takes from one to the next, how long it can be seen, how much thicker it is at first, and how often it changes its shape. */
  run: 34, lasts: 270, punch: 1.8, beat: 48,
  /** When the next jump sets off after the one before. */
  gap: 65,
}, {
  thick: ['Thickness', 0.2, 3], bright: ['White middle', 0.1, 0.9], jagged: ['How jagged', 0, 0.8], corners: ['Corners', 0.5, 6], bow: ['Arch', 0, 0.3],
  lasts: ['How long you see it', 120, 800], punch: ['Thicker at first', 1, 4], beat: ['Time between shapes', 20, 200], gap: ['Time between jumps', 0, 300],
});
export const ZAP = tuned('lightning_pendant', 'Zap on each enemy', {
  /** The spikes of light that shoot out of the middle of the body: how many, how long and for how long. */
  spikes: 5, reach: 0.62, lasts: 130,
  /** The current that runs over the body, and how bright its first moment is. */
  current: 190, flash: 0.45, flashes: 45,
  /** How long it shakes, and how hard: 1 is a small twitch. */
  shakes: 260, shake: 1.5,
}, {
  spikes: ['Spikes', 0, 12], reach: ['Length of the spikes', 0.1, 1.5], lasts: ['How long the spikes stay', 40, 400], current: ['Current over the body', 0, 600], flash: ['Flash', 0, 1], shakes: ['How long it shakes', 50, 800], shake: ['How hard it shakes', 0, 5],
});
