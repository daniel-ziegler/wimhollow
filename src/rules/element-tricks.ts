// On trial in the lab (/?test=rest&item=shadow-burst): another simple base for an element, to swap in and out with a tap. Shadow so far.
// Every hit with Shadow puts one stack on your target alone. There is no maximum, and a fifth of them fades each second. Your shadow stands there and copies your hits on that enemy, harder with each stack. So whoever stacks fast and then hits hard gets the most.
// What it does is in features/tricks.ts. `isGloom` says whether it is on.
import type { ItemId } from './items';

/** on: only on that page. gloom: the new base, or how the game has it. */
export const TRICKS = { on: false, gloom: true };
export const isGloom = () => TRICKS.on && TRICKS.gloom;

/** copies: how much of each of your hits your shadow does without any stacks, and grows: how much harder it hits for each. fades: the part of them that goes each second, and ends: so many more a second, so that the last ones end too. late: it strikes so long after you, in milliseconds. turns: a target that you still hit, but clearly point away from for so long, is let go. clear: what clearly is, as an angle. near, aside: as long as it stands so close behind whoever you hit, and so little to the side, a swing may still come to it. shows: how many fill the symbol over its head. */
export const GLOOM = { copies: 0.2, grows: 0.1, fades: 0.2, ends: 0.3, late: 90, turns: 500, clear: 0.3, near: 1.5, aside: 0.95, shows: 20 };
export const harder = (many: number) => 1 + GLOOM.grows * many;

type Rows = readonly (readonly [ItemId, number, number, number])[];
export type Arm = 'moonsliver' | 'harvest_sickle' | 'bellringer';
const sword = (weapon: ItemId): Rows => [[weapon, 2, 3, 3], ['blue_pendant', 3, 2, 3], ['leather_boots', 2, 4, 1], ['shadow_patch', 1, 3, 0]];
const swordChain = (weapon: ItemId): Rows => [...sword(weapon), ['echo_shell', 2, 2, 0], ['firecracker', 3, 4, 0], ['shadow_patch', 3, 5, 0], ['shadow_patch', 1, 2, 0]];
const hammer: Rows = [['bellringer', 2, 2, 3], ['leather_boots', 1, 3, 3], ['blue_pendant', 4, 3, 2], ['shadow_patch', 1, 2, 0]];
/** Only Shadow on the weapon, or also a Seed Pod and an Echo Shell with Shadow. */
export const TRICK_BOARDS: { readonly [A in Arm]: { readonly plain: Rows; readonly chain: Rows } } = {
  moonsliver: { plain: sword('moonsliver'), chain: swordChain('moonsliver') },
  harvest_sickle: { plain: sword('harvest_sickle'), chain: swordChain('harvest_sickle') },
  bellringer: { plain: hammer, chain: [...hammer, ['echo_shell', 2, 4, 0], ['firecracker', 4, 2, 0], ['shadow_patch', 5, 2, 0], ['shadow_patch', 2, 5, 0]] },
};
/** Call it once, before the world starts, after useTank. */
export function useTricks() { TRICKS.on = true; }
