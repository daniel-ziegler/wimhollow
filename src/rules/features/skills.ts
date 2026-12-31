// What people have learned about each profession, and which knacks they picked. The levels and the knacks are in rules/professions.ts.
import type { Adventure, Note } from '../adventure';
import { FIRST_OF_KIND, isKnack, KNACKS, levelAt, type Craft, type KnackId } from '../professions';
import type { Player } from '../world';

/** kinds: the trees, rocks, plants or finds that they have had before. */
interface Known { learned: number; kinds: string[] }
/** To each person. level: the one that they have just reached. */
export interface SkillNews { craft: Craft; learned: number; level?: number }
/** Saved with a world, so never rename it. */
const noteOf = (adventure: Adventure, player: Player, craft: Craft) => `skill:${craft}:${adventure.key(player)}`;

function knownOf(adventure: Adventure, player: Player, craft: Craft): Known {
  const note = adventure.recall(noteOf(adventure, player, craft)) as Partial<Known> | undefined;
  return { learned: Number(note?.learned) || 0, kinds: note?.kinds ?? [] };
}
export const learnedOf = (adventure: Adventure, player: Player, craft: Craft) => knownOf(adventure, player, craft).learned;
export function setLearned(adventure: Adventure, player: Player, craft: Craft, learned: number, more: Partial<Known> = {}) {
  const had = knownOf(adventure, player, craft), before = levelAt(craft, had.learned), level = levelAt(craft, learned);
  adventure.remember(noteOf(adventure, player, craft), { ...had, ...more, learned } as unknown as Note);
  adventure.news('knacks', { craft, learned, ...(level > before && { level }) }, player);
}
export function teach(adventure: Adventure, player: Player, craft: Craft, kind: string, points: number) {
  const { learned, kinds } = knownOf(adventure, player, craft), first = !kinds.includes(kind);
  setLearned(adventure, player, craft, learned + points + (first ? FIRST_OF_KIND : 0), first ? { kinds: [...kinds, kind] } : {});
}
export const tellLearned = (adventure: Adventure, player: Player, craft: Craft) => adventure.news('knacks', { craft, learned: learnedOf(adventure, player, craft) }, player);

// ---- knacks ----
/** Saved with a world, so never rename it. */
const knacksOf = (adventure: Adventure, player: Player) => `knacks:${adventure.key(player)}`;
export function pickedBy(adventure: Adventure, player: Player): KnackId[] { const note = adventure.recall(knacksOf(adventure, player)); return Array.isArray(note) ? (note as unknown[]).filter(isKnack) : []; }
export const keepPicked = (adventure: Adventure, player: Player, picked: readonly KnackId[]) => adventure.remember(knacksOf(adventure, player), picked.length ? [...picked] : null);
/** Whether they picked it, and are far enough for it. */
export const hasKnack = (adventure: Adventure, player: Player, id: KnackId) => pickedBy(adventure, player).includes(id) && levelAt(KNACKS[id].craft, learnedOf(adventure, player, KNACKS[id].craft)) >= KNACKS[id].at;
