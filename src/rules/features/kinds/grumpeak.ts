// The Grumpeak, the new version of the Moletain: a small grumpy mountain with hands of stone. It takes turns: a slap that sends a row of stones at you and
// leaves it tired, then a charge under the ground, straight at you. The stones stay, and it doesn't look where it goes: lure it into one, or into a tree, and
// it lies there stunned. It gets no health back under the ground.
import { DIG, digger, MOLETAIN, type Dig } from './moletain';
import { REMADE } from './remade';

/** The numbers of the Moletain, but for these. They can change while it is there, in the combat lab. */
export const PEAK: Dig & Required<Pick<Dig, 'stone' | 'lane'>> & { charge: Required<NonNullable<Dig['charge']>> } = {
  ...DIG, least: 280, most: 1100, emerges: 230, raises: 460, lock: 150, slaps: 320, up: 1100, turns: 3.2, dives: 220, dizzy: 1300, digs: 4.4, detours: 800, heals: { full: 0, missing: 0 },
  lane: 0.8, slam: { ...DIG.slam, reach: 2.2, damage: 34 }, row: { ...DIG.row, warns: 490, each: 50 }, fence: { ...DIG.fence, below: 0 }, stone: 26,
  charge: { warns: 640, lock: 200, speed: 11.8, long: 7, wide: 0.85, damage: 30, push: 1.8, bumps: 1900, up: 500, angrier: 0.3 },
};
export const PEAKS = { hp: 145 };
export const GRUMPEAK = Object.defineProperties({ ...MOLETAIN, think: digger(PEAK), one: 'Grumpeak', many: 'Grumpeaks', some: 'A Grumpeak' }, {
  hp: { get: () => PEAKS.hp, enumerable: true }, wind: { get: () => PEAK.raises, enumerable: true },
});
/** The numbers that Moletains go by now, today's or the new ones. */
export const digNow = (): Dig => (REMADE.on ? PEAK : DIG);
