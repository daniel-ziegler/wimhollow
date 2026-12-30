// What you have learned about each profession and which knacks you picked, as the server last said. The lists are in rules/professions.ts.
import { BIG, CRAFT_IDS, KNACKS, knacksAt, levelAt, type Big, type Craft, type KnackId } from '../rules/professions';
import { eaterOf, type Eater } from '../rules/food';

export const learned: Record<Craft, number> = { cooking: 0, farming: 0, gathering: 0, woodcutting: 0, mining: 0 };
export const picked = new Set<KnackId>();
/** Whether you picked it and are far enough for it. */
export const hasKnack = (id: KnackId) => picked.has(id) && levelAt(learned[KNACKS[id].craft]) >= KNACKS[id].at;
/** The big levels of a profession where you can pick and haven't. */
export const waiting = (craft: Craft): Big[] => BIG.filter(at => levelAt(learned[craft]) >= at && !knacksAt(craft, at).some(id => picked.has(id)));
export const anyWaiting = () => CRAFT_IDS.some(craft => waiting(craft).length > 0);
/** What your cooking knacks do for whatever you eat. */
export const eater = (): Eater => eaterOf(hasKnack('long_glow'), hasKnack('big_appetite'));
