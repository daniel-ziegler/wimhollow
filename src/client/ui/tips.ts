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
import { BOMB, BURRS, CHAIN, CUT, FLYING, KNIVES } from '../../rules/features/offhands';
import { RIFT } from '../../rules/features/greatsword';
import { STORM } from '../../rules/features/storm-staff';
import { FEATHERS, TOLL } from '../../rules/features/tiers';
import { HURL } from '../../rules/features/hurl';
import type { ItemId } from '../../rules/items';
import { PAIL, WATER } from '../../rules/crops';
import { IMP_KINDS, type ImpKind } from '../../rules/features/kinds';
import { TRAIL } from '../../rules/features/boots';
import { FIRE, LIFE, LIGHTNING } from '../../rules/features/elements';
import { BORROW } from '../../rules/features/buckle';
import { BALM } from '../../rules/features/healing';
import { MOMENT } from '../../rules/features/between';
import { PIECES, PRICE, REACH, roomOf, type Change } from '../../rules/patchwork';
import { aside, row } from './rows';
import { percent, seconds } from './stats';

/** about: for a patch, what it does in a sentence or two. Its `does` are lines from rows.ts. */
export interface TipText { is?: string; about?: string; does: readonly string[] }

const pockets = (n: number) => (n ? `${n} ${n === 1 ? 'pocket' : 'pockets'}` : 'no pocket');
const patch = (is: string) => (item: ItemId, about: string, ...does: string[]): TipText => ({ is: `${is} · ${pockets(roomOf(item))}`, about, does });
const charm = patch('Charm'), bug = patch('Bug'), area = patch('Area'), joins = patch('Connector');
const signed = (n: number) => `${n > 0 ? '+' : '−'}${percent(Math.abs(n))}`, BOTH = 'damage and healing';
/** What one patch changes, from the rules. */
const sewn = (item: ItemId): Partial<{ pull: Change; free: Change; push: Change; spread: number; near: number; least: number; change: Change }> => (PIECES[item]!.sewn ?? {}) as object;
const front = (text: string) => row('gains', 'Bonus', text), COST = `main hand ${signed(PRICE.stronger)} damage, other gear ${signed(PRICE.wait - 1)} cooldown`, often = aside(`This can happen once every ${MOMENT.every / 1000} seconds.`);
const heart = (item: ItemId): TipText => ({ is: 'Heart · 1 pocket', about: 'Gives you more health. Hearts close together give less, so spread them out.', does: [row('gains', 'You', `+${sewn(item).spread} health`), row('pays', `Each heart within ${REACH} squares`, `−${sewn(item).near} health`)] });
const opens = (boss: string, where?: string): TipText => ({ is: 'Opens a boss', does: [`Wakes ${boss}.`, ...(where ? [where] : []), 'You keep it.'] });
const partOf = (boss: string): TipText => ({ is: 'Boss part', does: [`From ${boss}.`] });
const from = (where: string): TipText => ({ is: 'Material', does: [where] });
/** What enemies drop, by the names that the raid's list has for them too. */
const drops = (kind: ImpKind, where = ''): TipText => from(`From ${IMP_KINDS[kind].many}${where}.`);

/** What a charm changes, with one of whatever it counts beside it: "+20%". */
const by = (item: ItemId, what: 'stronger' | 'quicker' | 'bigger') => { const much = (PIECES[item]!.change!({ empty: 1, charms: 1 }) as Change)[what] ?? 0; return `${much < 0 ? '−' : '+'}${percent(Math.abs(much))}`; };

/** What fire and lightning do to the other pieces. */
const hurts = () => `Attached boots deal ${TRAIL.damage} damage.`;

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
  thistle_dagger: { does: [`Stab in front of you for ${CUT.damage} damage. For ${seconds(CUT.lasts)}, enemies you stabbed take ${percent(CUT.more)} more damage from your main hand.`] },
  thistle_burrs: { does: [`Throw burrs at up to ${BURRS.most} enemies in front of you: ${BURRS.damage} damage, and ${BURRS.each} burrs stick to each for ${seconds(BURRS.lasts)}.`, `Each hit of your main hand pops one burr, which deals that hit's damage again.`] },
  thistle_bomb: { does: [`Put a bomb in front of you. It bursts after ${seconds(BOMB.lasts)} for ${BOMB.damage} damage to every enemy within ${BOMB.wide} tiles.`, `Hit it with your main hand and it flies up to ${BOMB.flies} tiles, bursts at the first enemy, and deals ${percent(BOMB.part)} of your hit's damage on top.`] },
  silver_knives: { does: [`Throw a knife for ${KNIVES.damage} damage. You have ${KNIVES.most}.`, `For every ${KNIVES.refill} damage your main hand deals, you get one back. Only the first enemy of each swing counts.`] },
  silver_flying_dagger: { does: [`A dagger flies beside you for ${seconds(FLYING.lasts)}. Each time a swing of your main hand hits, it stabs that enemy for ${percent(FLYING.part)} of the hit's damage.`] },
  silver_chain: { does: [`Chain up to ${CHAIN.most} enemies together for ${seconds(CHAIN.lasts)}. When your main hand hits one, the others take ${percent(CHAIN.part)} of the damage.`, `An enemy chained alone takes ${percent(CHAIN.alone)} more damage from your main hand.`] },
  willow_bow: { does: ['For fighting from afar: two quick shots, then a longer draw that looses three arrows in a fan.', 'You walk much slower while you shoot. An arrow stays in the first enemy it hits, or in the ground.'] },
  // Boots
  leather_boots: { does: ['For getting away: a quick dash.'] },
  clover_boots: { does: ['For healing while you move: a dash that ends in a burst for everyone near you.', 'They bring luck: rare finds are more likely when you mine.'] },
  // Pendants. What they do to other pieces stands here, and never on those pieces.
  fire_pendant: { does: ['For more damage: throws a ball of fire.', `An attached main hand burns enemies for ${percent(FIRE.part)} more damage. The last hit of its combo deals ${FIRE.third} more and sends fire along the ground.`, hurts()] },
  lightning_pendant: { does: ['For groups: throws lightning that jumps on.', `An attached main hand also hits ${LIGHTNING.jumps} more enemies for ${percent(LIGHTNING.part)} of the damage. The last hit of its combo deals ${LIGHTNING.bolt} more and stuns for ${seconds(LIGHTNING.stun)}.`, hurts()] },
  life_pendant: { does: ['For healing: heals the most wounded friend in range, or you. Point at someone to heal them first.', `An attached main hand steals life: it heals you for ${percent(LIFE.steal.part)} of its damage, up to ${LIFE.steal.most} a second.`, `Attached boots deal ${TRAIL.damage} damage.`] },
  // Connectors
  buckle: joins('buckle', 'Joins two of your main hand, off-hand and boots.', front(`each one ends with a small move of the other, once every ${seconds(BORROW)}`)),
  forked_twig: joins('forked_twig', 'Carries the bonus of the patch that points at it on to two pieces of gear, at full strength.'),
  root_knot: joins('root_knot', 'Makes room on the gear in front of it.', front(`room for ${PIECES.root_knot!.room} more patches`)),
  raindrop: joins('raindrop', 'Does the same as the charm behind it, for the gear in front of the drop. A penalty counts again too.'),
  twine: joins('twine', 'Carries the bonus of the patch that points at it on to the gear at its other end.'),
  // Charms, bugs and areas. What one does to a certain piece is said by board-text.ts, once it is on the patchwork.
  bramble_thorn: charm('bramble_thorn', 'Makes the gear in front of it hit harder. Its left side is sharp, so leave that empty.', front(`${signed(sewn('bramble_thorn').push!.stronger!)} ${BOTH}`), row('pays', 'Sharp left side', `${COST}, and a patch stops working`)),
  quick_feather: charm('quick_feather', 'Makes the gear in front of it faster. The gear at its back gets worse for it.', front(`${signed(sewn('quick_feather').pull!.quicker!)} speed`), row('pays', 'Penalty', COST), aside(`Nothing at the back: ${signed(sewn('quick_feather').free!.quicker!)}, no penalty`)),
  puffcap: charm('puffcap', 'Gives gear more range. It has two arrows, so it can help two pieces.', front(`${by('puffcap', 'bigger')} range, on both arrows`)),
  twin_cherry: charm('twin_cherry', 'The gear in front of it does its thing twice. The gear at its back gets worse for it.', front(`happens twice, the second at half strength`), row('pays', 'Penalty', COST), aside('Nothing at the back: no effect')),
  grumpy_stone: charm('grumpy_stone', 'Makes the gear in front of it much stronger, but slower.', front(`${by('grumpy_stone', 'stronger')} ${BOTH}`), row('pays', 'Penalty', `${by('grumpy_stone', 'quicker')} speed for the same gear`)),
  magpie_nest: charm('magpie_nest', 'Collects patches: the more of them touch the nest, the stronger the gear in front of it.', front(`${by('magpie_nest', 'stronger')} ${BOTH} and range for each patch that touches it, except hearts`)),
  ladybird: bug('ladybird', 'Makes the gear at both of its ends a little stronger.', front(`${by('ladybird', 'stronger')} ${BOTH}, front and back`)),
  shy_snail: bug('shy_snail', 'Makes the gear in front of it stronger. It likes to be alone: more empty pockets beside it are better.', front(`${by('shy_snail', 'stronger')} ${BOTH} for each empty pocket beside it`)),
  queen_bee: bug('queen_bee', `Lies between two pieces of gear. When you use the one at its back, the one in front is ready again ${MOMENT.sooner / 1000} second sooner. Say you dash, and then your pendant is ready sooner.`, often),
  firefly: bug('firefly', `Lies between two pieces of gear. When you use the one at its back, the one in front does ${percent(MOMENT.stronger - 1)} more damage the next time. Say you dash, and then your sword hits harder.`, often),
  balm_leaf: charm('balm_leaf', `Lies between two pieces of gear. When you use the one at its back, the one in front also heals ${BALM.heals} the next time. Say you block, and then your next combo heals.`, often),
  acorn_rattle: charm('acorn_rattle', 'Enemies go for you more because of the gear in front of it. Turned over, they go for you less.', front('+20% grudge. Turned over: −20%')),
  bluebell: charm('bluebell', 'Enemies go for you more, whatever you use. Turned over, they go for you less.', row('gains', 'You', '+20% grudge. Turned over: −20%')),
  beehive: area('beehive', 'Makes bugs near it twice as good. Bugs are the Ladybird, Firefly, Queen Bee and Shy Snail. Without a bug close by, it does nothing.', row('gains', `Bugs within ${REACH} squares`, 'bonus doubled')),
  hot_coal: area('hot_coal', 'Makes all gear near it stronger. It is too hot for other patches: those right beside it stop working.', row('gains', `Gear within ${REACH} squares`, `${signed(sewn('hot_coal').change!.stronger!)} ${BOTH}`), row('pays', 'Patches that touch it', 'stop working')),
  cloth_heart: heart('cloth_heart'), quilted_heart: heart('quilted_heart'), gem_heart: heart('gem_heart'),
  // Bosses
  golden_thimble: opens('the Seamantis', 'Your map shows where she is once you have found her.'), waking_coal: opens('the Wartlock', 'Your map shows where it is once you have found it.'), sky_bell: opens('the Bellwether', 'Your map shows where it is once you have found it.'),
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
  axe_stone: { is: 'Tool', does: ['Cuts green trees and birches. Press when the light is on the gold.'] },
  axe_amber: { is: 'Tool', does: ['Cuts purple trees too, and all of them with fewer blows. It leaves more time for a perfect one. Each blow shakes something rare loose more often.'] },
  axe_silver: { is: 'Tool', does: ['Cuts every tree, the giant ones too. A perfect blow strikes twice, and rare finds are most likely.'] },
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
  gem_seed: { is: 'Seed', does: ['Grows in the grass or in a planter. It lies in the forest.'] }, glow_gem: from('Plant gem seeds and pick what grows.'), branch: from('Lies under the trees in the forest, and comes from every tree you cut.'), stone: from('From rocks, and beside water in the forest.'), glowcap: from('Grows in the Mushroom Hollow.'),
  thistle_tuft: from('From imps and thistle cubs.'), golden_acorn: from('Rare, in the forest. The crow by the gardens trades a hint for it.'), rose_truffle: from('Rare, in the Mushroom Hollow. The crow by the cairns trades a hint for it.'),
  reed: from('Grows along the water in the forest.'), amber: from('From amber rocks, a bit further out in the forest. Any pickaxe breaks them.'), moon_moss: from('Grows in the Mushroom Hollow.'),
  edelweiss: from('Grows on the mountain.'), ice_shard: from('Lies on the mountain.'),
  soft_fur: drops('cub'), beeswax: drops('hive'), wobble_stone: drops('totter'), whirl_feather: drops('whirl'), bell_petal: drops('bellstilt'),
  cloud_wool: drops('fleecer', ' on the mountain'), horn_chip: drops('oompaw', ' on the mountain'), dawnsilver: from('From silver rocks on the mountain.'),
  star_iron: from('Rare, in plain rocks.'), black_opal: from('Extremely rare, in plain rocks.'), blue_amber: from('Rare, in amber rocks.'), sunstone: from('Extremely rare, in amber rocks.'), moonstone: from('Rare, in silver rocks.'), star_sapphire: from('Extremely rare, in silver rocks.'),
  iron_nugget: drops('moletain', ' on the mountain'),
  birch_wood: from('From green trees and birches. Any axe cuts them.'), oak_wood: from('From the purple trees of the Mushroom Hollow. It takes an Amber Axe.'), redwood: from('From giant trees. It takes a Silver Axe.'),
  bark_curl: from('Uncommon, out of green trees and birches.'), owl_feather: from('Rare, out of green trees and birches.'), blue_egg: from('Very rare, out of green trees and birches.'), golden_leaf: from('Extremely rare, out of green trees and birches.'),
  big_acorn: from('Uncommon, out of purple trees.'), curly_wood: from('Rare, out of purple trees.'), glow_mushroom: from('Very rare, out of purple trees.'), silver_acorn: from('Extremely rare, out of purple trees.'),
  red_cone: from('Uncommon, out of giant trees.'), red_resin: from('Rare, out of giant trees.'), ember_feather: from('Very rare, out of giant trees.'), glowing_heartwood: from('Extremely rare, out of giant trees.'),
};
