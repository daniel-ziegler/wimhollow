// Whether a world has the trial of gathering: one profession of 16 levels with its picks, half of everything at the first level, the gatherer's bag with brook flax, the rare trees, and the two new rocks with their tools and recipes.
// The world itself knows it, as a saved note, so that everyone in it gets the same. Without the note all of it is as it was. Only the lab sets it (features/gather-try.ts).
import type { Adventure } from './adventure';

const NOTE = 'gathers';
export const isGathering = (adventure: Adventure) => adventure.gear && adventure.recall(NOTE) === true;
export const setGathering = (adventure: Adventure, on: boolean) => adventure.remember(NOTE, on ? true : null);
