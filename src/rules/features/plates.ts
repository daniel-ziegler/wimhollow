// How the dishes in somebody's bag were cooked. A bag only counts them, so this is kept beside it, for each person: whoever gets one from somebody else has a plain one.
// It needs nothing of the fight, because combat.ts needs cooking.ts for the recipe pages that bosses bring.
import type { Adventure, Note } from '../adventure';
import { PLAIN_PLATE, worth, type Plate } from '../buffs';
import type { DishId } from '../dishes';
import type { Player } from '../world';

export type Plates = { [D in DishId]?: Plate[] };
const platesNote = (key: string) => `buffs:plates:${key}`;
export const platesOf = (adventure: Adventure, player: Player): Plates => (adventure.recall(platesNote(adventure.key(player))) ?? {}) as Plates;
export function writePlates(adventure: Adventure, player: Player, plates: Plates) {
  adventure.remember(platesNote(adventure.key(player)), plates as unknown as Note);
  adventure.news('buffs', { plates } as unknown as Note, player);
}
/** Somebody cooked this dish, so many times. */
export function addPlates(adventure: Adventure, player: Player, dish: DishId, plate: Plate, many: number) {
  const plates = platesOf(adventure, player), have = adventure.bag(player)[dish] ?? 0;
  // Those that were given away or put into a chest are forgotten.
  writePlates(adventure, player, { ...plates, [dish]: [...(plates[dish] ?? []), ...Array.from({ length: many }, () => plate)].sort((a, b) => worth(b) - worth(a)).slice(0, have) });
}
/** The one they would eat now: the best. */
export const plateNow = (adventure: Adventure, player: Player, dish: DishId): Plate => platesOf(adventure, player)[dish]?.[0] ?? PLAIN_PLATE();
