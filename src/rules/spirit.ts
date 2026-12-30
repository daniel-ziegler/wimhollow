// The newer kind of gear: a main hand, a pendant and boots, and no off-hands. The pendant holds spirit energy, and elements come from patches.
// It is on in every world with gear, in the browser (client/address.ts) and on the server (enter() in server/room.ts), except on a few pages for trying the older kind.
export const SPIRIT = { on: false };

export type Energy = 'yellow' | 'blue';
/** most: how much of it a pendant holds. fights, calm: how much comes back each second in a fight, and out of one. One point does the same in all of them, so everything has only one cost.
 * To add a kind: a line here and in ENERGY_LOOKS (client/ui/features/spirit.ts), and a pendant with that `energy` in gear-items.ts. */
export const ENERGIES: Record<Energy, { name: string; most: number; fights: number; calm: number }> = {
  yellow: { name: 'Yellow Spirit', most: 30, fights: 6, calm: 12 },
  blue: { name: 'Blue Spirit', most: 120, fights: 4, calm: 20 },
};
/** What Shift does with each kind. lasts: how long it goes on, or waits for you. wait: until it can be done again. Milliseconds.
 * costs: what it takes at once. yellow: every swing that hits gives back so much, and the main hand is so much faster. blue: the next right click is so many times as strong, however long it waits. fires: 1 if Shift does that right click itself as soon as it can, 0 if people have to (client/ui/features/abilities.ts). */
export const RELEASES = {
  yellow: { name: 'Rush', lasts: 4000, wait: 12000, costs: 15, gives: 8, quicker: 0.5 },
  blue: { name: 'Surge', wait: 20_000, costs: 40, stronger: 1.6, fires: 1 },
};
/** What patches cost each time they do something by themselves: use a piece of gear, burst, repeat a hit or cast a spell. Those have to be connected to the pendant. Whatever only passes something on, or makes the next use of something better, is free. */
export const COSTS = { uses: 15, bursts: 10, echoes: 10, casts: 15 };
/** What a Queen Bee gives back when she points at a pendant. */
export const GIVES = { bee: 10 };
/** Milliseconds. fight: how long a fight goes on after the last hit, given or taken. */
export const FLOW = { fight: 4000 };
/** For the patches that change what energy does (features/energy.ts). least: no pendant holds less, so that Shift always fits in. plenty: a Full Moon works from this part of all it holds, 1 only while it is full, see isPlenty(). health: what a Blood Thistle takes for each energy that is missing, and spares: this part of all health it never touches.
 * rests: milliseconds between two drinks of a Swallow. longer: how much longer a Kettle Drum makes a Rush for each enemy that you knock out in it, and longest: how long one can get, in milliseconds. Keep that below the `wait` of a Rush, so that none goes on forever. ring: what it adds to a Surge, all around. */
export const ENERGY_PATCHES = { least: 25, plenty: 1, health: 1, spares: 0.25, rests: 1000, longer: 1500, longest: 8000, falls: 175, ring: { damage: 25, reach: 3, stagger: 300, push: 1.2 } };
/** Whether that is enough for a Full Moon. Half a point may be missing, so that a bar that looks full always counts: browser and server count what comes back each by themselves. */
export const isPlenty = (left: number, most: number): boolean => left >= most * ENERGY_PATCHES.plenty - 0.5;
/** How much a pendant holds, with what patches add to it (`holds`). */
export const holdsOf = (kind: Energy, more = 0): number => (more ? Math.max(ENERGY_PATCHES.least, Math.round(ENERGIES[kind].most * (1 + more))) : ENERGIES[kind].most);
