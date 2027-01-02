// How each item is turned for its picture. turn: around x, y and z. from: how far from above it is seen, in radians.
import type { ItemId } from '../../src/rules/items';

export const POSES: { readonly [I in ItemId]?: { turn?: readonly [number, number, number]; from?: number } } = {
  bloom_staff: { turn: [0.25, 0.2, -0.72], from: 0.15 }, nightglass_halberd: { turn: [0, 0.2, -0.75], from: 0.05 }, nightglass_daggers: { turn: [0, 0.15, 0], from: 0.05 }, harvest_sickle: { turn: [0, 0.25, -0.5], from: 0.1 }, acorn_maul: { turn: [0, -0.2, -0.5], from: 0.1 },
  acorn_shield: { turn: [0, -0.42, 0.08], from: 0.12 }, nightglass_shield: { turn: [0, -0.42, 0.08], from: 0.12 },
  wooden_quiver: { turn: [0, 0.3, -0.42], from: 0.12 },
  silver_knives: { turn: [0, 0.15, -0.35], from: 0.05 },
  thorn_sword: { turn: [0, 0.2, -0.75], from: 0.05 }, greatsword: { turn: [0, 0.2, -0.75], from: 0.05 }, moonsliver: { turn: [0, 0.2, -0.75], from: 0.05 }, frostfang: { turn: [0, 0.2, -0.75], from: 0.05 }, bellringer: { turn: [0, -0.3, -0.5], from: 0.1 }, ramhorn_bow: { turn: [0, 0.2, -0.6], from: 0.05 }, emberwood_greatbow: { turn: [0, 0.2, -0.6], from: 0.05 }, emberwood_crossbow: { turn: [0.1, 0.25, -0.65], from: 0.1 }, moonwood_lantern: { turn: [0, 0.2, -0.5], from: 0.05 }, cloud_staff: { turn: [0, 0.2, -0.6], from: 0.12 }, storm_staff: { turn: [0, 0.2, -0.6], from: 0.12 }, edelweiss_spear: { turn: [0, 0.3, -0.78], from: 0.05 }, willow_bow: { turn: [0, 0.2, -0.6], from: 0.05 },
  clover_boots: { turn: [0, 0.85, 0], from: 0.32 }, ember_clogs: { turn: [0, 0.85, 0], from: 0.32 }, lightning_pendant: { turn: [0, -0.2, 0], from: 0.05 }, life_pendant: { turn: [0, -0.2, 0], from: 0.05 },
  needle: { turn: [0, 0, -0.6], from: 0.05 },
  whet_amber: { turn: [0, 0.35, -0.55], from: 0.1 }, whet_silver: { turn: [0, 0.35, -0.55], from: 0.1 },
  axe_stone: { turn: [0, 0.2, -0.5], from: 0.1 }, axe_amber: { turn: [0, 0.2, -0.5], from: 0.1 }, axe_silver: { turn: [0, 0.2, -0.5], from: 0.1 }, axe_rose: { turn: [0, 0.2, -0.5], from: 0.1 }, axe_night: { turn: [0, 0.2, -0.5], from: 0.1 },
  birch_wood: { turn: [0, -0.75, 0], from: 0.5 }, oak_wood: { turn: [0, -0.75, 0], from: 0.5 }, redwood: { turn: [0, -0.75, 0], from: 0.5 }, golden_wood: { turn: [0, -0.75, 0], from: 0.5 }, moon_wood: { turn: [0, -0.75, 0], from: 0.5 }, ember_wood: { turn: [0, -0.75, 0], from: 0.5 },
  bark_curl: { turn: [0, 0.4, -0.7], from: 0.45 }, owl_feather: { turn: [0, 0.2, -0.6], from: 0.1 }, ember_feather: { turn: [0, 0.2, -0.6], from: 0.1 }, golden_leaf: { turn: [0, 0.2, -0.4], from: 0.1 },
  pail_lily: { turn: [0, 0.3, 0], from: 0.4 },
  canoe: { turn: [0, 0.95, 0], from: 0.55 }, recipe_book: { turn: [0, 0.5, -0.1], from: 0.2 },
  storage_chest: { turn: [0, 0.6, 0], from: 0.5 },
  star_salad: { from: 0.5 }, fine_star_salad: { from: 0.5 }, dewberry_compote: { from: 0.5 }, cloudberry_crumble: { from: 0.55 }, roasted_squash: { from: 0.5 }, morel_skewers: { turn: [0, 0.6, 0], from: 0.8 }, glowcap_broth: { from: 0.55 },
  meadow_tart: { from: 0.65 }, three_berry_pie: { turn: [0, 0.5, 0], from: 0.65 }, stuffed_squash: { from: 0.5 }, lantern_soup: { from: 0.55 }, wartlock_stew: { from: 0.45 }, silk_soup: { from: 0.65 }, cloud_pudding: { from: 0.4 }, shooting_star_pie: { from: 0.75 }, nutshell_pie: { from: 0.6 }, magpie_pie: { from: 0.65 }, harvest_moon_crepes: { from: 0.62 },
  glazed_carrots: { from: 0.55 }, baked_acorn_squash: { from: 0.55 }, elderberry_syrup: { from: 0.4 }, bilberry_bowl: { from: 0.55 }, heartbeet_soup: { from: 0.55 }, gilded_porridge: { from: 0.55 }, edelweiss_tea: { from: 0.55 }, berry_jam: { from: 0.4 }, carrot_soup: { from: 0.55 }, star_stew: { from: 0.55 }, cloud_jam: { from: 0.4 }, midnight_jam: { from: 0.4 }, stubborn_stew: { from: 0.55 }, wayfinder_soup: { from: 0.55 }, whirly_omelet: { from: 0.85 }, picnic_skillet: { from: 0.7 }, foragers_hash: { from: 0.55 }, squash_roast: { from: 0.55 }, tiptoe_fritters: { from: 0.55 },
  cooking_fire: { turn: [0, 0.1, 0], from: 0.45 }, stone_wall: { turn: [0, 0.45, 0], from: 0.4 }, lantern: { turn: [0, -0.85, 0], from: 0.35 },
  unicorn_carrot: { turn: [0, 0, -0.65], from: 0.15 },
  planter: { turn: [0, 0.75, 0], from: 0.6 }, garden_plot: { turn: [0, 0.75, 0], from: 0.7 }, planter_row: { turn: [0, 0.6, 0], from: 0.7 }, long_planter: { turn: [0, 0.6, 0], from: 0.7 }, shade_cover: { turn: [0, -0.75, 0], from: 0.55 }, rain_chain: { turn: [0, -0.72, 0], from: 0.35 },
  forest_frame: { turn: [0, 0.75, 0], from: 0.6 }, hollow_frame: { turn: [0, 0.75, 0], from: 0.6 }, mountain_frame: { turn: [0, 0.75, 0], from: 0.6 }, forest_arch: { turn: [0, -0.95, 0], from: 0.2 }, hollow_arch: { turn: [0, -0.95, 0], from: 0.2 }, mountain_arch: { turn: [0, -0.95, 0], from: 0.2 },
  reed_cloth: { turn: [0, 0.5, 0], from: 0.75 }, starlit_fruit: { from: 0.2 }, heirloom_seed: { from: 0.1 }, sun_catcher: { from: 0.05 }, moonlight: { from: 0.05 }, butterfly: { from: 0.05 }, falling_star: { from: 0.05 }, tortoise: { from: 0.05 }, scarecrow: { from: 0.05 }, giant_melon: { from: 0.05 },
};
