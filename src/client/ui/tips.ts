// What the tooltip of each item says, in worlds with gear. Everyone reads these, so they are the one place where an item is explained.
//
// How to write one:
// - `is`: what kind of thing it is, and what it takes: "Charm · 1 pocket". What people wear gets its slot and button by itself.
// - `does`: at most three lines, the most important first. Each is one short sentence with its number. Say what happens, not how it works inside.
// - `wait`: how long until it is ready again, only for what has a button.
// - Always the same words: health, damage, stronger, quicker, bigger, grudge, touches. Seconds as "4 s". No "you can", no "allows", no story.
// - What a player sees anyway, or finds out by using it once, stays out. If three lines aren't enough, the item is too complicated: make it simpler.
import type { ItemId } from '../../rules/items';
import type { GearItemId } from '../../rules/gear-items';

export interface TipText { is?: string; does: readonly string[]; wait?: string }

const charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does });
const joins = (pockets: number, ...does: string[]): TipText => ({ is: `Connector · ${pockets ? `${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}` : 'no pocket'}`, does });
const heart = (health: number): TipText => ({ is: 'Heart · 1 pocket', does: [`+${health} health.`] });
const opens = (boss: string, where?: string): TipText => ({ is: 'Opens a boss', does: [`Wakes ${boss}.`, ...(where ? [where] : []), 'You keep it.'] });
const partOf = (pendant: string): TipText => ({ is: 'Boss part', does: [`For the ${pendant}.`] });
const from = (where: string): TipText => ({ is: 'Material', does: [where] });

export const TIPS: Record<GearItemId, TipText> & { readonly [I in ItemId]?: TipText } = {
  // Main hand
  thorn_sword: { does: ['Slash, slash, smash: 6, 6 and 12 damage.', 'With a pendant, its hits take on that element.'] },
  bloom_staff: { does: ['Hold to heal the friend you aim at: 4, 4 and 8 health.', 'The last pulse makes them glow: 40% more damage for 4 s.', 'Aimed at nobody, it heals you for half.'] },
  harvest_sickle: { does: ['Cut, cut, sweep: 4, 4 and 8 damage.', 'The sweep hits all around. If it hits, you and a friend get 2 health, and the friend glows: 40% more damage for 4 s.'] },
  acorn_maul: { does: ['Two slow stamps: 14 damage each to everyone close by.'] },
  // Off-hand
  acorn_shield: { does: ['Raise it just before a blow to stop all of it. Held up, it stops half.', 'Raising it taunts enemies nearby for 4 s, every 10 s.', '+40 health, and your swings build 50% more grudge.'] },
  glow_lantern: { does: ['Sets down a light. The first hurt person to touch it gets 10 health.', 'Friends who touch it glow: 40% more damage for 4 s.', 'With life, it heals one more. With fire or lightning, it deals 8 damage.'], wait: '6 s' },
  // Boots
  leather_boots: { does: ['A quick dash.', 'With a pendant, it leaves a trail that deals 6 damage.'], wait: '4 s' },
  clover_boots: { does: ['A quick dash that ends in a burst: 4 health for everyone near you.', 'With a pendant, the burst deals 6 damage.'], wait: '5 s' },
  // Pendants
  fire_pendant: { does: ['Throws fire: 14 damage.', 'What it touches burns enemies. Every third hit deals 6 more and sends fire along the ground.'], wait: '4 s' },
  lightning_pendant: { does: ['Throws lightning: 14 damage.', 'What it touches jumps to 2 more enemies. Every third hit stuns.'], wait: '4 s' },
  life_pendant: { does: ['A beam: 14 damage, and it heals a friend for 4.', 'With what it touches, every third hit heals you and a friend for 4.'], wait: '4 s' },
  // Connectors
  buckle: joins(0, 'Joins two of your main hand, off-hand and boots.', 'Each one ends with a small move of the other, every 3 s.'),
  forked_twig: joins(4, 'Passes one arrow on to two pieces, at full strength.'),
  root_knot: joins(1, 'The piece it touches takes 2 more arrows.', 'A pendant gets arrows on all four sides.'),
  raindrop: joins(1, 'Copies the charm behind it.'),
  twine: joins(2, 'Carries whatever points at it on to where its own arrow points.'),
  // Charms
  bramble_thorn: charm(1, 'What it touches is 20% stronger.'),
  quick_feather: charm(1, 'What it touches is 20% quicker.'),
  puffcap: charm(2, 'What its two arrows touch is 30% bigger.'),
  twin_cherry: charm(3, 'What it touches happens twice, the second time at half strength.'),
  grumpy_stone: charm(2, 'What it touches is 45% stronger, but 20% slower.'),
  magpie_nest: charm(4, 'What it touches is 7% stronger and bigger for each charm or connector beside the nest.'),
  ladybird: charm(1, 'What its two arrows touch is 10% stronger.'),
  shy_snail: charm(1, 'What it touches is 10% stronger for each empty pocket beside the snail.'),
  queen_bee: charm(2, 'What it touches is 12% quicker for each other bug beside her.'),
  firefly: charm(1, 'What it touches is 30% stronger if it has an element.'),
  balm_leaf: charm(1, 'What it touches also heals you and friends it reaches for 5, every 4 s.'),
  acorn_rattle: charm(1, 'What it touches builds 20% more grudge. Turned over, 20% less.'),
  bluebell: charm(1, 'Everything you do builds 20% more grudge. Turned over, 20% less.'),
  cloth_heart: heart(20), quilted_heart: heart(40), gem_heart: heart(60),
  // Bosses
  golden_thimble: opens('the Seamantis', 'Your map shows where she is.'), waking_coal: opens('the Wartlock'), sky_bell: opens('the Bellwether', 'Your map shows where it is.'),
  living_thread: partOf('Life Pendant'), ember: partOf('Fire Pendant'), storm_pearl: partOf('Lightning Pendant'),
  // The garden
  planter: { is: 'For the garden', does: ['Holds one plant of any kind. Enemies leave it alone.'] },
  garden_plot: { is: 'For the garden', does: ['Holds 4 plants.', 'Water or pick all 4 at once.'] },
  pail: { is: 'For the garden', does: ['Fill it at any water. It holds 5 pours.', 'Watered plants grow 25% quicker for 18 min.', 'Each watering after that adds 25%, up to twice as fast.'] },
  dewberry_seed: { is: 'Seed', does: ['Grows in a planter: 54 min, then every 36 min.', 'Each time 2 to 4 dewberries.'] },
  bellsquash_seed: { is: 'Seed', does: ['Grows in a planter: 36 min.', 'Gives 3 to 5 bellsquash and the seed back.'] },
  moonmorel_seed: { is: 'Seed', does: ['Grows in a planter: 1 h 48 min.', 'Gives 3 to 5 moonmorels and the spore back.'] },
  cloudberry_seed: { is: 'Seed', does: ['Grows in a planter: 1 h 12 min, then every 54 min.', 'Each time 2 to 4 cloudberries.'] },
  dewberry: from('Grows wild in the forest, and in planters.'), bellsquash: from('Grows wild beside the forest’s paths, and in planters.'),
  moonmorel: from('Grows wild in the Mushroom Hollow, and in planters.'), cloudberry: from('Grows wild on the mountain, and in planters.'),
  // Materials: only where to get more.
  gem_seed: from('Lies in the forest. Plant it to grow gem fruit.'), glow_gem: from('Grows on gem plants.'), branch: from('Lies under the trees in the forest.'), stone: from('Lies in the forest.'), glowcap: from('Grows in the Mushroom Hollow.'),
  thistle_tuft: from('From imps.'), golden_acorn: from('Rare, in the forest. The crow by the gardens trades a hint for it.'), rose_truffle: from('Rare, in the Mushroom Hollow. The crow by the cairns trades a hint for it.'),
  reed: from('Grows along the water in the forest.'), amber: from('Lies at the foot of oaks in the forest.'), moon_moss: from('Grows in the Mushroom Hollow.'),
  edelweiss: from('Grows on the mountain.'), ice_shard: from('Lies on the mountain.'),
  soft_fur: from('From thistle cubs.'), beeswax: from('From hives.'), wobble_stone: from('From totters.'), whirl_feather: from('From whirls.'), bell_petal: from('From Bellstilts.'),
  cloud_wool: from('From enemies on the mountain.'), horn_chip: from('From enemies on the mountain.'), iron_nugget: from('From enemies on the mountain.'),
};
