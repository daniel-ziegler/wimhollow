// The shapes of what only worlds with gear have. To add an item, draw its shape in one of the files in gear/, and its bag picture with `node scripts/items/paint.mjs <item id>`.
import type { GearItemId } from '../../rules/gear-items';
import { WOOD_ITEMS } from '../chopping/items';
import * as charms from './gear/charms';
import * as more from './gear/more-charms';
import { CROP_ITEMS } from './crops';
import { GEM_CHIPS } from './gear/gem-chips';
import { fireShape } from './features/cooking';
import { DISH_SHAPES, DELICIOUS_SHAPES, EXQUISITE_SHAPES, fineSalad, SHINING_SHAPES } from './dishes';
import * as materials from './gear/materials';
import * as silk from './gear/silk';
import * as trophies from './gear/trophies';
import { amberPick, dawnsilver, nightglass, nightPick, roseBinding, goldenThread, rosePick, roseQuartz, silverPick, stonePick } from './gear/picks';
import { amberWhetstone, silverWhetstone } from './gear/whetstones';
import { acornMaul, acornShield, bloomStaff, bluePendant, whitePendant, rushPendant, gatherPendant, bannerPendant, giantPendant, leapPendant, vanishPendant, cloverBoots, emberClogs, harvestSickle, lifePendant, lightningPendant, woodenQuiver, willowBow, yellowPendant } from './gear/worn';
import { canoe } from './canoe';
import { moonPiece } from './market/moon-piece';
import { amberBackpack, cookingBook, deeperBackpack, flaxBackpack, goldenBackpack, homewardButton, spiritWhistle } from './luggage';
import { GARDEN_ITEMS } from './planter-kinds';
import { gardenPlot, lilyPail, pail, planter, planterRow, shadeCover } from './planter';
import { rainChain } from './rain-chain';
import { spiritLampShape } from './features/spirit-lamp';
import { logLantern, stoneWall } from './yard';
import { nightglassHalberd } from './gear/halberd';
import { emberwoodCrossbow } from './gear/emberwood-crossbow';
import { emberwoodGreatbow } from './gear/emberwood-greatbow';
import { nightglassShield } from './gear/nightglass-shield';
import { bellringer, cloudStaff, edelweissSpear, frostfang, moonsliver, birchBow, silverShield, stormStaff } from './gear/second-tier';
import { nightglassDaggers } from './gear/daggers';
import { moonwoodHarp } from './gear/harp';
import { silverKnives } from './gear/offhands';
import type { Grip, Shape } from './items';
import { THREAD_ITEMS, type HigherThread } from '../../rules/golden-thread';
import { greatsword } from './thorn-sword';

const higherThreads = Object.fromEntries(Object.keys(THREAD_ITEMS).map(id => [id, goldenThread])) as Record<HigherThread, () => Shape>;
export const GEAR_SHAPES: Record<GearItemId, () => Shape> = {
  greatsword: () => ({ solid: greatsword() }),
  moonsliver, nightglass_daggers: nightglassDaggers, nightglass_halberd: nightglassHalberd, frostfang, bellringer, ramhorn_bow: () => birchBow(), emberwood_crossbow: emberwoodCrossbow, emberwood_greatbow: () => emberwoodGreatbow(), cloud_staff: cloudStaff, moonwood_lantern: moonwoodHarp, storm_staff: stormStaff, edelweiss_spear: edelweissSpear,
  bloom_staff: bloomStaff, harvest_sickle: harvestSickle, acorn_maul: acornMaul,
  acorn_shield: acornShield, silver_shield: silverShield, nightglass_shield: nightglassShield, silver_knives: silverKnives, willow_bow: () => willowBow(), wooden_quiver: woodenQuiver,
  clover_boots: cloverBoots, ember_clogs: emberClogs, lightning_pendant: lightningPendant, life_pendant: lifePendant,
  yellow_pendant: yellowPendant, blue_pendant: bluePendant, white_pendant: whitePendant,
  rush_pendant: rushPendant, gather_pendant: gatherPendant, banner_pendant: bannerPendant, giant_pendant: giantPendant, leap_pendant: leapPendant, vanish_pendant: vanishPendant,
  fire_patch: () => more.elementPatch('fire'), lightning_patch: () => more.elementPatch('lightning'), life_patch: () => more.elementPatch('life'),
  greater_fire: () => more.greater('fire'), greater_lightning: () => more.greater('lightning'), greater_life: () => more.greater('life'), greater_wind: () => more.greater('wind'), greater_shadow: () => more.greater('shadow'), greater_radiance: () => more.greater('radiance'), spirit_bolt: () => more.spellPatch('spirit'),
  fireball_patch: () => more.spellPatch('fireball'), bolt_patch: () => more.spellPatch('bolt'), healing_patch: () => more.spellPatch('heals'), knife_patch: () => more.spellPatch('knives'),
  whirlwind_patch: () => more.spellPatch('whirlwind'), claw_patch: () => more.spellPatch('claw'), sunbeam_patch: () => more.spellPatch('sunbeam'),
  wind_patch: () => more.elementPatch('wind'), shadow_patch: () => more.elementPatch('shadow'), radiance_patch: () => more.elementPatch('radiance'), honey_drop: () => more.elementPatch('honey'), night_owl: () => more.elementPatch('owl'), tinderbox: () => more.elementPatch('tinder'),
  buckle: charms.buckle, forked_twig: charms.forkedTwig, raindrop: charms.raindrop,
  bramble_thorn: charms.brambleThorn, quick_feather: charms.quickFeather, puffcap: charms.puffcap, twin_cherry: charms.twinCherry, grumpy_stone: charms.grumpyStone, magpie_nest: charms.magpieNest,
  ladybird: charms.ladybird, shy_snail: charms.shySnail, queen_bee: charms.queenBee, firefly: charms.firefly, balm_leaf: charms.balmLeaf, acorn_rattle: charms.acornRattle, bluebell: charms.bluebell,
  sun_button: charms.sunButton, sunflower: charms.sunflower, beehive: charms.beehive, hot_coal: charms.hotCoal,
  rain_barrel: () => more.elementPatch('barrel'), swallow: () => more.elementPatch('swallow'), full_moon: () => more.elementPatch('moon'), blood_thistle: () => more.elementPatch('thistle'), kettle_drum: () => more.elementPatch('drum'),
  turtle: () => more.elementPatch('turtle'), burdock: () => more.elementPatch('burdock'), red_kerchief: () => more.elementPatch('kerchief'), daisy_chain: () => more.elementPatch('daisy'),
  glass_bead: () => more.elementPatch('bead'), bead_string: () => more.beads([[-0.2, 0.2], [0, 0.2], [0.2, 0.2]]), bead_corner: () => more.beads([[-0.1, 0.32], [0.1, 0.32], [0.1, 0.12]]), frog: () => more.elementPatch('frog'), pinwheel: () => more.elementPatch('pinwheel'), fairy_ring: () => more.elementPatch('ring'), garden_gnome: () => more.elementPatch('gnome'), bird_bath: () => more.elementPatch('bath'),
  woodpecker: more.woodpecker, crow_feather: more.crowFeather, hedgehog: more.hedgehog, slingshot: more.slingshot, firecracker: more.firecracker, domino: more.domino, snowball: more.snowball, jam_jar: more.jamJar, echo_shell: more.echoShell,
  mosquito: more.mosquito, stag_beetle: more.stagBeetle, lucky_penny: more.luckyPenny, spinning_top: more.spinningTop, grasshopper: more.grasshopper, hand_mirror: more.handMirror, prize_pumpkin: more.prizePumpkin, simmering_pot: more.simmeringPot, hourglass: more.hourglass, clothespin: more.clothespin, cuckoo_clock: more.cuckooClock,
  wind_chime: () => more.elementPatch('chime'), black_cat: () => more.elementPatch('cat'), star_lantern: () => more.elementPatch('lantern'),
  candle: more.candle, storm_kite: more.stormKite, seedling: more.seedling,
  cloth_heart: charms.clothHeart, quilted_heart: charms.quiltedHeart, gem_heart: charms.gemHeart,
  clover_heart: charms.clothHeart, firefly_heart: charms.clothHeart, dove_heart: charms.clothHeart, heavy_heart: charms.clothHeart, thorn_heart: charms.clothHeart, raven_heart: charms.clothHeart, siphon: charms.clothHeart,
  golden_thimble: materials.goldenThimble, waking_coal: materials.wakingCoal, sky_bell: materials.skyBell, living_thread: materials.livingThread, ember: materials.ember, storm_pearl: materials.stormPearl, needle: materials.needle,
  spirit_lamp: () => { const { solid, glow } = spiritLampShape(); return { solid: solid.scale(0.3, 0.3, 0.3), glow: glow.scale(0.3, 0.3, 0.3) }; },
  stone_wall: () => ({ solid: stoneWall(0).scale(0.6, 0.6, 0.6) }), lantern: () => { const { solid, glow } = logLantern(); return { solid: solid.scale(0.42, 0.42, 0.42), glow: glow.scale(0.42, 0.42, 0.42) }; },
  planter: () => ({ solid: planter().scale(0.6, 0.6, 0.6) }), shade_cover: () => ({ solid: shadeCover(1, 1, 0.95).translate(0.05, -0.2, 0.05).scale(0.6, 0.6, 0.6) }), garden_plot: () => ({ solid: gardenPlot().scale(0.34, 0.34, 0.34) }), planter_row: () => ({ solid: planterRow(3).translate(-1, 0, 0).scale(0.3, 0.3, 0.3) }), long_planter: () => ({ solid: planterRow(6).translate(-2.5, 0, 0).scale(0.17, 0.17, 0.17) }), pail: () => ({ solid: pail() }), pail_lily: () => ({ solid: lilyPail() }), rain_chain: () => ({ solid: rainChain(0).scale(0.36, 0.36, 0.36) }), cooking_fire: () => ({ solid: fireShape().scale(0.36, 0.36, 0.36) }), canoe: () => ({ solid: canoe().scale(0.36, 0.36, 0.36).translate(0, 0.03, 0) }),
  ...GARDEN_ITEMS,
  recipe_book: cookingBook, moon_piece: moonPiece, homeward_button: homewardButton, spirit_whistle: spiritWhistle, deeper_backpack: deeperBackpack, flax_backpack: flaxBackpack, amber_backpack: amberBackpack, golden_backpack: goldenBackpack,
  whet_amber: amberWhetstone, whet_silver: silverWhetstone,
  pick_stone: stonePick, pick_amber: amberPick, pick_silver: silverPick, pick_rose: rosePick, pick_night: nightPick, dawnsilver, rose_quartz: roseQuartz, rose_binding: roseBinding, golden_thread: goldenThread, ...higherThreads, nightglass, ...GEM_CHIPS, ...WOOD_ITEMS,
  ...CROP_ITEMS, ...DISH_SHAPES, fine_star_salad: fineSalad, ...SHINING_SHAPES, ...DELICIOUS_SHAPES, ...EXQUISITE_SHAPES,
   pale_silk: silk.paleSilk, blue_silk: silk.blueSilk, violet_silk: silk.violetSilk, golden_silk: silk.goldenSilk,
   golden_mane: trophies.goldenMane, whirl_eye: trophies.whirlEye, mountain_heart: trophies.mountainHeart,   
  reed: materials.reed, brook_flax: materials.brookFlax, moon_moss: materials.moonMoss, edelweiss: materials.edelweiss, bell_petal: materials.bellPetal, amber: materials.amber, 
  soft_fur: materials.softFur, beeswax: materials.beeswax, grumble_honey: materials.grumbleHoney, pilfered_sausage: materials.pilferedSausage, spirit_salt: materials.spiritSalt, wobble_stone: materials.wobbleStone, whirl_feather: materials.whirlFeather, cloud_wool: materials.cloudWool, horn_chip: materials.hornChip, iron_nugget: materials.ironNugget,
};

/** Where the fist holds what isn't held by its foot. */
export const GEAR_GRIPS: { readonly [I in GearItemId]?: Grip } = { pail: { at: [0, 0.6, 0] }, pail_lily: { at: [0, 0.67, 0] },
  silver_knives: { at: [0, 0.06, 0], turn: [1, 0, 0] } };
