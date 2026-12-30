// What the browser hears of the Healer imp (kinds/new-mender.ts, and kinds/mender.ts for the one before), to show whom it mends, how much, and what is coming. Nothing of it is saved.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import type { Feature } from './feature';
import type { Imp } from './imps';

/** by and on are enemies. `lights` begins it and takes `ms`. `healed` ends it, and without `on` nobody was mended.
 * The new one: `beat` comes again and again while its vine is on somebody, and says how much they got, until `ends`. `warns` begins its ring, and `pulse` is when it mends all these at once. */
export type HealerNews = { t: 'lights'; by: number; on: number; ms: number } | { t: 'healed'; by: number; on?: number }
  | { t: 'beat'; by: number; on: number; much: number } | { t: 'ends'; by: number } | { t: 'warns'; by: number; ms: number; wide: number } | { t: 'pulse'; by: number; wide: number; to: [id: number, much: number][] };
const tell = (adventure: Adventure, news: HealerNews) => adventure.news('healer', news as unknown as Note);
export const lights = (adventure: Adventure, by: Imp, on: Imp, ms: number) => tell(adventure, { t: 'lights', by: by.id, on: on.id, ms: Math.round(ms) });
export const healed = (adventure: Adventure, by: Imp, on: Imp | null) => tell(adventure, { t: 'healed', by: by.id, ...(on && { on: on.id }) });
export const beats = (adventure: Adventure, by: Imp, on: Imp, much: number) => tell(adventure, { t: 'beat', by: by.id, on: on.id, much: round(much) });
export const ends = (adventure: Adventure, by: Imp) => tell(adventure, { t: 'ends', by: by.id });
export const warns = (adventure: Adventure, by: Imp, ms: number, wide: number) => tell(adventure, { t: 'warns', by: by.id, ms: Math.round(ms), wide });
export const pulses = (adventure: Adventure, by: Imp, wide: number, to: readonly [number, number][]) => tell(adventure, { t: 'pulse', by: by.id, wide, to: to.map(([id, much]) => [id, round(much)]) });

export const healer: Feature = {};
