// What the browser hears of the Healer imp (kinds/mender.ts), to show whom it is about to mend and whom it did. Nothing of it is saved.
import type { Adventure, Note } from '../adventure';
import type { Feature } from './feature';
import type { Imp } from './imps';

/** by and on are enemies. `lights` begins it and takes `ms`. `healed` ends it, and without `on` nobody was mended. */
export type HealerNews = { t: 'lights'; by: number; on: number; ms: number } | { t: 'healed'; by: number; on?: number };
const tell = (adventure: Adventure, news: HealerNews) => adventure.news('healer', news as unknown as Note);
export const lights = (adventure: Adventure, by: Imp, on: Imp, ms: number) => tell(adventure, { t: 'lights', by: by.id, on: on.id, ms: Math.round(ms) });
export const healed = (adventure: Adventure, by: Imp, on: Imp | null) => tell(adventure, { t: 'healed', by: by.id, ...(on && { on: on.id }) });

export const healer: Feature = {};
