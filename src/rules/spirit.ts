// The newer kind of gear: a main hand, a pendant and boots, and no off-hands. The pendant holds spirit energy, and elements come from patches.
// It is on in every world with gear, in the browser (client/address.ts) and on the server (enter() in server/room.ts), except on a few pages for trying the older kind.
import type { Dashing } from './items';

export const SPIRIT = { on: false, /** Nothing costs any, and nobody sees it: on trial (tank-trial.ts). */ free: false };

export type Energy = 'yellow' | 'blue' | 'white';
/** most: how much of it a pendant holds. fights, calm: how much comes back each second in a fight, and out of one. One point does the same in all of them, so everything has only one cost.
 * To add a kind: a line here and in ENERGY_LOOKS (client/ui/features/spirit.ts), and a pendant with that `energy` in gear-items.ts. */
export const ENERGIES: Record<Energy, { name: string; most: number; fights: number; calm: number }> = {
  yellow: { name: 'Yellow Spirit', most: 30, fights: 6, calm: 12 },
  blue: { name: 'Blue Spirit', most: 120, fights: 4, calm: 20 },
  white: { name: 'White Spirit', most: 60, fights: 5, calm: 16 },
};
/** What Shift does with each kind. lasts: how long it goes on, or waits for you. wait: until it can be done again. Milliseconds.
 * costs: what it takes at once. yellow: every swing that hits gives back so much, once however many it hits and however often, and the main hand is so much faster. blue: the next strike is so many times as strong, a left click or a right click, whichever comes first. white: while it goes on, the boots hold so many more dashes and wait for each so much shorter, after everything else that shortens it (`flitting`). It hurts nobody by itself. wide: with an element from the board, how far beside the way of a dash it reaches, in tiles, up to the edge of an enemy.
 * stacks: for a pendant with an element from the board. So many more stacks for each level of it: in a Rush with every hit of the main hand, and with a Surge once on everyone whom that strike hits. The dashes of a Flit put on its level by themselves. */
export const RELEASES = {
  yellow: { name: 'Rush', lasts: 4000, wait: 20_000, costs: 15, gives: 4, quicker: 0.25, tops: 1.8, stacks: 1 },
  blue: { name: 'Surge', lasts: 10_000, wait: 20_000, costs: 40, stronger: 2, stacks: 2 },
  white: { name: 'Flit', lasts: 6000, wait: 20_000, costs: 30, dashes: 1, sooner: 0.6, wide: 0.55 },
};
/** What a Rush does with this much Efficacy on the yellow pendant: how much faster the main hand is, and what each swing that hits gives. `tops` is as far as Efficacy goes for it, so that no patchwork brings back the Rush from before, which was twice as strong. */
export function rushWith(efficacy = 1): { quicker: number; gives: number } {
  const { quicker, gives, tops } = RELEASES.yellow, much = Math.min(tops, efficacy);
  return { quicker: Math.round(quicker * much * 1000) / 1000, gives: Math.round(gives * much * 10) / 10 };
}
/** How many more dashes boots hold in a Flit, with so many Kettle Drums. */
export const dashesWith = (drums = 0): number => RELEASES.white.dashes + Math.round(ENERGY_PATCHES.dashes * drums);
/** What boots let someone do in a Flit. Browser and server both ask here. more: from dashesWith(). */
export const flitting = (dash: Dashing, more: number): Dashing => ({ ...dash, charges: dash.charges + more, recharge: Math.round(dash.recharge * (1 - RELEASES.white.sooner)) });
/** What patches cost each time they do something by themselves: use a piece of gear, burst, repeat a hit or cast a spell. Those have to be connected to the pendant. Whatever only passes something on, or makes the next use of something better, is free. */
export const COSTS = { uses: 15, bursts: 5, echoes: 5, casts: 10 };
/** What a Queen Bee gives back when she points at a pendant, every time. Less than half of the cheapest right click costs, also with much Efficacy, or that would pay for itself. */
export const GIVES = { bee: 4 };
/** For the patches that change what energy does (features/energy.ts). least: no pendant holds less, so that Shift always fits in. plenty: a Full Moon works from this part of all it holds, 1 only while it is full, see isPlenty(). health: what a Blood Thistle takes for each energy that is missing, and spares: this part of all health it never touches.
 * rests: milliseconds between two drinks of a Swallow. longer: how much longer a Kettle Drum makes a Rush for each enemy that you knock out in it, and longest: how long one can get, in milliseconds. Keep that below the `wait` of a Rush, so that none goes on forever. ring: what it adds to a Surge, all around. dashes: what it adds to a Flit. */
export const ENERGY_PATCHES = { least: 25, plenty: 1, health: 1, spares: 0.25, rests: 1000, longer: 1500, longest: 8000, falls: 175, dashes: 1, ring: { damage: 25, reach: 3, stagger: 300, push: 1.2 } };
/** Whether that is enough for a Full Moon. Half a point may be missing, so that a bar that looks full always counts: browser and server count what comes back each by themselves. */
export const isPlenty = (left: number, most: number): boolean => left >= most * ENERGY_PATCHES.plenty - 0.5;
/** How much a pendant holds, with what patches add to it (`holds`). */
export const holdsOf = (kind: Energy, more = 0): number => (more ? Math.max(ENERGY_PATCHES.least, Math.round(ENERGIES[kind].most * (1 + more))) : ENERGIES[kind].most);
