// What Ondalo asks people for, in worlds with gear: always one crop, one simple dish and one special dish. What it says about a dish hints at how that is made.
// A request waits for as long as it takes. What happens with it is in features/requests.ts.
import { DISHES, FINE_SALAD, inVersion, isDishId, shining, versionOf, type DishId, type Version } from './dishes';
import type { ItemId, Items } from './items';

/** One request of each of these at a time, in this order. */
export const PLACES_OF_WISHES = ['garden', 'simple', 'special'] as const;
export type WishPlace = (typeof PLACES_OF_WISHES)[number];
export const isWishPlace = (value: unknown): value is WishPlace => PLACES_OF_WISHES.includes(value as WishPlace);
export interface Wish { place: WishPlace; wants: ItemId; many: number; /** In Ondalo's words. For a dish they say enough to guess the mix. */ says: string; gives: Items }

const garden = (wants: ItemId, many: number, says: string, gives: Items): Wish => ({ place: 'garden', wants, many, says, gives });
const simple = (wants: DishId, says: string, gives: Items): Wish => ({ place: 'simple', wants, many: 1, says, gives });
const special = (wants: DishId, says: string, gives: Items): Wish => ({ place: 'special', wants, many: 1, says, gives });
/** Everyone hears those of each place in this order first, the easy ones at the beginning, and after that at random. Saved by id, so never rename one. A dish needs a line here before Ondalo asks for it. */
export const WISHES = {
  carrots: garden('unicorn_carrot', 5, 'Four hands, and not one of them is any good at digging up carrots.', { heartbeet_seed: 1, amber: 2 }),
  gourds: garden('glowcap', 5, 'The road gets dark. A few of those mushrooms that glow would light my way.', { bilberry_seed: 2, amber: 2 }),
  dewberries: garden('dewberry', 6, 'All this salt in the air makes me thirsty. Something juicy would be lovely.', { cloudberry_seed: 2, beeswax: 1 }),
  squashes: garden('acorn_squash', 4, 'A thick shell, and it keeps for weeks. That’s what I call good luggage.', { heartbeet_seed: 2, reed_cloth: 1 }),
  heartbeets: garden('heartbeet', 4, 'My robe has faded. Nothing makes a better red than heartbeets.', { bilberry_seed: 1, reed_cloth: 2 }),
  buttons: garden('bilberry', 4, 'They look just like buttons. My rucksack is missing four.', { golden_acorn: 1, reed_cloth: 1 }),

  bowl: simple('dewberry_compote', 'The nights by the water are cold. I’d love a warm bowl of dewberries, and nothing else in it.', { glowcap_seed: 2, beeswax: 2 }),
  salad: simple('star_salad', 'No cooking, please, only something fresh. Star berries, cut up small, and plenty of them.', { bilberry_seed: 2, beeswax: 2 }),
  beetsoup: simple('heartbeet_soup', 'I have to carry all this up a hill tomorrow. Heartbeets, a whole pot of them, and I’ll run!', { acorn_squash_seed: 2, amber: 2 }),
  bilberries: simple('bilberry_bowl', 'My head is empty after so much counting. A bowl of bilberries clears it, just bilberries.', { cloudberry_seed: 2, amber: 2 }),
  lantern: simple('lantern_soup', 'A soup so bright that you can read a map by it! Mostly glowcaps, and one bellsquash to make it thick.', { bellsquash_seed: 2, amber: 2 }),
  glaze: simple('glazed_carrots', 'Unicorn carrots, hot and shiny from the pan. Maybe then I’ll find what I lost.', { cloudberry_seed: 2, amber: 3 }),
  roast: simple('squash_roast', 'I can’t stop thinking about squash with a brown crust. Two acorn squashes and a bellsquash, in a hot pan.', { golden_acorn: 1, amber: 3 }),
  crumble: simple('cloudberry_crumble', 'Warm cloudberries, baked until the top cracks. I’d carry your bags for that.', { edelweiss_seed: 2, amber: 3 }),
  syrup: simple('elderberry_syrup', 'Pick elderberries, and then more elderberries, and let them simmer until they stick to the spoon.', { bilberry_seed: 2, amber: 3 }),
  tea: simple('edelweiss_tea', 'High up, they make tea from a white flower. Only the flower and hot water. I never got that far.', { golden_acorn: 1, amber: 3 }),

  skillet: special('picnic_skillet', 'My picnic basket was robbed on the road. If you catch the thief, fry the sausage with two dewberries.', { golden_acorn: 1, amber: 2 }),
  omelet: special('whirly_omelet', 'The imps have stolen sausages again! Whirl one around in a hot pan with two heartbeets, please.', { edelweiss_seed: 1, amber: 2 }),
  wayfinder: special('wayfinder_soup', 'I have walked in circles since Tuesday. There’s a soup for that: two glowcaps, and a bilberry to point the way.', { starlit_fruit: 1, golden_acorn: 1 }),
  pudding: special('cloud_pudding', 'A pudding as light as the sky up there. Cloudberries, twice, and a star berry on top.', { starlit_fruit: 1, edelweiss_seed: 1 }),
  shooting: special('shooting_star_pie', 'I saw a star fall, and now I’m hungry. Two bilberries as dark as the night, a cloudberry, and a hot oven.', { starlit_fruit: 1, edelweiss_seed: 1 }),
  nutshell: special('nutshell_pie', 'I’d like a pie as tough as a nut! Bake a Two-Squash Roast with a heartbeet, and a cloudberry from the Mountain on top.', { starlit_fruit: 1, heartbeet_seed: 2 }),
  magpie: special('magpie_pie', 'A magpie stole my spoon, and I want to win it back. It loves glazed carrots in a pie, with an acorn squash and a berry that shines like a star.', { starlit_fruit: 1, acorn_squash_seed: 2 }),
  // The last, because it takes a rare fruit. What it gives back pays for the next one.
  stubborn: special('stubborn_stew', 'I’m too stubborn to fall asleep on the road, and I want a stew that’s just as bad. One sausage, one star berry, and a fruit with starlight in it.', { starlit_fruit: 1, heartbeet_seed: 2 }),
} as const satisfies Record<string, Wish>;
export type WishId = keyof typeof WISHES;
export const WISH_IDS = Object.keys(WISHES) as WishId[];
export const isWishId = (value: unknown): value is WishId => typeof value === 'string' && Object.hasOwn(WISHES, value);
export const wishInfo = (id: WishId): Wish => WISHES[id];

/** After so many requests there is a gift on top: the page of a recipe, or an heirloom seed once Ondalo has no page left. */
export const GIFT_EVERY = 3;
/** So many times as much comes back for a better version of a dish. */
export const TIMES_FOR: Readonly<Record<Version, number>> = { plain: 1, tasty: 2, delicious: 4, exquisite: 5 };

/** What someone would hand over for this, or null while they don't have it. Plain dishes go first, and the best ones last. */
export function handsOver(bag: Readonly<Items>, { wants, many }: Wish): { item: ItemId; version: Version } | null {
  const all: ItemId[] = !isDishId(wants) ? [wants] : [wants, ...(wants === 'star_salad' ? [FINE_SALAD] as const : []), inVersion(wants, 'tasty'), ...(wants === 'star_salad' ? [shining(FINE_SALAD)] : []), inVersion(wants, 'delicious'), inVersion(wants, 'exquisite')];
  const item = all.find(one => (bag[one] ?? 0) >= many);
  return item ? { item, version: versionOf(item) } : null;
}
export const paidFor = ({ gives }: Wish, version: Version): Items => Object.fromEntries(Object.entries(gives).map(([item, many]) => [item, many * TIMES_FOR[version]]));
/** What goes into a dish that is asked for: all of it for whoever knows the recipe, and else only the first part, with null for the rest. */
export function clueOf(wants: ItemId, knows: boolean): (ItemId | null)[] {
  if (!isDishId(wants)) return [];
  return DISHES[wants].mix.map((part, i) => (knows || i === 0 ? part : null));
}
