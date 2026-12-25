// The thistle cub. It is faster than an imp but not than you, and it starts the fight. Four punches or two cuts beat it,
// so it never gets mad. It hunts, so it grows where it can't see anyone who has just arrived.
import type { Kind } from './kind';

export const CUB: Kind = {
  one: 'thistle cub', many: 'thistle cubs', some: 'A thistle cub',
  hp: 8, radius: 0.32, target: 0.58, speed: 3.7, stroll: 1.3, sight: 6, lose: 10, sprout: 600,
  range: 2.5, wind: 450, lock: 150, pounce: 250, leap: 3, tired: 600, bite: 0.55, damage: 10,
  hurt: 420, dead: 600, temper: Infinity, madPush: 7, killPush: 8, together: 2, tufts: true,
  forest: { wild: 2, more: 0.5, nearest: 14, farthest: 24, fromPeople: 10 },
};
