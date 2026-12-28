// The bag, bar and chest where each thing lies in one place and stays where it is put (features/carry.ts). For now only on the page for gathering and crafting, until Tobias has tried it there.
// Once it is in the game for everyone, take this file and the old way out of features/bag.ts and features/chest-window.ts.
import { TEST } from '../address';
import { FRESH_CRAFT } from '../fresh-craft';

export const NEAT = TEST === 'craft' || FRESH_CRAFT.some(f => f.id === TEST);
