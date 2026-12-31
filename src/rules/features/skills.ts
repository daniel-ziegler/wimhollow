// What people have learned about gathering and farming, from each tree, rock, crop and find. Cooking keeps its own beside the dishes that someone has made (skillOf in cooking.ts). The levels are in rules/professions.ts.
import type { Adventure, Note } from '../adventure';
import { FIRST_OF_KIND, isKnack, KNACKS, levelAt, type Craft, type KnackId } from '../professions';
import { isGathering } from '../gathers';
import type { Named, Player } from '../world';

export type Learning = Exclude<Craft, 'cooking'>;
/** kinds: the trees, rocks, crops or finds that they have had before. count: how many crops or finds in all, for the knacks that bring something every so often. */
interface Known { learned: number; kinds: string[]; count: number }
/** To each person. level: the one that they have just reached. */
export interface SkillNews { craft: Learning; learned: number; level?: number }
/** Saved with a world, so never rename it. */
const noteOf = (adventure: Adventure, player: Named, craft: Learning) => `skill:${craft}:${adventure.key(player)}`;

function knownOf(adventure: Adventure, player: Named, craft: Learning): Known {
  const note = adventure.recall(noteOf(adventure, player, craft)) as Partial<Known> | undefined;
  return { learned: Number(note?.learned) || 0, kinds: note?.kinds ?? [], count: Number(note?.count) || 0 };
}
export const learnedOf = (adventure: Adventure, player: Named, craft: Learning) => knownOf(adventure, player, craft).learned;
export function setLearned(adventure: Adventure, player: Player, craft: Learning, learned: number, more: Partial<Known> = {}) {
  const had = knownOf(adventure, player, craft), before = levelAt(craft, had.learned), level = levelAt(craft, learned);
  adventure.remember(noteOf(adventure, player, craft), { ...had, ...more, learned } as unknown as Note);
  adventure.news('knacks', { craft, learned, ...(level > before && { level }) }, player);
}
export const teach = (adventure: Adventure, player: Player, craft: Learning, kind: string, points: number) => teachAll(adventure, player, craft, [[kind, points]]);
/** Several at once, such as a whole bed, which is written down only once. Returns how many there were before in all. */
export function teachAll(adventure: Adventure, player: Player, craft: Learning, all: readonly (readonly [kind: string, points: number])[]): number {
  const { learned, kinds, count } = knownOf(adventure, player, craft), fresh = [...new Set(all.map(([kind]) => kind))].filter(kind => !kinds.includes(kind));
  if (all.length) setLearned(adventure, player, craft, learned + all.reduce((sum, [, points]) => sum + points, 0) + fresh.length * FIRST_OF_KIND, { kinds: [...kinds, ...fresh], count: count + all.length });
  return count;
}
/** How often every so-many-th fell among these. */
export const nthsIn = (before: number, many: number, every: number) => Math.floor((before + many) / every) - Math.floor(before / every);

// ---- knacks ----
/** Saved with a world, so never rename it. */
const knacksOf = (adventure: Adventure, player: Named) => `knacks:${adventure.key(player)}`;
export function pickedBy(adventure: Adventure, player: Named): KnackId[] { const note = adventure.recall(knacksOf(adventure, player)); return Array.isArray(note) ? (note as unknown[]).filter(isKnack) : []; }
export const keepPicked = (adventure: Adventure, player: Player, picked: readonly KnackId[]) => adventure.remember(knacksOf(adventure, player), picked.length ? [...picked] : null);
/** The points of any profession. Cooking keeps its own, see skillOf in cooking.ts. */
export const pointsOf = (adventure: Adventure, player: Named, craft: Craft) => (craft === 'cooking' ? Number((adventure.recall(`cooking:skill:${adventure.key(player)}`) as Partial<Known> | undefined)?.learned) || 0 : learnedOf(adventure, player, craft));
/** Gathering is a profession only where it is on trial. */
export const isOpen = (adventure: Adventure, craft: Craft) => craft !== 'gathering' || isGathering(adventure);
/** Whether they picked it, and are far enough for it. */
export const hasKnack = (adventure: Adventure, player: Named, id: KnackId) => pickedBy(adventure, player).includes(id) && isOpen(adventure, KNACKS[id].craft) && levelAt(KNACKS[id].craft, pointsOf(adventure, player, KNACKS[id].craft)) >= KNACKS[id].at;

export const tellLearned = (adventure: Adventure, player: Player, craft: Learning) => adventure.news('knacks', { craft, learned: learnedOf(adventure, player, craft) }, player);
