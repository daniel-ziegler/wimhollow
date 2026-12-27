// The shapes of what only worlds with gear have. To add an item, draw its shape in one of the files in gear/, and its bag picture with `node scripts/items/paint.mjs <item id>`.
import type { GearItemId } from '../../rules/gear-items';
import { WOOD_ITEMS } from '../chopping/items';
import * as charms from './gear/charms';
import { CROP_ITEMS } from './crops';
import { GEM_CHIPS } from './gear/gem-chips';
import * as materials from './gear/materials';
import { amberPick, dawnsilver, silverPick, stonePick } from './gear/picks';
import { acornMaul, acornShield, bloomStaff, cloverBoots, harvestSickle, lifePendant, lightningPendant, willowBow } from './gear/worn';
import { canoe } from './canoe';
import { deeperBackpack, homewardButton } from './luggage';
import { gardenPlot, pail, planter } from './planter';
import { bellringer, cloudStaff, edelweissSpear, frostfang, moonsliver, ramhornBow, stormStaff } from './gear/second-tier';
import { pottedThistle, silverKnives, thistleBoomerang, thistleGlove, thistleWhip } from './gear/offhands';
import type { Grip, Shape } from './items';
import { greatsword } from './thorn-sword';

export const GEAR_SHAPES: Record<GearItemId, () => Shape> = {
  greatsword: () => ({ solid: greatsword() }),
  moonsliver, frostfang, bellringer, ramhorn_bow: () => ramhornBow(), cloud_staff: cloudStaff, storm_staff: stormStaff, edelweiss_spear: edelweissSpear,
  bloom_staff: bloomStaff, harvest_sickle: harvestSickle, acorn_maul: acornMaul,
  acorn_shield: acornShield, thistle_boomerang: thistleBoomerang, thistle_whip: thistleWhip, thistle_pot: pottedThistle, thistle_glove: thistleGlove, silver_knives: silverKnives, willow_bow: () => willowBow(),
  clover_boots: cloverBoots, lightning_pendant: lightningPendant, life_pendant: lifePendant,
  buckle: charms.buckle, forked_twig: charms.forkedTwig, root_knot: charms.rootKnot, raindrop: charms.raindrop, twine: charms.twine,
  bramble_thorn: charms.brambleThorn, quick_feather: charms.quickFeather, puffcap: charms.puffcap, twin_cherry: charms.twinCherry, grumpy_stone: charms.grumpyStone, magpie_nest: charms.magpieNest,
  ladybird: charms.ladybird, shy_snail: charms.shySnail, queen_bee: charms.queenBee, firefly: charms.firefly, balm_leaf: charms.balmLeaf, acorn_rattle: charms.acornRattle, bluebell: charms.bluebell,
  beehive: charms.beehive, hot_coal: charms.hotCoal,
  cloth_heart: charms.clothHeart, quilted_heart: charms.quiltedHeart, gem_heart: charms.gemHeart,
  golden_thimble: materials.goldenThimble, waking_coal: materials.wakingCoal, sky_bell: materials.skyBell, living_thread: materials.livingThread, ember: materials.ember, storm_pearl: materials.stormPearl, needle: materials.needle,
  planter: () => ({ solid: planter().scale(0.6, 0.6, 0.6) }), garden_plot: () => ({ solid: gardenPlot().scale(0.34, 0.34, 0.34) }), pail: () => ({ solid: pail() }), canoe: () => ({ solid: canoe().scale(0.36, 0.36, 0.36).translate(0, 0.03, 0) }),
  homeward_button: homewardButton, deeper_backpack: deeperBackpack,
  pick_stone: stonePick, pick_amber: amberPick, pick_silver: silverPick, dawnsilver, ...GEM_CHIPS, ...WOOD_ITEMS,
  ...CROP_ITEMS,
  reed: materials.reed, moon_moss: materials.moonMoss, edelweiss: materials.edelweiss, bell_petal: materials.bellPetal, amber: materials.amber, ice_shard: materials.iceShard,
  soft_fur: materials.softFur, beeswax: materials.beeswax, wobble_stone: materials.wobbleStone, whirl_feather: materials.whirlFeather, cloud_wool: materials.cloudWool, horn_chip: materials.hornChip, iron_nugget: materials.ironNugget,
};

/** Where the fist holds what isn't held by its foot. */
export const GEAR_GRIPS: { readonly [I in GearItemId]?: Grip } = { pail: { at: [0, 0.6, 0] },
  thistle_boomerang: { at: [0, 0.1, 0], turn: [0.9, 0, 0] }, thistle_whip: { at: [0, 0.1, 0], turn: [0.6, 0, 0] }, thistle_pot: { at: [0, 0.12, 0] }, thistle_glove: { at: [0, 0.12, 0], turn: [1.3, 0, 0] },
  silver_knives: { at: [0, 0.06, 0], turn: [1, 0, 0] } };
