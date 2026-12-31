// A main hand whose element is only on its Finisher (level 1 of ELEMENTS in patchwork.ts): the blade catches fire once the blow before the last one has landed, and burns until the Finisher is over. So people see it coming, and it has the same flames as a blade that always burns.
// What the Finisher puts on enemies is in stacks.ts. This only says when the blade shows it.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { burnsNow, laysFor } from './blows';
import { FOR_NOW } from './build';
import { SWUNG, WEAPONS, weaponOf } from './combat';
import { wornBy } from './gear';

/** In milliseconds: how long it waits for the Finisher, and how long it still burns once that has landed. */
const LIT = { waits: 1300, after: 450 };
const until = new WeakMap<Adventure, WeakMap<Player, number>>();
SWUNG.push((adventure, { player, move }) => {
  const last = WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1;
  if (move !== last - 1 && move < last) return;
  const all = until.get(adventure) ?? until.set(adventure, new WeakMap()).get(adventure)!;
  all.set(player, adventure.now + (move < last ? LIT.waits : LIT.after));
});
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots, chain = laysFor(adventure, player);
  // A combo of one's own (blows.ts) says by itself which blows have the element.
  if (chain && weapon) {
    const all = [...new Set([...weapon.elements, ...weapon.embers ?? []])], on = all.length > 0 && burnsNow(adventure, player, chain);
    return all.length ? { ...build, slots: { ...build.slots, weapon: { ...weapon, embers: all, elements: on ? all : [], element: on ? all[0]! : null } } } : build;
  }
  if (!weapon?.embers || adventure.now >= (until.get(adventure)?.get(player) ?? 0)) return build;
  const elements = [...new Set([...weapon.elements, ...weapon.embers])];
  return { ...build, slots: { ...build.slots, weapon: { ...weapon, elements, element: elements[0]! } } };
});
