// What you have learned about each profession and which knacks you picked, as the server last said. The lists are in rules/professions.ts.
import { armsFrom, CRAFT_IDS, KNACK, KNACKS, landed, levelAt, NO_FLOW, openPicks, stacksFrom, waterFrom, wideFrom, type Big, type Craft, type Flow, type KnackId } from '../rules/professions';

export const learned = Object.fromEntries(CRAFT_IDS.map(craft => [craft, 0])) as Record<Craft, number>;
/** Every tree, rock, plant and find that you had, and every crop, by the names that the rules give them. */
export const met = { gathering: new Set<string>(), farming: new Set<string>() };
/** In the order that you picked them. */
export const picked = new Set<KnackId>();
/** Whether you picked it and are far enough for it. */
export const hasKnack = (id: KnackId) => picked.has(id) && levelAt(KNACKS[id].craft, learned[KNACKS[id].craft]) >= KNACKS[id].at;
/** The big levels of a profession where you can pick and haven't. */
export const waiting = (craft: Craft): Big[] => openPicks(craft, levelAt(craft, learned[craft]), picked);
/** What you are in the middle of. The browser counts your blows ahead, and the server has the last word. */
let now: Flow = NO_FLOW;
export const flow = () => now;
export const setFlow = (next: Flow) => { now = next; };
/** How many times as wide the part of your blows is that counts as perfect. */
export const wider = () => wideFrom(learned.gathering);
/** How many times as hard you hit trees and rocks. */
export const arms = () => armsFrom(hasKnack);
/** How many more waterings fit in your pail. */
export const moreWater = () => waterFrom(learned.farming);
/** How many times as many gathered things fit in one of your stacks. */
export const stacksGrow = () => stacksFrom(learned.gathering, hasKnack);
/** Counts a blow of yours and says what it counts as. under: a few words below "Perfect!", or nothing. */
export function countBlow(blow: Parameters<typeof landed>[1]): { blow: typeof blow; saved: boolean; under: string } {
  const is = landed(now, blow, hasKnack), { chain } = is.flow;
  now = is.flow;
  const luck = Math.round(Math.min(KNACK.chain.most, chain) * KNACK.chain.luck * 100);
  return { ...is, under: is.saved ? 'Safety net' : is.wave ? 'Shockwave' : hasKnack('hot_streak') && chain > 1 ? `Rare finds +${luck}%` : '' };
}
