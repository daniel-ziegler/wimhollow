// The riddles of the old spirit on its stump (rules/riddles.ts), each person's own: which things they have traded for. It only tells them about areas that they have been to, by what is on their map.
import type { Adventure } from '../adventure';
import { isRiddleId, placesOf, RIDDLE_PRICE, riddlePlaceAt, type RiddleId, type RiddlePlace } from '../riddles';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { middleOfSquare, seenBy } from './map';
import { besideSpirit } from './stump-spirit-stage';
import { beenTo } from './weapon-maps';

/** To one person: the areas they have been to, and what they have traded for. */
export interface RiddleNews { been: RiddlePlace[]; own: RiddleId[] }

/** Whoever saw this many squares of an area has been to it. Standing at its edge shows fewer. */
const ENOUGH = 6;
/** Saved, so never rename it, nor what is in RIDDLES. */
const noteOf = (adventure: Adventure, player: Player) => `riddles:${adventure.key(player)}`;
const ownOf = (adventure: Adventure, player: Player): RiddleId[] => { const saved = adventure.recall(noteOf(adventure, player)); return Array.isArray(saved) ? saved.filter(isRiddleId) : []; };
function placesSeen(adventure: Adventure, player: Player): Set<RiddlePlace> {
  const many = new Map<RiddlePlace, number>();
  for (const square of seenBy(player)) { const { x, z } = middleOfSquare(square), place = riddlePlaceAt(adventure.land, x, z); many.set(place, (many.get(place) ?? 0) + 1); }
  return new Set([...[...beenTo(adventure, player)].filter(id => id !== 'westdoor' && id !== 'southdoor'), riddlePlaceAt(adventure.land, player.x, player.z), ...[...many].filter(([, n]) => n >= ENOUGH).map(([place]) => place)]);
}
const tell = (adventure: Adventure, player: Player) => adventure.news('riddles', { been: [...placesSeen(adventure, player)], own: ownOf(adventure, player) } satisfies RiddleNews, player);

export const riddles: Feature = {
  gear: true,
  /** { open }: they look at what it knows. { buy }: they trade for all it knows about one thing. */
  ask(adventure, player, { open, buy }) {
    if (!besideSpirit(adventure, player) || isDown(adventure, player)) return;
    if (isRiddleId(buy)) {
      const own = ownOf(adventure, player), been = placesSeen(adventure, player);
      // Nobody pays for nothing but question marks.
      if (own.includes(buy) || !placesOf(buy).some(place => been.has(place)) || !adventure.take(player, RIDDLE_PRICE)) return;
      adventure.remember(noteOf(adventure, player), [...own, buy]);
    } else if (open !== true) return;
    tell(adventure, player);
  },
};
