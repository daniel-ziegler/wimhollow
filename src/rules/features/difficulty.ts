// How hard fights are in one saved world: easy, normal or hard, picked with a new game. This is all there is to it: a few factors, asked in three places.
// Normal is the game as it is tuned, so a change to an enemy or a weapon never needs a look here.
// The choice is a note of the world, so it is saved and goes with it. A world without the note is normal.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import { MOST_BLOW } from './kinds/strength';

/** harm: what every blow, boss and poison takes from people. many: how many wild enemies live in each home (dens.ts). Neither changes what an enemy does, its health or what it drops. */
export const DIFFICULTIES = {
  easy: { harm: 0.6, many: 0.7 },
  normal: { harm: 1, many: 1 },
  hard: { harm: 1.4, many: 1.4 },
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as Difficulty[];
export const isDifficulty = (value: unknown): value is Difficulty => typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value);

const KEY = 'difficulty';
/** For the `notes` of a new save. */
export const difficultyNote = (difficulty: Difficulty): [key: string, value: Note] => [KEY, difficulty];
export function difficultyOf(adventure: Adventure): Difficulty { const kept = adventure.recall(KEY); return isDifficulty(kept) ? kept : 'normal'; }
/** Blows change at once, and homes when they next fill up. No message from a browser leads here, or anyone could change it for everyone in a shared world. */
export function setDifficulty(adventure: Adventure, difficulty: Difficulty) { if (difficulty !== difficultyOf(adventure)) adventure.remember(KEY, difficulty); }

/** What a blow takes here. Hard lifts none over what the strongest enemy may do, so nobody falls at one blow from full health. */
export function harmIn(adventure: Adventure, damage: number): number {
  const { harm } = DIFFICULTIES[difficultyOf(adventure)];
  return harm === 1 ? damage : harm < 1 ? round(damage * harm) : Math.max(damage, Math.min(MOST_BLOW, round(damage * harm)));
}
/** How many live in a home here, where it would be `many`. A part of one is one more now and then. There is always one. */
export function manyIn(adventure: Adventure, many: number): number {
  const factor = DIFFICULTIES[difficultyOf(adventure)].many;
  return factor === 1 || many < 1 ? many : Math.max(1, Math.floor(many * factor + adventure.random()));
}
