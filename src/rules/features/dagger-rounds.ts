// The numbers of the Nightglass Daggers, as they are now and as they were in the round before, which the lab can go back to (`playRound`). They are only in the lab so far.
// How they move is in client/view/moves/dagger-dance.ts, with these times in it, so change both together.
import type { Weapon } from './combat';
import type { PullShape } from './swing-pull';

/** Which round is played now. */
export const DAGGERS = { round: 2 as 1 | 2 };
const pulls = (before: number, after: number, aside = 0): PullShape => ({ before, after, aside });
/** Each cut is drawn back for a moment, goes through in about a twentieth of a second, and rests for a moment. */
const cut = { time: 240, contact: 92, damage: 6.5, stagger: 4, push: 0.6, pull: 0.16 }, stab = { damage: 10, reach: 1.9, line: 0.55 };

/** 1: six fast cuts and one stab with both. The right click is a stab from above.
 * 2: right, left, right, left, a whole turn that cuts with one and then the other, and two stabs, one with each hand. Both stabs are hits of their own. The right click comes out in two whole turns, which hit all around. */
export const DAGGER_ROUNDS = {
  1: { reach: 1.2, arc: 1.5, most: 3, hearts: 0, from: 3.6, walks: 0.85, moves: [
    { time: 200, contact: 95, damage: 5, stagger: 3, push: 0.4, pull: 0.12 },
    { time: 200, contact: 95, damage: 5, stagger: 3, push: 0.4, pull: 0.12 },
    { time: 200, contact: 95, damage: 5, stagger: 3, push: 0.4, pull: 0.12 },
    { time: 220, contact: 95, damage: 5, stagger: 3, push: 0.4, pull: 0.12 },
    { time: 190, contact: 125, damage: 5, stagger: 3, push: 0.2, pull: 0.15, arc: Math.PI, leads: true },
    { time: 210, contact: 100, damage: 5, stagger: 3, push: 0.2, pull: 0.15, arc: Math.PI },
    { time: 560, contact: 190, damage: 14.5, stagger: 16, push: 2.6, pull: 0.45, reach: 1.6, line: 0.5 },
  ], special: { time: 460, contact: 215, damage: 17.5, stagger: 14, push: 1.2, pull: 0, reach: 1.7, line: 0.55, charges: true }, then: [] },
  2: { reach: 1.4, arc: 1.55, most: 3, hearts: 0, from: 3.8, walks: 0.85, moves: [
    cut, { ...cut }, { ...cut }, { ...cut, time: 255 },
    { ...cut, time: 225, contact: 150, push: 0.2, arc: Math.PI, leads: true },
    { ...cut, time: 225, contact: 105, push: 0.2, arc: Math.PI },
    { ...stab, time: 215, contact: 130, stagger: 7, push: 0.2, pull: 0.3, leads: true },
    { ...stab, time: 440, contact: 95, stagger: 14, push: 2.6, pull: 0.25 },
  ], special: { time: 290, contact: 215, damage: 10, stagger: 7, push: 0.3, pull: 0, reach: 1.7, arc: Math.PI, charges: true }, then: [
    { time: 340, contact: 75, damage: 10, stagger: 10, push: 1.6, pull: 0, reach: 1.7, arc: Math.PI, charges: true },
  ] },
} as const satisfies Record<1 | 2, Weapon>;

/** The weight of each blow, as in swing-pull.ts. */
export const DAGGER_PULLS: Record<1 | 2, readonly PullShape[]> = {
  1: [pulls(50, 80, 0.2), pulls(50, 80, -0.2), pulls(50, 80, 0.2), pulls(50, 80, -0.2), pulls(60, 60), pulls(60, 90), pulls(55, 200)],
  2: [pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(40, 60, 0.15), pulls(40, 60, -0.15), pulls(60, 60), pulls(60, 90), pulls(45, 60), pulls(45, 150)],
};
