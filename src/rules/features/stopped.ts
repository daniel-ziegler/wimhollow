// What a stun takes back. A stun ends an enemy's attack and all that was still to come of it: that is one rule for every enemy and boss.
// Bosses keep it in bosses/boss.ts and toad.ts. Here is what the others have already announced but not done yet, wherever it is kept.
import type { Adventure } from '../adventure';
import type { Imp } from './imps';

/** Called for each enemy that is stunned. Take back what would still come from it, such as stones that are about to rise. What it has thrown already flies on. */
export const STUNNED: ((adventure: Adventure, imp: Imp) => void)[] = [];
