// The items and recipes of the worlds with gear and roles: ADVENTURES in lands.ts says which, and `adventure.gear` and `game.gear` tell.
// items.ts puts them into ITEMS and RECIPES. No other world hands them out or lists them. What each one does is in client/ui/tips.ts.
import type { ItemInfo } from './items';

/** Never rename an id, because saved bags hold it. */
export const GEAR_ITEMS = {
  // Main hand, off-hand, boots and pendants. The Thorn Sword, Leather Boots and Fire Pendant are in items.ts.
  bloom_staff: { name: 'Bloom Staff', group: 'weapons', wear: 'weapon' },
  harvest_sickle: { name: 'Harvest Sickle', group: 'weapons', wear: 'weapon' },
  acorn_maul: { name: 'Acorn Maul', group: 'weapons', wear: 'weapon' },
  acorn_shield: { name: 'Acorn Shield', group: 'weapons', wear: 'offhand' },
  glow_lantern: { name: 'Glow Lantern', group: 'weapons', wear: 'offhand' },
  clover_boots: { name: 'Clover Boots', group: 'weapons', wear: 'boots', dash: { charges: 1, recharge: 5000 } },
  lightning_pendant: { name: 'Lightning Pendant', group: 'weapons', wear: 'pendant' },
  life_pendant: { name: 'Life Pendant', group: 'weapons', wear: 'pendant' },
  // What goes on the patchwork board.
  buckle: { name: 'Buckle', group: 'weapons' },
  forked_twig: { name: 'Forked Twig', group: 'weapons' },
  root_knot: { name: 'Root Knot', group: 'weapons' },
  raindrop: { name: 'Raindrop', group: 'weapons' },
  twine: { name: 'Twine', group: 'weapons' },
  bramble_thorn: { name: 'Bramble Thorn', group: 'weapons' },
  quick_feather: { name: 'Quick Feather', group: 'weapons' },
  puffcap: { name: 'Puffcap', group: 'weapons' },
  twin_cherry: { name: 'Twin Cherry', group: 'weapons' },
  grumpy_stone: { name: 'Grumpy Stone', group: 'weapons' },
  magpie_nest: { name: 'Magpie Nest', group: 'weapons' },
  ladybird: { name: 'Ladybird', group: 'weapons' },
  shy_snail: { name: 'Shy Snail', group: 'weapons' },
  queen_bee: { name: 'Queen Bee', group: 'weapons' },
  firefly: { name: 'Firefly', group: 'weapons' },
  balm_leaf: { name: 'Balm Leaf', group: 'weapons' },
  acorn_rattle: { name: 'Acorn Rattle', group: 'weapons' },
  bluebell: { name: 'Bluebell', group: 'weapons' },
  cloth_heart: { name: 'Cloth Heart', group: 'weapons' },
  quilted_heart: { name: 'Quilted Heart', group: 'weapons' },
  gem_heart: { name: 'Gem Heart', group: 'weapons' },
  // What opens a boss, and what it drops. Everyone has their own.
  golden_thimble: { name: 'Golden Thimble', group: 'tools', own: true },
  waking_coal: { name: 'Waking Coal', group: 'tools', own: true },
  sky_bell: { name: 'Sky Bell', group: 'tools', own: true },
  living_thread: { name: 'Living Thread', group: 'tools', own: true },
  ember: { name: 'Ember', group: 'tools', own: true },
  storm_pearl: { name: 'Storm Pearl', group: 'tools', own: true },
  // For the garden, see features/farming.ts.
  planter: { name: 'Planter', group: 'tools', use: 'Place' },
  garden_plot: { name: 'Garden plot', group: 'tools', use: 'Place' },
  pail: { name: 'Pail', group: 'tools' },
  // What people find, and what enemies drop.
  reed: { name: 'Reed', group: 'plants' },
  moon_moss: { name: 'Moon moss', group: 'plants' },
  edelweiss: { name: 'Edelweiss', group: 'plants' },
  bell_petal: { name: 'Bell petal', group: 'plants' },
  amber: { name: 'Amber', group: 'gems' },
  ice_shard: { name: 'Ice shard', group: 'gems' },
  soft_fur: { name: 'Soft fur', group: 'materials' },
  beeswax: { name: 'Beeswax', group: 'materials' },
  wobble_stone: { name: 'Wobble stone', group: 'materials' },
  whirl_feather: { name: 'Whirl feather', group: 'materials' },
  cloud_wool: { name: 'Cloud wool', group: 'materials' },
  horn_chip: { name: 'Horn chip', group: 'materials' },
  iron_nugget: { name: 'Iron nugget', group: 'materials' },
} as const satisfies Record<string, ItemInfo>;
export type GearItemId = keyof typeof GEAR_ITEMS;

/**
 * Never rename an id, because saves hold it. The Forked Twig, Acorn Rattle and Bluebell have no recipe: people win those.
 * Until the farm's crops are in, gem fruit stands in for them: dewberries in balm_leaf and twin_cherry, moonmorels in raindrop, bellsquash in
 * quilted_heart, and cloudberries in queen_bee and gem_heart. Until the mountain is, lightning_pendant does without its ice and horn.
 */
export const GEAR_RECIPES = {
  planter: { makes: 'planter', needs: { branch: 4, stone: 2 } },
  pail: { makes: 'pail', needs: { branch: 3, stone: 1 } },
  garden_plot: { makes: 'garden_plot', needs: { branch: 10, stone: 4 } },
  leather_boots: { makes: 'leather_boots', needs: { thistle_tuft: 2, reed: 2 } },
  fire_pendant: { makes: 'fire_pendant', needs: { ember: 1, amber: 3, glowcap: 3 } },
  bloom_staff: { makes: 'bloom_staff', needs: { branch: 4, glow_gem: 3, amber: 1 } },
  harvest_sickle: { makes: 'harvest_sickle', needs: { branch: 2, stone: 4, glow_gem: 2 } },
  acorn_maul: { makes: 'acorn_maul', needs: { branch: 6, stone: 6, wobble_stone: 3 } },
  acorn_shield: { makes: 'acorn_shield', needs: { branch: 4, stone: 2, amber: 1 } },
  glow_lantern: { makes: 'glow_lantern', needs: { glow_gem: 2, reed: 3, amber: 1 } },
  clover_boots: { makes: 'clover_boots', needs: { soft_fur: 3, moon_moss: 2, reed: 3 } },
  lightning_pendant: { makes: 'lightning_pendant', needs: { storm_pearl: 1, glow_gem: 3, whirl_feather: 2 } },
  life_pendant: { makes: 'life_pendant', needs: { living_thread: 1, glow_gem: 3, reed: 2 } },
  buckle: { makes: 'buckle', needs: { stone: 4, wobble_stone: 2, beeswax: 1 } },
  root_knot: { makes: 'root_knot', needs: { branch: 5, moon_moss: 2 } },
  raindrop: { makes: 'raindrop', needs: { glow_gem: 5 } },
  twine: { makes: 'twine', needs: { reed: 6, soft_fur: 1 } },
  bramble_thorn: { makes: 'bramble_thorn', needs: { thistle_tuft: 2, branch: 1 } },
  quick_feather: { makes: 'quick_feather', needs: { whirl_feather: 2, reed: 1 } },
  puffcap: { makes: 'puffcap', needs: { glowcap: 4, moon_moss: 1 } },
  twin_cherry: { makes: 'twin_cherry', needs: { glow_gem: 6, amber: 2, bell_petal: 1 } },
  grumpy_stone: { makes: 'grumpy_stone', needs: { stone: 5, wobble_stone: 3 } },
  magpie_nest: { makes: 'magpie_nest', needs: { branch: 10, whirl_feather: 3, iron_nugget: 1 } },
  ladybird: { makes: 'ladybird', needs: { thistle_tuft: 2, amber: 1, bell_petal: 1 } },
  shy_snail: { makes: 'shy_snail', needs: { moon_moss: 2, wobble_stone: 1 } },
  queen_bee: { makes: 'queen_bee', needs: { beeswax: 4, edelweiss: 2, glow_gem: 2 } },
  firefly: { makes: 'firefly', needs: { glowcap: 3, beeswax: 1, amber: 1 } },
  balm_leaf: { makes: 'balm_leaf', needs: { glow_gem: 4, reed: 1 } },
  cloth_heart: { makes: 'cloth_heart', needs: { glow_gem: 3, thistle_tuft: 4 } },
  quilted_heart: { makes: 'quilted_heart', needs: { cloth_heart: 1, glow_gem: 11, soft_fur: 3, golden_acorn: 1 } },
  gem_heart: { makes: 'gem_heart', needs: { quilted_heart: 1, glow_gem: 31, cloud_wool: 4, rose_truffle: 1 } },
} as const;
