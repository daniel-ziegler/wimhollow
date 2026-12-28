// The Spinning Top: one more blow at the end of a combo, which is the weapon's own last one again, but bigger. People whirl around once and strike.
// Nothing here knows any weapon. A finale is the last move with a number, `finale`: 0 is the move as always, 1 the first of these, 2 what a second Spinning Top adds. moveIn() in combat.ts gives its times, and view/features/finale.ts how it looks.
// Whatever happens on the last blow of a combo happens on a finale too, because it asks for the last move.

/** Times in milliseconds. */
export const FINALE = {
  /** The whirl holds the blow back by this much, and it takes this much longer until they can go on. */
  whirl: 240, rest: 110,
  /** Each does so much more damage and healing than the last blow itself, a second one no more than the first. The whirl costs time, so with half of this it was no more damage at all. */
  power: 1.5,
  /** Reach and width, push, and how much longer the blade slows down in whoever it hits. */
  reach: 1.25, push: 1.5, stop: 1.6,
  /** One that follows another flows out of it: no pause between them, this part of its wind-up and whirl is gone, and the one before it only swings out for this part of its usual time. */
  blend: 0.34, follow: 0.375,
  /** People have so much longer to go on with the second one, for a thrown shield that has to come back first. */
  waits: 700,
  /** The most that one combo can have. */
  most: 3,
};
/** What part of a move's wind-up the whirl draws out. The strike itself is as quick as always. */
export const WINDS = 0.78;

/** A beam has no blow to whirl into, so it only gets stronger. */
export const whirls = (weapon: string) => weapon !== 'bloom_staff';
/** How much longer the wind-up takes, which is `winds` without a whirl. nth: which finale. One that flows out of another can even take less. */
export const whirlOf = (weapon: string, winds: number, nth: number) => (!nth || !whirls(weapon) ? 0 : nth > 1 ? FINALE.whirl - FINALE.blend * (winds + FINALE.whirl) : FINALE.whirl);
/** How many times as much it does. nth: which one, 0 for none. much: the Efficacy of the Spinning Tops. */
export const finalePower = (nth: number, much = 1) => (nth ? 1 + FINALE.power * much : 1);
export const finaleReach = (nth: number) => (nth ? FINALE.reach : 1);
/** Which finale comes after this move, or 0 when the combo goes on or begins again. last: whether the move was the last of its combo. many: how many there are. */
export const nextFinale = (last: boolean, was: number, many: number) => (last && was < many ? was + 1 : 0);
