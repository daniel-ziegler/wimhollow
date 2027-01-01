// What the songs of the Moonwood Harp do to an enemy that hears them (harp.ts). It is kept with the enemy, so that whatever moves or hurts it can ask without knowing about harps.
/** So many times as fast it walks and attacks, and so many times the harm a hit does it. */
export interface Sung { walks: number; attacks: number; takes: number }
interface Hears { slowed?: number; heavy?: number; sung?: Sung | undefined }
/** No attack takes longer than twice as long, however much adds to it. */
const LEAST = 0.5;
/** How fast a small enemy winds up and gets over an attack. */
export const heavyOf = (who: Hears): number => { const all = (who.heavy ?? 1) * (who.sung?.attacks ?? 1); return who.sung ? Math.max(LEAST, all) : all; };
/** How fast the pauses of a boss go by. */
export const tempoOf = (who: Hears | undefined): number => { const all = (who?.slowed ?? 1) * (who?.sung?.attacks ?? 1); return who?.sung ? Math.max(LEAST, all) : all; };
export const takesOf = (who: Hears | undefined): number => who?.sung?.takes ?? 1;
