// A main hand whose element is only on its Finisher (level 1 of ELEMENTS in patchwork.ts): the blade catches fire once the blow before the last one has landed, and burns until the Finisher is over. So people see it coming, and it has the same flames as a blade that always burns.
// What the Finisher puts on enemies is in stacks.ts. This only says when the blade shows it.
import type { Adventure } from '../adventure';
import { isGloom } from '../element-tricks';
import type { Player } from '../world';
import { FOR_NOW } from './build';
import { SWUNG, WEAPONS, weaponOf } from './combat';
import { wornBy } from './gear';

/** In milliseconds: how long it waits for the Finisher, and how long it still burns once that has landed. */
const LIT = { waits: 1300, after: 450 };
const until = new WeakMap<Adventure, WeakMap<Player, number>>();
/** A blow of theirs lands, or the blast of a wand leaves, whose swings aren't in SWUNG. */
export function kindles(adventure: Adventure, player: Player, move: number) {
  const last = WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1;
  if (move !== last - 1 && move < last) return;
  const all = until.get(adventure) ?? until.set(adventure, new WeakMap()).get(adventure)!;
  all.set(player, adventure.now + (move < last ? LIT.waits : LIT.after));
}
SWUNG.push((adventure, { player, move }) => kindles(adventure, player, move));
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots;
  if (!weapon?.embers || !isGloom() && adventure.now >= (until.get(adventure)?.get(player) ?? 0)) return build;
  const elements = [...new Set([...weapon.elements, ...weapon.embers])];
  return { ...build, slots: { ...build.slots, weapon: { ...weapon, elements, element: elements[0]! } } };
});
