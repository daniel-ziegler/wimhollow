// The newer kind of gear, while it is being tried: a main hand, a pendant and boots, and no off-hands. The pendant holds spirit energy, and elements come from patches.
// Only the page for trying fights turns it on (/?test=feel), where browser and rules run together. A server never does, so nobody's saved world knows of it.
export const SPIRIT = { on: false };

export type Energy = 'yellow' | 'blue';
/** most: how much of it a pendant holds. fights, calm: how much comes back each second in a fight, and out of one. One point does the same in all of them, so everything has only one cost.
 * To add a kind: a line here and in ENERGY_LOOKS (client/ui/features/spirit.ts), and a pendant with that `energy` in gear-items.ts. */
export const ENERGIES: Record<Energy, { name: string; most: number; fights: number; calm: number }> = {
  yellow: { name: 'Yellow Spirit', most: 30, fights: 6, calm: 12 },
  blue: { name: 'Blue Spirit', most: 120, fights: 2.5, calm: 20 },
};
/** What Shift does with each kind. lasts: how long it goes on, or waits for you. wait: until it can be done again. Milliseconds.
 * yellow: every swing that hits gives back so much. blue: it costs so much, and the next thing that costs energy is so many times as strong. */
export const RELEASES = {
  yellow: { name: 'Rush', lasts: 4000, wait: 12000, gives: 8 },
  blue: { name: 'Surge', lasts: 6000, wait: 3000, costs: 50, stronger: 2.5 },
};
/** What patches cost each time they do something by themselves: use a piece of gear, burst, repeat a hit, cast a spell, or make the next use of something better. Whatever only passes something on is free. */
export const COSTS = { uses: 15, bursts: 10, echoes: 10, casts: 15, moment: 5 };
/** What a Queen Bee gives back when she points at a pendant. */
export const GIVES = { bee: 10 };
/** Milliseconds. fight: how long a fight goes on after the last hit, given or taken. gap: between two uses of a right click, which has no other wait. */
export const FLOW = { fight: 4000, gap: 300 };
