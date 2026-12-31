// Small finds that tools take. Luck may bring one sooner, but nobody waits for it forever: after so many trees or rocks without one, the next has it for certain. Counted for each person in features/sure.ts.
import type { Wood } from './chopping';
import type { ItemId } from './items';
import type { Ore } from './mining';

/** of: the trees or rocks that count. after: the one that has it at the latest. */
export const CERTAIN = {
  bark_curl: { of: ['birch'], after: 6 }, star_iron: { of: ['stone', 'nightglass'], after: 10 }, moonstone: { of: ['dawnsilver', 'rose_quartz'], after: 8 },
} as const satisfies { readonly [I in ItemId]?: { readonly of: readonly (Wood | Ore)[]; readonly after: number } };
export type CertainId = keyof typeof CERTAIN;
export const CERTAIN_IDS = Object.keys(CERTAIN) as CertainId[];
/** After how many at the latest this kind of tree or rock gives it, or nothing for what only luck brings. */
export const latest = (item: ItemId, from: Wood | Ore): number | undefined => CERTAIN_IDS.filter(id => id === item && (CERTAIN[id].of as readonly string[]).includes(from)).map(id => CERTAIN[id].after)[0];
