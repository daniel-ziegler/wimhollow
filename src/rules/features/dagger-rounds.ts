// The numbers of the Nightglass Daggers. How they move is in client/view/moves/dagger-dance.ts, with these times in it, so change both together.
import type { Weapon } from './combat';
import type { PullShape } from './swing-pull';

const pulls = (before: number, after: number, aside = 0): PullShape => ({ before, after, aside });
/** With nobody in reach, each blow of the combo is a tiny dash toward the enemy that they go for, up to so many tiles, and the double stab a slightly bigger one. */
export const SEEKS = { each: 0.5, last: 1.3 };
/** Each cut is drawn back for a moment, goes through in about a twentieth of a second, and rests for a moment. `back`: so many times as much from behind. */
const swift = { time: 240, contact: 92, damage: 5.8, stagger: 4, push: 0.6, pull: 0.16, back: 1.2, seeks: SEEKS.each }, twin = { reach: 1.9, line: 0.55, damage: 9, back: 1.2, seeks: SEEKS.last };

/** Not evenly: two cuts right behind each other, a breath, two more, a short wind-up, two whole turns, a shorter one, and both stabs as good as at once. The right click sends out a figure, and pressed again takes them to it in two whole turns, which hit all around. */
export const DAGGERS = { reach: 1.4, arc: 1.55, most: 3, hearts: 0, from: 3.8, walks: 0.85, moves: [
    { ...swift, time: 140 }, { ...swift, time: 340 }, { ...swift, time: 160 }, { ...swift, time: 290 },
    { ...swift, time: 300, contact: 210, push: 0.2, arc: Math.PI, leads: true },
    { ...swift, time: 200, contact: 110, push: 0.2, arc: Math.PI },
    { ...twin, time: 245, contact: 228, stagger: 7, push: 0.2, pull: 0.35, leads: true },
    { ...twin, seeks: 0, time: 405, contact: 28, stagger: 14, push: 2.6, pull: 0.2 },
  ], /** The figure steps out of them, see daggers.ts. It hurts nobody. */ special: { time: 260, contact: 70, damage: 0, stagger: 0, push: 0, pull: 0, charges: true }, then: [
    { time: 290, contact: 215, damage: 9, back: 1.2, stagger: 7, push: 0.3, pull: 0, reach: 1.7, arc: Math.PI, charges: true },
    { time: 340, contact: 75, damage: 9, back: 1.2, stagger: 10, push: 1.6, pull: 0, reach: 1.7, arc: Math.PI, charges: true },
  ] } as const satisfies Weapon;

/** The weight of each blow, as in swing-pull.ts. */
export const DAGGER_PULLS: readonly PullShape[] = [pulls(40, 45, 0.15), pulls(40, 90, -0.15), pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(60, 60), pulls(60, 80), pulls(45, 40), pulls(20, 150)];
