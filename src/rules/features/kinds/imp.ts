// The thistle imp, from the combat prototype. It leaves people alone until one hits it.
import type { Kind } from './kind';

export const IMP: Kind = {
  one: 'imp', many: 'imps', some: 'An imp',
  hp: 27, radius: 0.36, target: 0.6, speed: 2.5, stroll: 1, sight: 0, lose: 10, roam: 11.5, sprout: 750,
  range: 2.15, wind: 720, lock: 200, pounce: 270, leap: 2.7, tired: 850, bite: 0.6, damage: 20,
  hurt: 520, dead: 700, temper: 2, madPush: 4, killPush: 7, together: 2, tufts: true,
  // In pairs and trios, and closest to the start, because they leave people alone.
  forest: { share: 5, group: [1, 4, 3], nearest: 9, few: 24 },
};
