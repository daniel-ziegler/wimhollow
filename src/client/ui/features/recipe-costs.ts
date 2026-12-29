// The recipes of /?test=craft with their costs from before and at any price, to compare them. Only that page asks for it: it runs the rules itself, so the workbench, the bag and the craft all go along.
import { rarePart, useRarer } from '../../../rules/features/rarer';
import { isRecipeId, listItems, RECIPES, type Items, type RecipeId } from '../../../rules/items';

/** What these cost until 28 December 2026. Take the list out once the new costs are decided. */
export const BEFORE: { readonly [R in RecipeId]?: Items } = {
  friendship_braid: { reed: 4, soft_fur: 2, amber: 2, blue_amber: 1 },
  cuckoo_clock: { birch_wood: 3, whirl_feather: 2, amber: 1 },
  gem_heart: { quilted_heart: 1, glow_gem: 25, cloudberry: 6, cloud_wool: 4, rose_truffle: 1, moonstone: 1, red_cone: 3 },
  hourglass: { amber: 2, wobble_stone: 1 },
  pick_silver: { pick_amber: 1, oak_wood: 2, dawnsilver: 6, star_iron: 1 },
  axe_silver: { axe_amber: 1, oak_wood: 6, dawnsilver: 6, curly_wood: 1 },
  acorn_maul: { thistle_tuft: 5, birch_wood: 3, stone: 4, bark_curl: 1 },
  greatsword: { birch_wood: 8, reed: 3, glow_gem: 3, bark_curl: 2 },
  willow_bow: { birch_wood: 6, reed: 5, bark_curl: 1 },
  moonsliver: { thorn_sword: 1, dawnsilver: 6, moonstone: 1 },
  frostfang: { greatsword: 1, dawnsilver: 10, moonstone: 1, star_iron: 2, curly_wood: 1 },
  bellringer: { acorn_maul: 1, oak_wood: 3, dawnsilver: 8, star_iron: 2, big_acorn: 2 },
  ramhorn_bow: { willow_bow: 1, redwood: 6, red_resin: 2, owl_feather: 2 },
  cloud_staff: { bloom_staff: 1, birch_wood: 4, dawnsilver: 6, blue_amber: 1 },
  edelweiss_spear: { redwood: 3, dawnsilver: 8, moonstone: 1, red_resin: 2 },
  storm_staff: { bloom_staff: 1, redwood: 3, dawnsilver: 8, moonstone: 2, red_resin: 1 },
  silver_shield: { acorn_shield: 1, oak_wood: 2, dawnsilver: 8, star_iron: 1 },
  leather_boots: { thistle_tuft: 2, reed: 2 },
  lantern: { branch: 3, stone: 2 },
  clover_boots: { leather_boots: 1, soft_fur: 3, moon_moss: 2, reed: 3, owl_feather: 1, clover: 1 },
  yellow_pendant: { glow_gem: 2, reed: 2, stone: 2 },
  blue_pendant: { glow_gem: 2, reed: 2, amber: 2 },
  raindrop: { glow_gem: 3, moonmorel: 2 },
  quick_feather: { whirl_feather: 2, reed: 1 },
  puffcap: { glowcap: 4, moon_moss: 1 },
  twin_cherry: { dewberry: 6, amber: 2, bell_petal: 1 },
  grumpy_stone: { stone: 5, wobble_stone: 3 },
  magpie_nest: { branch: 10, whirl_feather: 3, iron_nugget: 1, owl_feather: 1 },
  shy_snail: { moon_moss: 2, wobble_stone: 1 },
  queen_bee: { beeswax: 4, edelweiss: 2, cloudberry: 2, blue_amber: 1 },
  firefly: { glowcap: 3, beeswax: 1, amber: 1 },
  balm_leaf: { dewberry: 4, reed: 1 },
  beehive: { beeswax: 5, birch_wood: 3, amber: 1, bark_curl: 2 },
  hot_coal: { stone: 6, glowcap: 4, amber: 2, star_iron: 1 },
  shadow_patch: { moon_moss: 2, glowcap: 3 },
  bolt_patch: { storm_pearl: 1, amber: 2, whirl_feather: 2 },
  knife_patch: { dawnsilver: 4, soft_fur: 1 },
  acorn_cup: { birch_wood: 2, bark_curl: 1, reed: 1 },
  honey_drop: { beeswax: 3, glow_gem: 1 },
  tinderbox: { birch_wood: 2, stone: 4, amber: 1 },
  night_owl: { whirl_feather: 2, moon_moss: 2 },
  quilted_heart: { cloth_heart: 1, glow_gem: 5, bellsquash: 6, soft_fur: 3, golden_acorn: 1 },
  crow_feather: { whirl_feather: 2, branch: 1 },
  hedgehog: { thistle_tuft: 4, stone: 1 },
  slingshot: { branch: 2, reed: 1, soft_fur: 1 },
  snowball: { soft_fur: 2, moon_moss: 1 },
  jam_jar: { dewberry: 5, beeswax: 1 },
  echo_shell: { wobble_stone: 2, reed: 2 },
  domino: { birch_wood: 2, stone: 2 },
  mosquito: { dewberry: 3, reed: 2 },
  stag_beetle: { birch_wood: 2, amber: 1, bark_curl: 1 },
  lucky_penny: { amber: 3, stone: 2 },
  dragonfly: { reed: 4, whirl_feather: 1, amber: 1 },
  pocket_watch: { amber: 4, wobble_stone: 2, star_iron: 1 },
  spinning_top: { birch_wood: 4, whirl_feather: 2, bark_curl: 2 },
  grasshopper: { reed: 3, thistle_tuft: 2 },
  hand_mirror: { birch_wood: 2, amber: 3, star_iron: 1 },
  prize_pumpkin: { bellsquash: 8, amber: 2, golden_acorn: 1 },
  sun_button: { amber: 2, thistle_tuft: 1 },
  sunflower: { dewberry: 2, amber: 1, beeswax: 1 },
  frog: { reed: 3, moon_moss: 2 },
  pinwheel: { whirl_feather: 2, branch: 2 },
  fairy_ring: { glowcap: 4, moon_moss: 1 },
  garden_gnome: { stone: 4, bellsquash: 2 },
  bird_bath: { stone: 5, whirl_feather: 1 },
  candle: { beeswax: 3, glowcap: 1 },
  rain_barrel: { birch_wood: 4, stone: 2, reed: 1 },
  swallow: { whirl_feather: 2, reed: 2 },
  full_moon: { moon_moss: 3, amber: 2 },
  blood_thistle: { thistle_tuft: 4, dewberry: 3 },
  kettle_drum: { birch_wood: 3, amber: 2, reed: 2 },
  storm_kite: { whirl_feather: 2, reed: 2, amber: 1 },
  seedling: { glow_gem: 1, dewberry: 3 },
  rainbow_ribbon: { reed: 4, glow_gem: 2, amber: 2, glowcap: 2 },
};
// Without the rarer drops, which costOf adds while they are on.
useRarer(false);
const NOW = Object.fromEntries(Object.entries(RECIPES).map(([id, { needs }]) => [id, { ...needs }])) as Record<RecipeId, Items>;

export const PRICE = { least: 0.5, most: 3, step: 0.25 } as const;
/** The cost of a recipe in the game itself, or before. */
export const costOf = (id: RecipeId, before = false): Items => before ? BEFORE[id] ?? NOW[id] : { ...NOW[id], ...rarePart(id) };
export const isChanged = (id: RecipeId) => !!BEFORE[id] || listItems(rarePart(id)).length > 0;

/** Changes what every recipe takes on this page. rarer: whether Elites, Champions and beaten bosses drop their rarer things and the strongest recipes take them. price: 1 is as in the game. What is crafted itself, such as the sword in a better sword, stays one. */
export function setCosts(price: number, before: boolean, rarer: boolean) {
  useRarer(rarer && !before);
  for (const id of Object.keys(NOW) as RecipeId[]) {
    const needs = Object.fromEntries(listItems(costOf(id, before)).map(([item, n]) => [item, isRecipeId(item) ? n : Math.max(1, Math.round(n * price))]));
    (RECIPES[id] as { needs: Items }).needs = needs;
  }
}
