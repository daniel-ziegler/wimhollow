// What people have learned about cutting wood and mining, and that each tree and rock teaches them. Cooking keeps its own beside the dishes that someone has made (skillOf in cooking.ts). The levels are in rules/professions.ts.
import type { Adventure, Note } from '../adventure';
import { FIRST_OF_KIND, isKnack, KNACKS, levelAt, type Craft, type KnackId } from '../professions';
import type { Player } from '../world';

export type Learning = 'woodcutting' | 'mining';
/** kinds: the trees or rocks that they have cut or broken before. */
interface Known { learned: number; kinds: string[] }
/** To each person. level: the one that they have just reached. */
export interface SkillNews { learned: number; level?: number }
/** Saved with a world, so never rename it. */
const noteOf = (adventure: Adventure, player: Player, craft: Learning) => `skill:${craft}:${adventure.key(player)}`;
const FEATURE = { woodcutting: 'chopping', mining: 'mining' } as const;

function knownOf(adventure: Adventure, player: Player, craft: Learning): Known {
  const note = adventure.recall(noteOf(adventure, player, craft)) as Partial<Known> | undefined;
  return { learned: Number(note?.learned) || 0, kinds: note?.kinds ?? [] };
}
export const learnedOf = (adventure: Adventure, player: Player, craft: Learning) => knownOf(adventure, player, craft).learned;
export function setLearned(adventure: Adventure, player: Player, craft: Learning, learned: number, kinds = knownOf(adventure, player, craft).kinds) {
  const before = levelAt(learnedOf(adventure, player, craft)), level = levelAt(learned);
  adventure.remember(noteOf(adventure, player, craft), { learned, kinds } as unknown as Note);
  adventure.news(FEATURE[craft], { learned, ...(level > before && { level }) }, player);
}
export function teach(adventure: Adventure, player: Player, craft: Learning, kind: string, points: number) {
  const { learned, kinds } = knownOf(adventure, player, craft), isNew = !kinds.includes(kind);
  setLearned(adventure, player, craft, learned + points + (isNew ? FIRST_OF_KIND : 0), isNew ? [...kinds, kind] : kinds);
}

// ---- knacks ----
/** Saved with a world, so never rename it. */
const knacksOf = (adventure: Adventure, player: Player) => `knacks:${adventure.key(player)}`;
export function pickedBy(adventure: Adventure, player: Player): KnackId[] { const note = adventure.recall(knacksOf(adventure, player)); return Array.isArray(note) ? (note as unknown[]).filter(isKnack) : []; }
export const keepPicked = (adventure: Adventure, player: Player, picked: readonly KnackId[]) => adventure.remember(knacksOf(adventure, player), picked.length ? [...picked] : null);
/** The points of any profession. Cooking keeps its own, see skillOf in cooking.ts. */
export const pointsOf = (adventure: Adventure, player: Player, craft: Craft) => (craft === 'cooking' ? Number((adventure.recall(`cooking:skill:${adventure.key(player)}`) as Partial<Known> | undefined)?.learned) || 0 : learnedOf(adventure, player, craft));
/** Whether they picked it, and are far enough for it. */
export const hasKnack = (adventure: Adventure, player: Player, id: KnackId) => pickedBy(adventure, player).includes(id) && levelAt(pointsOf(adventure, player, KNACKS[id].craft)) >= KNACKS[id].at;

export const tellLearned = (adventure: Adventure, player: Player, craft: Learning) => adventure.news(FEATURE[craft], { learned: learnedOf(adventure, player, craft) }, player);
