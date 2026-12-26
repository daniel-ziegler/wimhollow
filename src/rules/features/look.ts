// How each person looks: the skin, hood and colors they picked when they first came. The browser knows what each number stands for, see client/wardrobe.ts.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { keepSafe } from './combat';
import type { Feature } from './feature';

/** What can be picked, and how many of each there are. Picks are saved as numbers, so new ones only ever go at the end of their list. */
export const CHOICES = { skin: 16, hood: 8, cloak: 16, rim: 16, scarf: 16 } as const;
export type Choice = keyof typeof CHOICES;
export type Picks = Record<Choice, number>;
/** looks: people who have picked, by number. choose: you haven't yet, so your screen for it opens. */
export type LookNews = { looks: [id: number, picks: Picks][]; choose: boolean };

/** Nothing hurts someone while they pick for the first time, nor for this long after, in milliseconds. */
const SAFE = 2000;
const picking = new WeakMap<Adventure, Set<Player>>();
const pickers = (adventure: Adventure) => {
  let all = picking.get(adventure);
  if (!all) picking.set(adventure, all = new Set());
  return all;
};
const NOTE = 'look:';
const note = (adventure: Adventure, player: Player) => `${NOTE}${adventure.key(player)}`;
/** Whether a note of the adventure is someone's look. */
export const isLook = (key: string) => key.startsWith(NOTE);
/** Tidy picks, or null if they can't be any. */
function tidy(value: unknown): Picks | null {
  if (typeof value !== 'object' || value === null) return null;
  const from = value as Record<string, unknown>, picks = {} as Picks;
  for (const [choice, count] of Object.entries(CHOICES) as [Choice, number][]) {
    const n = from[choice];
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n >= count) return null;
    picks[choice] = n;
  }
  return picks;
}
const looksOf = (adventure: Adventure, players: Iterable<Player>) => [...players].flatMap((player): LookNews['looks'] => { const picks = tidy(adventure.recall(note(adventure, player))); return picks ? [[player.id, picks]] : []; });

export const look: Feature = {
  joined(adventure, player) {
    const own = looksOf(adventure, [player]);
    adventure.news('look', { looks: looksOf(adventure, adventure.players.values()), choose: !own.length } satisfies LookNews, player);
    if (own.length) for (const other of adventure.players.values()) if (other !== player) adventure.news('look', { looks: own, choose: false } satisfies LookNews, other);
  },
  left(adventure, player) { pickers(adventure).delete(player); },
  step(adventure) { for (const player of pickers(adventure)) keepSafe(adventure, player, SAFE); },
  ask(adventure, player, { open, picks }) {
    if (open === true && !looksOf(adventure, [player]).length) pickers(adventure).add(player);
    const picked = tidy(picks);
    if (!picked) return;
    pickers(adventure).delete(player);
    adventure.remember(note(adventure, player), picked);
    adventure.news('look', { looks: [[player.id, picked]], choose: false } satisfies LookNews);
  },
};
