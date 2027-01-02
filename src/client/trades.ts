// Which professions someone sees. They come one by one: each is there once you have done something of it, and until then nothing mentions it. Whoever had learned something before that was so goes on seeing all of them (showsAll in rules/features/skills.ts).
import { CRAFT_IDS, type Craft } from '../rules/professions';
import type { Items } from '../rules/items';
import { learned, waiting } from './skills';
import { BUILDING, home, homeWaits } from './ui/home-building';

export type Trade = Craft | typeof BUILDING;
export const trades = {
  /** They see every profession, and every level of each as the page opens. */ all: false,
  /** Found and not looked at yet. */ fresh: new Set<Craft>(),
  /** Whether the page shows every level and find, or only what comes next. null until someone chose. */ whole: null as boolean | null,
};
export const showsWhole = () => trades.whole ?? trades.all;
/** Home building begins with the wand, and stays as long as you have a house. */
export const shownTrades = (bag: Readonly<Items>): Trade[] => [...CRAFT_IDS.filter(craft => trades.all || learned[craft] > 0), ...(trades.all || bag.builders_wand || home.now?.house ? [BUILDING] as const : [])];
/** How many of them want you to look. */
export const tradesWait = () => CRAFT_IDS.filter(craft => waiting(craft).length || trades.fresh.has(craft)).length + Number(homeWaits() > 0);
/** The one that opens by itself: where something waits to be picked, then one that you just found, or else the first. */
export function firstTrade(bag: Readonly<Items>): Trade {
  const shown = shownTrades(bag);
  return shown.find(id => id !== BUILDING && waiting(id).length) ?? (homeWaits() ? BUILDING : undefined) ?? shown.find(id => id !== BUILDING && trades.fresh.has(id)) ?? shown[0] ?? CRAFT_IDS[0]!;
}
