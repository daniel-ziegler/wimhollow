// What Ondalo asks people for, in worlds with gear: always one crop, one simple dish and one special dish. What it says about a dish hints at how that is made.
// A request waits for as long as it takes. What happens with it is in features/requests.ts.
import { DISHES, FINE_SALAD, isDishId, shining, type DishId } from './dishes';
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
  carrots: garden('unicorn_carrot', 5, 'Four hands, and not one of them is any good at digging up carrots.', { elderberry_seed: 1, amber: 2 }),
  gourds: garden('lantern_gourd', 4, 'The road gets dark. A few of those gourds that glow would light my way.', { bilberry_seed: 2, amber: 2 }),
  dewberries: garden('dewberry', 6, 'All this salt in the air makes me thirsty. Something juicy would be lovely.', { cloudberry_seed: 2, beeswax: 1 }),
  buckwheat: garden('buckwheat', 6, 'I’d like to bake flatbread on a hot stone. All I’m missing is the golden grain.', { moon_truffle_seed: 1, amber: 2 }),
  squashes: garden('acorn_squash', 4, 'A thick shell, and it keeps for weeks. That’s what I call good luggage.', { heartbeet_seed: 2, reed_cloth: 1 }),
  heartbeets: garden('heartbeet', 4, 'My robe has faded. Nothing makes a better red than heartbeets.', { elderberry_seed: 2, reed_cloth: 2 }),
  elderberries: garden('elderberry', 4, 'Berries that glow at night! I want to see that from under my own blanket.', { edelweiss_seed: 1, amber: 2 }),
  buttons: garden('button_squash', 4, 'They look just like buttons. My rucksack is missing four.', { rose_truffle_seed: 1, reed_cloth: 1 }),
  truffles: garden('moon_truffle', 2, 'I can smell a moon truffle from here. I just never find one.', { edelweiss_seed: 2, reed_cloth: 1 }),

  bowl: simple('dewberry_compote', 'The nights by the water are cold. I’d love a warm bowl of dewberries, and nothing else in it.', { moonmorel_seed: 2, beeswax: 2 }),
  salad: simple('star_salad', 'No cooking, please, only something fresh. Star berries, cut up small, and plenty of them.', { bilberry_seed: 2, beeswax: 2 }),
  carrots_fried: simple('glazed_carrots', 'Carrots out of a hot pan, three at a time. Only carrots, please. I’ve had enough soup on boats.', { bilberry_seed: 1, amber: 2 }),
  porridge: simple('gilded_porridge', 'A long road begins with porridge. The golden kind, and the pot full of nothing but grain.', { unicorn_carrot_seed: 2, beeswax: 2 }),
  broth: simple('glowcap_broth', 'I’ve heard of a broth that shines in the bowl. They say it’s glowcaps all the way through.', { moon_truffle_seed: 1, amber: 2 }),
  roast: simple('roasted_squash', 'I can’t stop thinking about bellsquash with a brown crust. It takes a hot pan and a full one.', { cloudberry_seed: 2, amber: 3 }),
  acorns: simple('baked_acorn_squash', 'Three acorn squashes, one hot oven, and some patience. I can bring the patience.', { button_squash_seed: 2, amber: 2 }),
  beets: simple('heartbeet_soup', 'Somebody told me about a soup as red as my robe used to be. It’s heartbeets, from the first spoon to the last.', { lantern_gourd_seed: 2, reed_cloth: 1 }),
  buttons_fried: simple('buttered_squash', 'I found my buttons again. Now I’d like some in a pan, golden on both sides, and no other vegetable near them.', { acorn_squash_seed: 2, reed_cloth: 1 }),
  skewers: simple('morel_skewers', 'Moonmorels on a stick, right out of the pan. I have a free hand for each.', { rose_truffle_seed: 1, amber: 3 }),
  puree: simple('gourd_puree', 'Lantern gourds, cooked so soft that you don’t need teeth. Nothing else, or it stops glowing.', { elderberry_seed: 1, amber: 3 }),
  bilberries: simple('bilberry_bowl', 'A bowl of the night sky, please. If you can’t reach that, bilberries will do, warm and by themselves.', { heartbeet_seed: 2, beeswax: 3 }),
  crumble: simple('cloudberry_crumble', 'Warm cloudberries, baked until the top cracks. I’d carry your bags for that.', { edelweiss_seed: 2, amber: 3 }),
  syrup: simple('elderberry_syrup', 'Pick elderberries, and then more elderberries, and let them simmer until they stick to the spoon.', { bilberry_seed: 2, amber: 3 }),
  rounds: simple('truffle_rounds', 'Moon truffles in slices, straight into the pan. A whole panful! I only want to be rich once.', { edelweiss_seed: 2, reed_cloth: 2 }),
  tea: simple('edelweiss_tea', 'High up, they make tea from a white flower. Only the flower and hot water. I never got that far.', { rose_truffle_seed: 2, amber: 3 }),

  lantern: special('lantern_soup', 'A soup so bright that you can read a map by it! Mostly glowcaps, and one bellsquash to make it thick.', { starlit_fruit: 1, elderberry_seed: 1 }),
  starstew: special('star_stew', 'A stew that is sweet first and crunchy after. Star berries twice, and one carrot from your own garden.', { starlit_fruit: 1, bilberry_seed: 1 }),
  hash: special('foragers_hash', 'What do people eat who live off the forest floor? Two carrots and a moonmorel, I’ve heard, all in one pan.', { starlit_fruit: 1, heartbeet_seed: 1 }),
  jam: special('berry_jam', 'Jam for the early morning! Mostly dewberries, and a single star berry, for the light.', { starlit_fruit: 1, cloudberry_seed: 1 }),
  stew: special('wartlock_stew', 'There’s a stew named after the Wartlock. Two moonmorels for every glowcap, I was told.', { starlit_fruit: 1, rose_truffle_seed: 1 }),
  fritters: special('tiptoe_fritters', 'Fritters so light that nobody hears you coming. Button squash twice, a cloudberry once, and a hot pan.', { starlit_fruit: 1, lantern_gourd_seed: 1 }),
  carrotsoup: special('carrot_soup', 'Carrots make a fine soup, but it needs something juicy. Not much: two carrots to one berry full of dew.', { starlit_fruit: 1, buckwheat_seed: 2 }),
  silk: special('silk_soup', 'It runs off the spoon like silk. Bellsquash twice, and then one berry that shines like a star.', { starlit_fruit: 1, moon_truffle_seed: 1 }),
  twosquash: special('squash_roast', 'Two kinds of squash in one pan. More of the one with the thick shell, and one shaped like a bell.', { starlit_fruit: 1, moonmorel_seed: 2 }),
  wayfinder: special('wayfinder_soup', 'I get lost a lot. There’s a soup against that: two gourds that glow, and a carrot that points the way.', { starlit_fruit: 1, elderberry_seed: 1 }),
  pudding: special('cloud_pudding', 'A pudding as light as the sky up there. Cloudberries, twice, and a star berry on top.', { starlit_fruit: 1, edelweiss_seed: 1 }),
  cloudjam: special('cloud_jam', 'Jam again, but a softer one. Dewberries, twice, and then one berry that tastes like the mountains.', { starlit_fruit: 1, acorn_squash_seed: 2 }),
  midnight: special('midnight_jam', 'A jam as dark as midnight. Two elderberries for the moon, and one bilberry for the stars.', { starlit_fruit: 1, moon_truffle_seed: 1 }),
  stubborn: special('stubborn_stew', 'This stew won’t let you give up. Heartbeets, twice over, and one truffle that the moon has shone on.', { starlit_fruit: 1, edelweiss_seed: 1 }),
  tart: special('meadow_tart', 'Something baked that tastes like a meadow. Star berries, and a single dewberry so that it isn’t dry.', { starlit_fruit: 1, cloudberry_seed: 2 }),
  pie: special('three_berry_pie', 'One pie, three berries, and no two of them alike.', { starlit_fruit: 1, edelweiss_seed: 1 }),
  nutshell: special('nutshell_pie', 'I’d like a pie as tough as a nut! Bake a Two-Squash Roast in golden grain, with a white flower from the Mountain on top.', { starlit_fruit: 1, heartbeet_seed: 2 }),
  magpie: special('magpie_pie', 'A magpie stole my spoon, and I want to win it back. It loves Forager’s Hash in a golden crust, and anything that shines like a lantern.', { starlit_fruit: 1, elderberry_seed: 2 }),
  stuffed: special('stuffed_squash', 'Hollow out a bellsquash. A mushroom goes in, something juicy goes in, and then all of it goes in the oven.', { starlit_fruit: 1, rose_truffle_seed: 1 }),
  glazed: special('honey_carrots', 'Carrots that shine with honey, two for every spoonful, hot from the pan! The honey is the hard part, because the Grumblehive guards it.', { edelweiss_seed: 1, amber: 2 }),
  skillet: special('picnic_skillet', 'My picnic basket was robbed on the road. If you catch the thief, fry the sausage with two acorn squashes.', { rose_truffle_seed: 1, amber: 2 }),
  omelet: special('whirly_omelet', 'Have you seen the Whirligills in the Hollow? Their eggs come scrambled! Two button squashes with that, please.', { edelweiss_seed: 1, amber: 2 }),
  fondue: special('cloud_fondue', 'Up on the mountain there’s a cheese as soft as wool. Melted in a pot, with two heartbeets to dip.', { rose_truffle_seed: 1, amber: 3 }),
} as const satisfies Record<string, Wish>;
export type WishId = keyof typeof WISHES;
export const WISH_IDS = Object.keys(WISHES) as WishId[];
export const isWishId = (value: unknown): value is WishId => typeof value === 'string' && Object.hasOwn(WISHES, value);
export const wishInfo = (id: WishId): Wish => WISHES[id];

/** After so many requests there is a gift on top: the page of a recipe, or an heirloom seed once Ondalo has no page left. */
export const GIFT_EVERY = 3;
/** So many times as much comes back for a boosted dish. */
export const FOR_BOOSTED = 2;

/** What someone would hand over for this, and whether it is boosted, or null while they don't have it. Plain dishes go first. */
export function handsOver(bag: Readonly<Items>, { wants, many }: Wish): { item: ItemId; boosted: boolean } | null {
  const plain: ItemId[] = [wants], boosted: ItemId[] = [];
  if (isDishId(wants)) boosted.push(shining(wants));
  if (wants === 'star_salad') { plain.push(FINE_SALAD); boosted.push(shining(FINE_SALAD)); }
  const has = (item: ItemId) => (bag[item] ?? 0) >= many, item = plain.find(has), better = boosted.find(has);
  return item ? { item, boosted: false } : better ? { item: better, boosted: true } : null;
}
export const paidFor = ({ gives }: Wish, boosted: boolean): Items => Object.fromEntries(Object.entries(gives).map(([item, many]) => [item, many * (boosted ? FOR_BOOSTED : 1)]));
/** What goes into a dish that is asked for: all of it for whoever knows the recipe, and else only the first part, with null for the rest. */
export function clueOf(wants: ItemId, knows: boolean): (ItemId | null)[] {
  if (!isDishId(wants)) return [];
  return DISHES[wants].mix.map((part, i) => (knows || i === 0 ? part : null));
}
