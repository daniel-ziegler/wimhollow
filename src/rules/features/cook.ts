// The mushroom that cooks in the Mushroom Hollow. Once someone is ready for the Wartlock, Wim smells its soup. It asks each of them a riddle: which four things go into the pot, and in which order?
// Whoever finds out gets the Cooking Book, a cooking fire and its recipe, and only then do the goals about farming and cooking begin. Becca asked for that, because all of it came at once after the Seamantis.
import type { Adventure } from '../adventure';
import { CROPS } from '../crops';
import { FARM_ONLY, hasPlenty } from '../plenty';
import { breaks, COOK_AT, hasCook, isMix, POT_AT } from '../cook';
import { far } from '../numbers';
import type { ThingKind } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { cookStage, lookBack, setCookStage, type CookStage } from './cook-stage';
import { bookOf, findKeptPages, giveBook, hasBook } from './cooking';
import type { Feature } from './feature';
import { giveSoup } from './stump-spirit-stage';
import { plantNear } from './wild-crops';

/** now: it has just come to that. wrong: what they put in wasn't it. */
export type CookNews = { stage: CookStage | null; now?: true } | { wrong: true };

/** From how far away people can talk to it, in tiles, with some room for a message that comes late. */
const NEAR = 7;
/** Keeps one of a kind at its place, or none. */
export function stand(adventure: Adventure, kind: ThingKind, at: { x: number; z: number } | null) {
  const there = adventure.thingsOf(kind);
  if (at && there.length === 1 && far(there[0]!, at) < 0.1) return;
  for (const old of there) adventure.remove(old);
  if (!at) return;
  adventure.clearGround(at.x, at.z);
  adventure.add(kind, at.x, at.z);
}
/** Its thanks. Also for a stage that begins after it. */
export function thank(adventure: Adventure, player: Player) {
  if (cookStage(adventure, player) === 'done') return;
  setCookStage(adventure, player, 'done');
  if (giveBook(adventure, player)) adventure.news('cooking', { has: true }, player);
  adventure.learnFor(player, 'cooking_fire');
  if (!adventure.bag(player).cooking_fire) adventure.give(player, { cooking_fire: 1 });
  findKeptPages(adventure, player);
  giveSeeds(adventure, player);
  // Enough for a first dish, a few steps from the pot. Becca wants that one to be possible right after the riddle.
  if (adventure.thingsOf('mushroom_cook').length) plantNear(adventure, 'wild_dewberry', [POT_AT.x, POT_AT.z], 3);
}
/** One seed each of what gives no fruit in the wild, once for everyone, also for those who found out its riddle before it had any. */
function giveSeeds(adventure: Adventure, player: Player) {
  const note = `cook:seeds:${adventure.key(player)}`;
  if (!hasPlenty(adventure.land.map) || adventure.recall(note)) return;
  adventure.remember(note, true);
  adventure.give(player, Object.fromEntries(FARM_ONLY.map(crop => [CROPS[crop].seed, 1])));
}

export const cook: Feature = {
  gear: true,
  open(adventure) {
    const is = hasCook(adventure.land.map), { made, pages } = bookOf(adventure);
    if (is) lookBack(adventure, made.length + pages.length > 0);
    stand(adventure, 'mushroom_cook', is ? COOK_AT : null);
    stand(adventure, 'cook_pot', is ? POT_AT : null);
  },
  joined(adventure, player) {
    if (!hasCook(adventure.land.map)) return;
    // They could cook before there was a cook.
    if (hasBook(adventure, player) && adventure.hasLearned(player, 'cooking_fire') && cookStage(adventure, player) !== 'done') setCookStage(adventure, player, 'done');
    // Also the soup, for whoever solved the riddle while the cook still gave it only to those who heard him out.
    if (cookStage(adventure, player) === 'done') { giveSeeds(adventure, player); giveSoup(adventure, player); }
    adventure.news('cook', { stage: cookStage(adventure, player) } satisfies CookNews, player);
  },
  /** { hear: true }: its riddle. { mix }: four things out of its larder, in order. */
  ask(adventure, player, { hear, mix }) {
    const [stands] = adventure.thingsOf('mushroom_cook'), stage = cookStage(adventure, player);
    if (!stands || far(stands, player) > NEAR || isDown(adventure, player)) return;
    if (hear === true && stage === null) {
      setCookStage(adventure, player, 'met');
      adventure.news('cook', { stage: 'met', now: true } satisfies CookNews, player);
    } else if (stage === 'met' && isMix(mix)) {
      if (breaks(mix) >= 0) { adventure.news('cook', { wrong: true } satisfies CookNews, player); return; }
      adventure.news('cook', { stage: 'done', now: true } satisfies CookNews, player);
      thank(adventure, player);
      giveSoup(adventure, player);
    }
  },
};
