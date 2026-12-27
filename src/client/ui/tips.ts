// What the tooltip of each item says, in worlds with gear. Everyone reads these, so they are the one place where an item is explained.
//
// How to write one:
// - `is`: what kind of thing it is, and what it takes: "Charm · 1 pocket". What people wear gets its slot and button by itself.
// - The numbers of what people wear, and of seeds, come from the rules by themselves (stats.ts), as a table. Don't write them here again. Another number that belongs in a sentence is read from the rules too.
// - `does`: at most three lines, the most important first: for what people wear, what it is for. Each is short. Say what happens, not how it works inside.
// - Always the same words: health, damage, healing, speed, range, grudge, attached. Seconds as "4 s". No "you can", no "allows", no story.
// - An item says only what it does by itself. What another item does to it stands on that other item: "with a pendant" is never on a weapon.
// - What a player sees anyway, or finds out by using it once, stays out. If three lines aren't enough, the item is too complicated: make it simpler.
import { WEAPONS } from '../../rules/features/combat';
import { RIFT } from '../../rules/features/greatsword';
import { STORM } from '../../rules/features/storm-staff';
import { FEATHERS, TOLL } from '../../rules/features/tiers';
import { HURL } from '../../rules/features/hurl';
import { QUIVER } from '../../rules/features/bow';
import { LEAP, PINS, VINE } from '../../rules/features/offhand-ideas';
import type { ItemId } from '../../rules/items';
import { PAIL, WATER } from '../../rules/crops';
import { IMP_KINDS, type ImpKind } from '../../rules/features/kinds';
import { TRAIL } from '../../rules/features/boots';
import { FIRE, LIFE, LIGHTNING } from '../../rules/features/elements';
import { BORROW } from '../../rules/features/buckle';
import { BALM, LANTERN } from '../../rules/features/healing';
import { PIECES, type Change } from '../../rules/patchwork';
import { percent, seconds } from './stats';

export interface TipText { is?: string; does: readonly string[] }

const charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does });
const joins = (pockets: number, ...does: string[]): TipText => ({ is: `Connector · ${pockets ? `${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}` : 'no pocket'}`, does });
const heart = (health: number): TipText => ({ is: 'Heart · 1 pocket', does: [`+${health} health.`] });
const opens = (boss: string, where?: string): TipText => ({ is: 'Opens a boss', does: [`Wakes ${boss}.`, ...(where ? [where] : []), 'You keep it.'] });
const partOf = (boss: string): TipText => ({ is: 'Boss part', does: [`From ${boss}.`] });
const from = (where: string): TipText => ({ is: 'Material', does: [where] });
/** What enemies drop, by the names that the raid's list has for them too. */
const drops = (kind: ImpKind, where = ''): TipText => from(`From ${IMP_KINDS[kind].many}${where}.`);

/** What a charm changes, with one of whatever it counts beside it: "+20%". */
const by = (item: ItemId, what: 'stronger' | 'quicker' | 'bigger') => { const much = (PIECES[item]!.change!({ empty: 1, charms: 1, bugs: 1, element: true }) as Change)[what] ?? 0; return `${much < 0 ? '−' : '+'}${percent(Math.abs(much))}`; };

/** What fire and lightning do to the other pieces. */
const hurts = () => `Attached boots deal ${TRAIL.damage} damage, and an attached lantern ${LANTERN.damage}.`;

export const TIPS: Readonly<Record<ItemId, TipText>> = {
  // Main hand. Their numbers are in stats.ts.
  thorn_sword: { does: ['For fighting: very quick slashes.', 'Hold, or press very fast, for a combo with a big third hit.'] },
  bloom_staff: { does: ['For healing friends from afar. It hardly hurts enemies.', 'Hold it and aim at a friend. The third pulse also raises their damage. Aimed at nobody, it heals you for half.'] },
  greatsword: { does: ['For fighting: it takes both hands. Two wide, slow cuts, then one that goes all around you.', `Right click drives it into the ground, and thorns come up ${RIFT.far} tiles ahead. They deal ${WEAPONS.greatsword.special.damage} damage and hold small enemies for ${seconds(RIFT.stuns)}, every ${seconds(RIFT.wait)}.`] },
  harvest_sickle: { does: ['For fighting and healing at once, close to friends.', 'A slash, two quick ones, then two turns that hit all around. If the last one hits, it heals you and a friend, and raises the friend’s damage.'] },
  acorn_maul: { does: ['For groups: slow, but it hits everyone in front of you.'] },
  // The second tier
  moonsliver: { does: ['For fighting: a stab, three quick cuts and a deep stab.', `The last stab sends three feathers of light ${FEATHERS.far} tiles ahead, each for ${percent(FEATHERS.part)} of its damage to whoever it didn’t reach.`] },
  frostfang: { does: ['For fighting: it takes both hands. A smash, a cut up from each side, and a wide cut that hits nearly all around.', `Right click throws it ${HURL.far} tiles ahead. It deals ${WEAPONS.frostfang.special.damage} damage on the way out and again on the way back, every ${seconds(HURL.wait)}.`] },
  bellringer: { does: ['For groups: slow and heavy. A wide swing from each side, then you bring it down far ahead.', `The blow rings twice, ${TOLL.far} tiles around. The first ring deals ${percent(TOLL.part)} of its damage to everyone it didn’t reach and stops them for ${seconds(TOLL.stuns)}, the second deals ${percent(TOLL.echo)} to all.`] },
  ramhorn_bow: { does: ['For fighting from afar: one arrow, then two side by side, then a long draw.', 'The third arrow flies further and goes through everyone. You walk much slower while you shoot.'] },
  cloud_staff: { does: ['For healing and fighting at once. A sweep sends out a wave of light, which goes through everyone: friends are healed, enemies hurt.', 'Then you draw it far back and send a much larger one. That one also raises your friends’ damage.'] },
  edelweiss_spear: { does: ['For fighting from two steps away: quick stabs, then three in rapid fire that grow and carry you forward. The first leaps at an enemy far away.', `Its tip hurts most: whoever a stab only just reaches takes ${percent(WEAPONS.edelweiss_spear.tip.harder - 1)} more damage.`] },
  storm_staff: { does: ['For fighting: it takes both hands. A swing with each end, a twirl over your head, and a turn. The last two hit all around. Lightning leaps from them.', `Right click sends a bolt out of its back end for ${STORM.quick} damage. Hold it for up to ${seconds(STORM.full)} and it does up to ${STORM.damage[1]}, and jumps on to up to ${STORM.jumps} more enemies.`] },
  // Off-hand
  acorn_shield: { does: ['For protecting friends: enemies go for you, and it stops their blows.', `Raising it taunts. Raised just in time, it stops a whole blow.`] },
  glow_lantern: { does: ['For healing: it sets down a light, and the first hurt person to touch it is healed.', 'It also raises the damage of friends who touch it.'] },
  // Drafts for a damage off-hand
  pincushion: { does: [`For fighting: each hit of your main hand leaves a pin in the enemy, and a heavy one ${PINS.heavy}. Pull them all out at once.`, `Each pin deals ${PINS.damage} damage. All ${PINS.most} in one enemy deal ${PINS.full} more and stun it. They fall out after ${seconds(PINS.falls)} without a hit.`] },
  swallowtail: { does: ['For fighting: you leap past an enemy and cut it from behind.', `${LEAP.open} damage in place of ${LEAP.damage} while it attacks or is after somebody else. If you beat it, you can leap again at once.`] },
  fiddlehead: { does: ['For groups: a vine unrolls and pulls every small enemy on it to you. A big one pulls you to it.', `Your next hit deals ${percent(VINE.harder)} more damage for each enemy, for up to ${VINE.most}.`] },
  willow_bow: { does: ['For fighting from afar: two quick shots, then a longer draw that looses three arrows in a fan.', 'You walk much slower while you shoot. An arrow stays in the first enemy it hits, or in the ground.'] },
  spool_quiver: { does: [`For the Willow Bow: your arrows stay for ${seconds(QUIVER.lies)}, up to ${QUIVER.most} of them. Call them all back, out of whoever they are stuck in and through every enemy on their way.`, `${QUIVER.stitch} through one enemy stun it. Your next shot then looses all that you caught at once.`] },
  // Boots
  leather_boots: { does: ['For getting away: a quick dash.'] },
  clover_boots: { does: ['For healing while you move: a dash that ends in a burst for everyone near you.', 'They bring luck: rare finds are more likely when you mine.'] },
  // Pendants. What they do to other pieces stands here, and never on those pieces.
  fire_pendant: { does: ['For more damage: throws a ball of fire.', `An attached main hand burns enemies for ${percent(FIRE.part)} more damage. The last hit of its combo deals ${FIRE.third} more and sends fire along the ground.`, hurts()] },
  lightning_pendant: { does: ['For groups: throws lightning that jumps on.', `An attached main hand also hits ${LIGHTNING.jumps} more enemies for ${percent(LIGHTNING.part)} of the damage. The last hit of its combo deals ${LIGHTNING.bolt} more and stuns for ${seconds(LIGHTNING.stun)}.`, hurts()] },
  life_pendant: { does: ['For healing: heals the most wounded friend in range, or you. Point at someone to heal them first.', `An attached main hand steals life: it heals you for ${percent(LIFE.steal.part)} of its damage, up to ${LIFE.steal.most} a second.`, `Attached boots deal ${TRAIL.damage} damage, and an attached lantern heals one more.`] },
  // Connectors
  buckle: joins(0, 'Joins two of your main hand, off-hand and boots.', `Each one ends with a small move of the other, once every ${seconds(BORROW)}.`),
  forked_twig: joins(4, 'Attaches whatever points at it to two pieces, at full strength.'),
  root_knot: joins(1, 'Attached piece: 2 more patches can be attached to it.'),
  raindrop: joins(1, 'Does the same as the charm behind it.'),
  twine: joins(2, 'Attaches whatever points at it to the piece at its other end.'),
  // Charms. The words are explained in docs/guide/gear.md. What a charm does to a certain piece is said by board-text.ts, once it is attached.
  bramble_thorn: charm(1, `Attached ability: ${by('bramble_thorn', 'stronger')} damage and healing.`),
  quick_feather: charm(1, `Attached ability: ${by('quick_feather', 'quicker')} speed.`),
  puffcap: charm(2, `Both attached abilities: ${by('puffcap', 'bigger')} range.`),
  twin_cherry: charm(3, 'Attached ability: happens a second time, at half strength.'),
  grumpy_stone: charm(2, `Attached ability: ${by('grumpy_stone', 'stronger')} damage and healing, but ${by('grumpy_stone', 'quicker')} speed.`),
  magpie_nest: charm(4, `Attached ability: ${by('magpie_nest', 'stronger')} damage, healing and range for each charm or connector beside the nest.`),
  ladybird: charm(1, `Both attached abilities: ${by('ladybird', 'stronger')} damage and healing.`),
  shy_snail: charm(1, `Attached ability: ${by('shy_snail', 'stronger')} damage and healing for each empty pocket beside the snail.`),
  queen_bee: charm(2, `Attached ability: ${by('queen_bee', 'quicker')} speed for each other bug beside her.`),
  firefly: charm(1, `Attached ability: ${by('firefly', 'stronger')} damage and healing, if a pendant is attached to it too.`),
  balm_leaf: charm(1, `Attached ability: heals you and friends within ${BALM.reach} tiles for ${BALM.heals} on use.`),
  acorn_rattle: charm(1, 'Attached ability: +20% grudge. Turned over: −20%.'),
  bluebell: charm(1, 'You: +20% grudge from everything you do. Turned over: −20%.'),
  cloth_heart: heart(20), quilted_heart: heart(40), gem_heart: heart(60),
  // Bosses
  golden_thimble: opens('the Seamantis', 'Your map shows where she is.'), waking_coal: opens('the Wartlock', 'Your map shows where it is.'), sky_bell: opens('the Bellwether', 'Your map shows where it is.'),
  needle: { is: 'Tool', does: ['Sews patches onto your patchwork, a magic cloth that copies what you wear. Open it in your bag.', 'You keep it.'] },
  living_thread: partOf('the Seamantis'), ember: partOf('the Wartlock'), storm_pearl: partOf('the Bellwether'),
  // Tools
  chest_key: { is: 'Key', does: ['Opens the chest in the Mushroom Hollow.'] },
  workbench: { is: 'Tool', does: ['Place it and use it to craft everything you have a recipe for.'] },
  builders_wand: { is: 'Tool', does: ['Builds walls, floors, doors and storage chests from branches.', 'Walls and doors keep enemies away from your plants.'] },
  spark: { is: 'Keepsake', does: ['From beating the Wartlock. It does nothing.'] },
  pick_stone: { is: 'Tool', does: ['Breaks rocks for stone, amber and silver. Hold, and let go when the ring reaches the gold.'] },
  pick_amber: { is: 'Tool', does: ['Breaks rocks with fewer blows, leaves more time for a perfect one, and finds rare gems more often.'] },
  pick_silver: { is: 'Tool', does: ['The best pickaxe: the fewest blows, the most time for a perfect one, and the most rare gems.'] },
  // The garden
  planter: { is: 'For the garden', does: ['Holds one plant of any kind. Enemies leave it alone.'] },
  garden_plot: { is: 'For the garden', does: ['Holds 4 plants.', 'Water or pick all 4 at once.'] },
  pail: { is: 'For the garden', does: [`Fill it at any water. It holds ${PAIL.pours} pours.`, `A watered plant grows ${percent(WATER.quicker)} faster for ${Math.round(WATER.lasts / 60_000)} min. Each watering adds as much again, up to ${1 + WATER.quicker * WATER.most} times as fast.`] },
  dewberry_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  bellsquash_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  moonmorel_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  cloudberry_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  dewberry: from('Grows wild in the forest, and in planters.'), bellsquash: from('Grows wild beside the forest’s paths, and in planters.'),
  moonmorel: from('Grows wild in the Mushroom Hollow, and in planters.'), cloudberry: from('Grows wild on the mountain, and in planters.'),
  // Materials: only where to get more. What people make from them is added by itself, see usesOf in stats.ts.
  gem_seed: { is: 'Seed', does: ['Grows in the grass or in a planter. It lies in the forest.'] }, glow_gem: from('Plant gem seeds and pick what grows.'), branch: from('Lies under the trees in the forest.'), stone: from('From rocks, and on the ground in the forest.'), glowcap: from('Grows in the Mushroom Hollow.'),
  thistle_tuft: from('From imps and thistle cubs.'), golden_acorn: from('Rare, in the forest. The crow by the gardens trades a hint for it.'), rose_truffle: from('Rare, in the Mushroom Hollow. The crow by the cairns trades a hint for it.'),
  reed: from('Grows along the water in the forest.'), amber: from('From amber rocks, and at the foot of oaks in the forest.'), moon_moss: from('Grows in the Mushroom Hollow.'),
  edelweiss: from('Grows on the mountain.'), ice_shard: from('Lies on the mountain.'),
  soft_fur: drops('cub'), beeswax: drops('hive'), wobble_stone: drops('totter'), whirl_feather: drops('whirl'), bell_petal: drops('bellstilt'),
  cloud_wool: drops('fleecer', ' on the mountain'), horn_chip: drops('oompaw', ' on the mountain'), dawnsilver: from('From silver rocks on the mountain.'),
  star_iron: from('Rare, in plain rocks.'), black_opal: from('Extremely rare, in plain rocks.'), blue_amber: from('Rare, in amber rocks.'), sunstone: from('Extremely rare, in amber rocks.'), moonstone: from('Rare, in silver rocks.'), star_sapphire: from('Extremely rare, in silver rocks.'),
  iron_nugget: drops('moletain', ' on the mountain'),
};
