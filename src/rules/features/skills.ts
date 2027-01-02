// What people have learned about each profession, and which knacks they picked. Cooking keeps its points beside the dishes that someone has made (skillOf in cooking.ts). The levels and the knacks are in rules/professions.ts.
import type { Adventure, Note } from '../adventure';
import { CRAFT_IDS, FIRST_OF_KIND, isKnack, KNACKS, levelAt, moved, type Craft, type KnackId } from '../professions';
import type { Named, Player } from '../world';

export type Learning = Exclude<Craft, 'cooking'>;
/** kinds: the trees, rocks, plants or finds that they have had before. */
interface Known { learned: number; kinds: string[]; /** By which points it is counted. Notes from before the harder trees and rocks taught more have none. */ scale?: number }
const SCALE = 2;
/** To each person. kinds: all that they have had of it, when that is new. level: the one that they have just reached. found: this was the first time that they did anything of it. */
export interface SkillNews { craft: Learning; learned: number; kinds?: string[]; level?: number; found?: true }
/** Saved with a world, so never rename it. */
const noteOf = (adventure: Adventure, player: Named, craft: Craft) => `${craft === 'cooking' ? 'cooking:skill' : `skill:${craft}`}:${adventure.key(player)}`;

function knownOf(adventure: Adventure, player: Named, craft: Craft): Known {
  const note = adventure.recall(noteOf(adventure, player, craft)) as Partial<Known> | undefined;
  const learned = Number(note?.learned) || 0, kinds = note?.kinds ?? [];
  if (craft !== 'gathering') return { learned, kinds };
  return { learned: note?.scale === SCALE ? learned : moved(learned), kinds, scale: SCALE };
}
export const learnedOf = (adventure: Adventure, player: Named, craft: Craft) => knownOf(adventure, player, craft).learned;
export function setLearned(adventure: Adventure, player: Player, craft: Learning, learned: number, more: Partial<Known> = {}, found = false) {
  const had = knownOf(adventure, player, craft), before = levelAt(craft, had.learned), level = levelAt(craft, learned);
  adventure.remember(noteOf(adventure, player, craft), { ...had, ...more, learned } as unknown as Note);
  adventure.news('knacks', { craft, learned, ...(more.kinds && { kinds: more.kinds }), ...(level > before && { level }), ...(found && { found }) }, player);
}
export function teach(adventure: Adventure, player: Player, craft: Learning, kind: string, points: number) {
  const { learned, kinds } = knownOf(adventure, player, craft), first = !kinds.includes(kind);
  setLearned(adventure, player, craft, learned + points + (first ? FIRST_OF_KIND : 0), first ? { kinds: [...kinds, kind] } : {}, learned === 0);
}
export const tellLearned = (adventure: Adventure, player: Player, craft: Learning) => { const { learned, kinds } = knownOf(adventure, player, craft); adventure.news('knacks', { craft, learned, kinds }, player); };

// ---- bit by bit ----
/** Saved with a world, so never rename it. */
const stepsNote = (adventure: Adventure, player: Named) => `professions:bit:${adventure.key(player)}`;
/** Someone who begins now finds the professions one by one (client/trades.ts). Whoever had learned something before that was so has no note, and goes on seeing everything. Call it when they come in. */
export function showsAll(adventure: Adventure, player: Named): boolean {
  if (adventure.recall(stepsNote(adventure, player))) return false;
  if (CRAFT_IDS.some(craft => learnedOf(adventure, player, craft) > 0) || pickedBy(adventure, player).length) return true;
  bitByBit(adventure, player);
  return false;
}
/** Saved with a world, so never rename it. */
const mapNote = (adventure: Adventure, player: Named) => `professions:map:${adventure.key(player)}`;
/** Until the Treasure map did it, finds showed on the map from gathering level 4 on. Whether someone had that and has no such map, so that they are told once. Call it when they come in. */
export function lostSight(adventure: Adventure, player: Named): boolean {
  if (adventure.recall(mapNote(adventure, player))) return false;
  adventure.remember(mapNote(adventure, player), true);
  return levelAt('gathering', learnedOf(adventure, player, 'gathering')) >= KNACKS.treasure_map.at && !hasKnack(adventure, player, 'treasure_map');
}
export const bitByBit = (adventure: Adventure, player: Named) => adventure.remember(stepsNote(adventure, player), true);
/** For test links: as if they had these points already. Before they come in, so that nothing is announced. */
export function beginWith(adventure: Adventure, player: Named, craft: Craft, points: number) {
  adventure.remember(noteOf(adventure, player, craft), { ...knownOf(adventure, player, craft), learned: points } as unknown as Note);
  adventure.remember(mapNote(adventure, player), true);
  bitByBit(adventure, player);
}

// ---- knacks ----
/** Saved with a world, so never rename it. */
const knacksOf = (adventure: Adventure, player: Named) => `knacks:${adventure.key(player)}`;
export function pickedBy(adventure: Adventure, player: Named): KnackId[] { const note = adventure.recall(knacksOf(adventure, player)); return Array.isArray(note) ? (note as unknown[]).filter(isKnack) : []; }
export const keepPicked = (adventure: Adventure, player: Player, picked: readonly KnackId[]) => adventure.remember(knacksOf(adventure, player), picked.length ? [...picked] : null);
/** Whether they picked it, and are far enough for it. */
export const hasKnack = (adventure: Adventure, player: Named, id: KnackId) => pickedBy(adventure, player).includes(id) && levelAt(KNACKS[id].craft, learnedOf(adventure, player, KNACKS[id].craft)) >= KNACKS[id].at;
