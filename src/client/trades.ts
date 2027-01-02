// Which professions someone sees. They come one by one: each is there once you have done something of it, and until then nothing mentions it. Whoever had learned something before that was so goes on seeing all of them (showsAll in rules/features/skills.ts).
import { bigsOf, CRAFT_IDS, levelAt, type Craft } from '../rules/professions';
import type { Items } from '../rules/items';
import { learned, waiting } from './skills';
import { BUILDING, home, homeWaits } from './ui/home-building';

export type Trade = Craft | typeof BUILDING;
export const trades = {
  /** They see every profession, and all parts of its page as it opens. */ all: false,
  /** Found and not looked at yet. */ fresh: new Set<Craft>(),
  /** Which parts of the page someone opened or folded themselves. */ open: new Map<Part, boolean>(),
};
/** The parts of a profession's page that fold. */
export const PARTS = ['levels', 'picks', 'finds'] as const;
export type Part = (typeof PARTS)[number];
export const isPart = (value: unknown): value is Part => (PARTS as readonly unknown[]).includes(value);
export const isOpen = (part: Part) => trades.open.get(part) ?? trades.all;
/** The first level with a pick. Until then the page shows only the levels up to it, and from then on the folded parts with everything else: Tobias's wish. */
export const firstGoal = (craft: Craft) => bigsOf(craft)[0]!;
export const showsParts = (craft: Craft) => trades.all || levelAt(craft, learned[craft]) >= firstGoal(craft);
/** Home building begins with the wand, and stays as long as you have a house. */
export const shownTrades = (bag: Readonly<Items>): Trade[] => [...CRAFT_IDS.filter(craft => trades.all || learned[craft] > 0), ...(trades.all || bag.builders_wand || home.now?.house ? [BUILDING] as const : [])];
/** How many of them want you to look. */
export const tradesWait = () => CRAFT_IDS.filter(craft => waiting(craft).length || trades.fresh.has(craft)).length + Number(homeWaits() > 0);
/** The one that opens by itself: where something waits to be picked, then one that you just found, or else the first. */
export function firstTrade(bag: Readonly<Items>): Trade {
  const shown = shownTrades(bag);
  return shown.find(id => id !== BUILDING && waiting(id).length) ?? (homeWaits() ? BUILDING : undefined) ?? shown.find(id => id !== BUILDING && trades.fresh.has(id)) ?? shown[0] ?? CRAFT_IDS[0]!;
}
