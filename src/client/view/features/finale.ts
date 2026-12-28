// How a finale looks, the bigger last blow that a Spinning Top adds (rules/features/finale.ts): a jump with a whole turn of the body, on the way the last blow went, and then the weapon's own last move out of it, at its own speed.
// It is laid over whatever pose a weapon has by then, so no weapon has a finale of its own.
import { FINALE } from '../../../rules/features/finale';
import { OPENER } from '../../../rules/features/way-numbers';
import { knobsFor, tuned } from '../../tune';

export const WHIRL = tuned('spinning_top', 'Finale: how it looks', { high: 0.42, lead: 0.5, trails: 0.75, glow: 0.8, ring: 1.35, shake: 0.16 }, {
  high: ['How high they jump', 0, 1.5], lead: ['How far the chest goes ahead', 0, 1.5], trails: ['How far the weapon hangs back', 0, 2], glow: ['Glow of the weapon', 0, 1], ring: ['Size of the ring where it lands', 0, 4], shake: ['Shake of the picture', 0, 0.6],
});
knobsFor('spinning_top', 'Finale: what it does', FINALE, {
  power: ['Extra damage of each one', 0, 2], whirl: ['Length of the whirl, in ms', 0, 700], rest: ['Pause after it, in ms', 0, 500], blend: ['How much shorter a second one winds up', 0, 0.6], follow: ['How long the first swings out before it', 0.1, 1], reach: ['Reach', 1, 2], push: ['Push', 0, 4], stop: ['Slowdown on the hit', 0, 4],
});

knobsFor('grasshopper', 'Pressed during a dash', OPENER, { into: ['How far in it begins', 0, 0.5], most: ['At most this part of the way to the hit', 0, 0.9] });

const TURN = Math.PI * 2;
export interface Whirled { /** Of the whole body, in radians. */ spin: number; hop: number; /** The chest goes ahead of the hips, and the weapon comes last. */ twist: number; yaw: number; glow: number }
/** q: from 0 to 1 through the whirl. way: 1 or -1, the side that the last blow went to. flows: it comes right out of another finale. */
export function whirled(q: number, way: number, flows = false): Whirled {
  // It gathers slowly and still turns when the blow takes over, so that nothing stops in between.
  // Out of another one it goes on turning from the first moment.
  const turned = flows ? 0.8 * q + 0.2 * q * q : 0.45 * q * q * (3 - 2 * q) + 0.55 * q ** 1.9, much = Math.sin(Math.PI * q);
  return { spin: way * TURN * turned, hop: WHIRL.high * Math.sin(Math.PI * Math.min(1, q * 1.04)) ** 1.2, twist: way * WHIRL.lead * much, yaw: -way * WHIRL.trails * much, glow: WHIRL.glow * q };
}
