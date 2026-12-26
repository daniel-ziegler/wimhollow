// What the tooltip of each item says, in worlds with gear. Everyone reads these, so they are the one place where an item is explained.
//
// How to write one:
// - `is`: what kind of thing it is, and what it takes: "Charm · 1 pocket". What people wear gets its slot and button by itself.
// - The numbers of what people wear, and of seeds, come from the rules by themselves (stats.ts), as a table. Don't write them here again. Another number that belongs in a sentence is read from the rules too.
// - `does`: at most three lines, the most important first: for what people wear, what it is for. Each is short. Say what happens, not how it works inside.
// - Always the same words: the ones in the table in docs/guide/gear.md under "The patchwork board". Seconds as "4 s". No "you can", no "allows", no story.
// - An item says only what it does by itself. What another item does to it stands on that other item: "with a pendant" is never on a weapon.
// - What a player sees anyway, or finds out by using it once, stays out. If three lines aren't enough, the item is too complicated: make it simpler.
import type { ItemId } from '../../rules/items';
import { PAIL, WATER } from '../../rules/crops';
import { TRAIL } from '../../rules/features/boots';
import { FIRE, LIFE, LIGHTNING } from '../../rules/features/elements';
import { LANTERN } from '../../rules/features/healing';
import { GUARD } from '../../rules/features/shield';
import { percent, seconds } from './stats';

export interface TipText { is?: string; does: readonly string[] }

const charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does });
const joins = (pockets: number, ...does: string[]): TipText => ({ is: `Connector · ${pockets ? `${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}` : 'no pocket'}`, does });
const heart = (health: number): TipText => ({ is: 'Heart · 1 pocket', does: [`+${health} health.`] });
const opens = (boss: string, where?: string): TipText => ({ is: 'Opens a boss', does: [`Wakes ${boss}.`, ...(where ? [where] : []), 'You keep it.'] });
const partOf = (boss: string): TipText => ({ is: 'Boss part', does: [`From ${boss}.`] });
const from = (where: string): TipText => ({ is: 'Material', does: [where] });

/** What fire and lightning do to the other pieces. */
const hurts = () => `Attached boots deal ${TRAIL.damage} damage on use, and an attached lantern ${LANTERN.damage}.`;

export const TIPS: Readonly<Record<ItemId, TipText>> = {
  // Main hand. Their numbers are in stats.ts.
  thorn_sword: { does: ['For fighting: strong and quick, with a bigger third hit.'] },
  bloom_staff: { does: ['For healing friends from afar. It hardly hurts enemies.', 'Hold it and aim at a friend. The third pulse also raises their damage. Aimed at nobody, it heals you for half.'] },
  harvest_sickle: { does: ['For fighting and healing at once, close to friends.', 'The third hit goes all around you. If it hits, it heals you and a friend, and raises the friend’s damage.'] },
  acorn_maul: { does: ['For groups: slow, but it hits everyone in front of you.'] },
  // Off-hand
  acorn_shield: { does: ['For protecting friends: enemies go for you, and it stops their blows.', `Raising it taunts. Raised just in time, it stops a whole blow, once every ${seconds(GUARD.wait)}.`] },
  glow_lantern: { does: ['For healing: it sets down a light, and the first hurt person to touch it is healed.', 'It also raises the damage of friends who touch it.'] },
  // Boots
  leather_boots: { does: ['For getting away: a quick dash.'] },
  clover_boots: { does: ['For healing while you move: a dash that ends in a burst for everyone near you.'] },
  // Pendants. What they do to other pieces stands here, and never on those pieces.
  fire_pendant: { does: ['For more damage: throws a ball of fire.', `An attached main hand burns enemies on hit for ${percent(FIRE.part)} more damage. Its third hit deals ${FIRE.third} more and sends fire along the ground.`, hurts()] },
  lightning_pendant: { does: ['For groups: throws lightning that jumps on.', `An attached main hand sends lightning on hit to ${LIGHTNING.jumps} more enemies, for ${percent(LIGHTNING.part)} of the damage. Its third hit deals ${LIGHTNING.bolt} more and stuns for ${seconds(LIGHTNING.stun)}.`, hurts()] },
  life_pendant: { does: ['For healing while you fight: throws a beam that hurts enemies and heals a friend.', `The third hit of an attached main hand deals ${LIFE.bloom} more, and heals you and a friend for ${LIFE.health} over ${seconds(LIFE.health * LIFE.every)}.`, `Attached boots deal ${TRAIL.damage} damage on use, and an attached lantern heals one more.`] },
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
  balm_leaf: charm(1, 'Attached ability: heals you and friends within 2 tiles for 8 on use.'),
  acorn_rattle: charm(1, 'What it touches builds 20% more grudge. Turned over, 20% less.'),
  bluebell: charm(1, 'Everything you do builds 20% more grudge. Turned over, 20% less.'),
  cloth_heart: heart(20), quilted_heart: heart(40), gem_heart: heart(60),
  // Bosses
  golden_thimble: opens('the Seamantis', 'Your map shows where she is.'), waking_coal: opens('the Wartlock'), sky_bell: opens('the Bellwether', 'Your map shows where it is.'),
  living_thread: partOf('the Seamantis'), ember: partOf('the Wartlock'), storm_pearl: partOf('the Bellwether'),
  // Tools
  chest_key: { is: 'Key', does: ['Opens the chest in the Mushroom Hollow.'] },
  workbench: { is: 'Tool', does: ['Place it and use it to craft everything you have a recipe for.'] },
  builders_wand: { is: 'Tool', does: ['Builds walls, floors, doors and storage chests from branches.', 'Walls and doors keep enemies away from your plants.'] },
  spark: { is: 'Keepsake', does: ['From beating the Wartlock. It does nothing.'] },
  // The garden
  planter: { is: 'For the garden', does: ['Holds one plant of any kind. Enemies leave it alone.'] },
  garden_plot: { is: 'For the garden', does: ['Holds 4 plants.', 'Water or pick all 4 at once.'] },
  pail: { is: 'For the garden', does: [`Fill it at any water. It holds ${PAIL.pours} pours.`, `A watered plant grows ${percent(WATER.quicker)} faster for ${Math.round(WATER.lasts / 60_000)} min. Each watering adds as much again, up to ${1 + WATER.quicker * WATER.most} times as fast.`] },
  dewberry_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  bellsquash_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  moonmorel_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  cloudberry_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  dewberry: from('Grows wild in the forest, and in planters.'), bellsquash: from('Grows wild beside the forest’s paths, and in planters.'),
  moonmorel: from('Grows wild in the Mushroom Hollow, and in planters.'), cloudberry: from('Grows wild on the mountain, and in planters.'),
  // Materials: only where to get more. What people make from them is added by itself, see usesOf in stats.ts.
  gem_seed: { is: 'Seed', does: ['Grows in the grass or in a planter. It lies in the forest.'] }, glow_gem: from('Grows on gem plants.'), branch: from('Lies under the trees in the forest.'), stone: from('Lies in the forest.'), glowcap: from('Grows in the Mushroom Hollow.'),
  thistle_tuft: from('From imps.'), golden_acorn: from('Rare, in the forest. The crow by the gardens trades a hint for it.'), rose_truffle: from('Rare, in the Mushroom Hollow. The crow by the cairns trades a hint for it.'),
  reed: from('Grows along the water in the forest.'), amber: from('Lies at the foot of oaks in the forest.'), moon_moss: from('Grows in the Mushroom Hollow.'),
  edelweiss: from('Grows on the mountain.'), ice_shard: from('Lies on the mountain.'),
  soft_fur: from('From thistle cubs.'), beeswax: from('From hives.'), wobble_stone: from('From totters.'), whirl_feather: from('From whirls.'), bell_petal: from('From Bellstilts.'),
  cloud_wool: from('From enemies on the mountain.'), horn_chip: from('From enemies on the mountain.'), iron_nugget: from('From enemies on the mountain.'),
};
