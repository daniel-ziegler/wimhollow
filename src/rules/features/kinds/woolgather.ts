// The Woolgather, the new version of the Fleecer: a long, striped creature like a scarf, inside a tuft of wool that drifts by as if it were nothing.
// It hunts as the Fleecer does, but slower to read and with one clear rhythm: two quick strikes, then a long, wide one with both front paws, whose claws get stuck
// in the ground. That is the time to hit it. As long as it has its wool it walks between you and its friends.
import { FLEECE, hunter, type Hunt } from './fleecer';
import { REMADE } from './remade';

/** The numbers of the Fleecer, but for these. They can change while it is there, in the combat lab. */
export const WOOL: Hunt = {
  ...FLEECE,
  sheep: { ...FLEECE.sheep, most: 4000 }, runs: 4.6, bareRuns: 5.4, waits: 1100, more: 900, bareWaits: 700,
  leap: { ...FLEECE.leap, crouch: 700, lock: 220, speed: 13, damage: 24, leaps: 1, bareLeaps: 2, again: 520, pants: 900, barePants: 900 },
  bite: { ...FLEECE.bite, from: 2.8, warns: [620, 540, 900], runs: 4.4, lock: [190, 170, 260], shows: 2, reach: 1.45, damage: 11, hard: 28, again: 1800 },
  last: 1.35, stuck: 1700, guards: true, calm: { circles: 3.1, bare: 3.7, turns: 2400, more: 2200 },
};
export const WOOLS = { hp: 125 };
export const WOOLGATHER = Object.defineProperties(hunter(WOOL), {
  hp: { get: () => WOOLS.hp, enumerable: true }, damage: { get: () => WOOL.leap.damage, enumerable: true },
  one: { value: 'Woolgather', enumerable: true }, many: { value: 'Woolgathers', enumerable: true }, some: { value: 'A Woolgather', enumerable: true },
});
/** The numbers that Fleecers go by now, today's or the new ones. */
export const huntNow = (): Hunt => (REMADE.on ? WOOL : FLEECE);
