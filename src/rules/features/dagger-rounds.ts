// The numbers of the Nightglass Daggers, as they are now and as they were in the round before, which the lab can go back to (`playRound`). They are only in the lab so far.
// How they move is in client/view/moves/dagger-dance.ts, with these times in it, so change both together.
import type { Weapon } from './combat';
import type { PullShape } from './swing-pull';

/** Which round is played now. */
export const DAGGERS = { round: 3 as 2 | 3 };
const pulls = (before: number, after: number, aside = 0): PullShape => ({ before, after, aside });
/** Each cut is drawn back for a moment, goes through in about a twentieth of a second, and rests for a moment. */
const cut = { time: 240, contact: 92, damage: 6.5, stagger: 4, push: 0.6, pull: 0.16 }, stab = { damage: 10, reach: 1.9, line: 0.55 };

/** With nobody in reach, each blow of the combo is a tiny dash toward the enemy that they go for, up to so many tiles, and the double stab a slightly bigger one. */
export const SEEKS = { each: 0.5, last: 1.3 };
/** Those of the third round. */
const swift = { ...cut, damage: 5.8, back: 1.2, seeks: SEEKS.each }, twin = { ...stab, damage: 9, back: 1.2, seeks: SEEKS.last };

/** 2: right, left, right, left, a whole turn that cuts with one and then the other, and two stabs, one with each hand. Both stabs are hits of their own. The right click comes out in two whole turns, which hit all around.
 * 3: the same time for all of it, but not evenly: two cuts right behind each other, a breath, two more, a short wind-up, two whole turns, a shorter one, and both stabs as good as at once. Less damage, but more from behind (`back`). */
export const DAGGER_ROUNDS = {
  2: { reach: 1.4, arc: 1.55, most: 3, hearts: 0, from: 3.8, walks: 0.85, moves: [
    cut, { ...cut }, { ...cut }, { ...cut, time: 255 },
    { ...cut, time: 225, contact: 150, push: 0.2, arc: Math.PI, leads: true },
    { ...cut, time: 225, contact: 105, push: 0.2, arc: Math.PI },
    { ...stab, time: 215, contact: 130, stagger: 7, push: 0.2, pull: 0.3, leads: true },
    { ...stab, time: 440, contact: 95, stagger: 14, push: 2.6, pull: 0.25 },
  ], special: { time: 290, contact: 215, damage: 10, stagger: 7, push: 0.3, pull: 0, reach: 1.7, arc: Math.PI, charges: true }, then: [
    { time: 340, contact: 75, damage: 10, stagger: 10, push: 1.6, pull: 0, reach: 1.7, arc: Math.PI, charges: true },
  ] },
  3: { reach: 1.4, arc: 1.55, most: 3, hearts: 0, from: 3.8, walks: 0.85, moves: [
    { ...swift, time: 140 }, { ...swift, time: 340 }, { ...swift, time: 160 }, { ...swift, time: 290 },
    { ...swift, time: 300, contact: 210, push: 0.2, arc: Math.PI, leads: true },
    { ...swift, time: 200, contact: 110, push: 0.2, arc: Math.PI },
    { ...twin, time: 245, contact: 228, stagger: 7, push: 0.2, pull: 0.35, leads: true },
    { ...twin, seeks: 0, time: 405, contact: 28, stagger: 14, push: 2.6, pull: 0.2 },
  ], special: { time: 290, contact: 215, damage: 9, back: 1.2, stagger: 7, push: 0.3, pull: 0, reach: 1.7, arc: Math.PI, charges: true }, then: [
    { time: 340, contact: 75, damage: 9, back: 1.2, stagger: 10, push: 1.6, pull: 0, reach: 1.7, arc: Math.PI, charges: true },
  ] },
} as const satisfies Record<2 | 3, Weapon>;

/** The weight of each blow, as in swing-pull.ts. */
export const DAGGER_PULLS: Record<2 | 3, readonly PullShape[]> = {
  2: [pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(60, 60), pulls(60, 90), pulls(45, 60), pulls(45, 150)],
  3: [pulls(40, 45, 0.15), pulls(40, 90, -0.15), pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(60, 60), pulls(60, 80), pulls(45, 40), pulls(20, 150)],
};
