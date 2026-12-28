// What the tooltip of each item says, in worlds with gear. Everyone reads these, so they are the one place where an item is explained.
//
// How to write one:
// - `is`: what kind of thing it is, and what it takes: "Charm · 1 pocket". What people wear gets its slot and button by itself.
// - The numbers of what people wear, and of seeds, come from the rules by themselves (stats.ts), as a table. Don't write them here again. Another number that belongs in a sentence is read from the rules too.
// - `does`: at most three lines, the most important first. Each says exactly what happens, with its number: "+40% Grudge", never "enemies go for you more".
// - Always the same words: health, damage, healing, Speed, range, Grudge. Where something lies is said by the arrow on the patch and never by a side: "Point it at your main hand", "Gear at its red arrow". No "in front", "behind", "back" or "attached". Seconds as "4 s". No "you can", no "allows", no story, and nothing vague such as "much" or "a little" where there is a number.
// - The game's own words are in words.ts, with a capital letter. They are underlined and explained by themselves, so don't explain them here.
// - An item says only what it does by itself. What another item does to it stands on that other item: "with a pendant" is never on a weapon.
// - What a player sees anyway, or finds out by using it once, stays out. If three lines aren't enough, the item is too complicated: make it simpler.
import { aidBy, AIDS, HELPING, weakerOf } from '../../rules/helping';
import { ENERGIES, ENERGY_PATCHES, RELEASES, SPIRIT, type Energy } from '../../rules/spirit';
import { foodSays } from '../../rules/food';
import { moveIn, SHELTER, WEAPONS } from '../../rules/features/combat';
import { FAN, KNIVES } from '../../rules/features/offhands';
import { RIFT } from '../../rules/features/greatsword';
import { RUSH, stabsOf } from '../../rules/features/spear';
import { STORM } from '../../rules/features/storm-staff';
import { FEATHER, TOLL } from '../../rules/features/tiers';
import { SPIN, spinning } from '../../rules/features/twirl';
import type { ItemId } from '../../rules/items';
import { DISH_IDS, dishSays, type DishId } from '../../rules/dishes';
import { PAIL, WATER } from '../../rules/crops';
import { IMP_KINDS, type ImpKind } from '../../rules/features/kinds';
import { TRAIL } from '../../rules/features/boots';
import { FIRE, LIFE, LIGHTNING, THROW, TWICE } from '../../rules/features/elements';
import { BORROW } from '../../rules/features/buckle';
import { BALM, SICKLE, STAFF, WAVES_OF_LIGHT } from '../../rules/features/healing';
import { MOMENT } from '../../rules/features/between';
import { FINALE } from '../../rules/features/finale';
import { KEEN } from '../../rules/features/keen';
import { CHAIN, KINDS, PIECES, PRICE, REACH, roomOf, zoneOf, type Change, type Element } from '../../rules/patchwork';
import { ELEMENTALS, SHADOWS } from '../../rules/elementals';
import { elementText } from './element-text';
import { BETTER as WOOD_FINDS, AXES } from '../../rules/chopping';
import { BETTER as ROCK_FINDS, PICKS } from '../../rules/mining';
import { GUARD, THROW as FLIES } from '../../rules/features/shield';
import { KIND_NAMES, whereIn } from './kind-text';
import { aside, onTrigger, row } from './rows';
import { percent, seconds } from './stats';

/** about: for a patch whose lines don't say it all, a short sentence before them. Its `does` are lines from rows.ts. */
export interface TipText { is?: string; about?: string; does: readonly string[] }

const pockets = (n: number) => (n ? `${n} ${n === 1 ? 'pocket' : 'pockets'}` : 'no pocket');
/** What kind of patch it is stands first: "Bug · 1 pocket", "Bird · Chain starter · 1 pocket". */
const patch = (is: string) => (item: ItemId, about: string, ...does: string[]): TipText => { const kind = KINDS[item]; return { is: `${[...(kind ? [KIND_NAMES[kind]] : []), ...(kind && is === 'Charm' ? [] : [is]), pockets(roomOf(item))].join(' · ')}`, about, does }; };
const charm = patch('Charm'), starter = patch('Chain starter'), chained = patch('Chain'), area = patch('Area'), joins = patch('Connector');
/** What connectors for spirit energy do, in any shape. */
const BEADS = 'Passes spirit energy on from your pendant to every patch and connector that touches it. It does nothing else.';
const holds = (kind: Energy, how: string, shift: string): TipText => ({ does: [`Holds ${ENERGIES[kind].name}, for right clicks, for Shift and for patches that draw on it. ${how}`, `${RELEASES[kind].name}: ${shift}. Cooldown ${seconds(RELEASES[kind].wait)}.`] });
/** hits: what it does without the newer gear, where only three of them are. */
const turner = (e: Element, hits?: string): TipText => ({ is: `Element · ${pockets(roomOf(`${e}_patch`))}`, get does() { return [row('gains', 'Point it at gear or a patch', `turns into ${ELEMENTALS[e].name}`), ...(hits && !SPIRIT.on ? [hits] : [elementText(e).join(' ')])]; } });
const bender = (item: ItemId, ...does: string[]): TipText => ({ is: `Charm · ${pockets(roomOf(item))}`, does });
const signed = (n: number) => `${n > 0 ? '+' : '−'}${percent(Math.abs(n))}`, BOTH = 'damage and healing';
/** What one patch changes, from the rules. */
const sewn = (item: ItemId): Partial<{ pull: Change; free: Change; push: Change; spread: number; near: number; least: number; change: Change }> => (PIECES[item]!.sewn ?? {}) as object;
/** The gear that the yellow arrow points at, and what a patch does to it. */
const front = (text: string) => row('gains', 'Point it at gear', text), back = (text: string) => row('pays', 'Gear at its red arrow', text);
const COST = `main hand ${signed(PRICE.stronger)} damage, other gear ${signed(PRICE.wait - 1)} cooldown`, often = aside(`At most once every ${MOMENT.every / 1000} s.`);
/** What it gives to each piece in its area, and where that is. */
const gives = (item: ItemId) => sewn(item).change!, where = (item: ItemId) => whereIn(zoneOf(item)!), counting = (item: ItemId) => PIECES[item]!.change!({ empty: 0, charms: 0, seen: 1 }) as Change;
const heart = (item: ItemId): TipText => ({ is: 'Heart · 1 pocket', does: [row('gains', 'You', `+${sewn(item).spread} health`), row('pays', `Each heart within ${REACH} squares`, `−${sewn(item).near} health, but it always gives at least ${sewn(item).least}`)] });
const opens = (boss: string, where?: string): TipText => ({ is: 'Opens a boss', does: [`Wakes ${boss}.`, ...(where ? [where] : []), 'You keep it.'] });
const partOf = (boss: string): TipText => ({ is: 'Boss part', does: [`From ${boss}.`] });
const from = (where: string): TipText => ({ is: 'Material', does: [where] });
/** What enemies drop, by the names that the raid's list has for them too. */
const drops = (kind: ImpKind, where = ''): TipText => from(`From ${IMP_KINDS[kind].many}${where}.`);
const rares = (kind: ImpKind, where = ''): TipText => from(`Rare, from Elite and Champion ${IMP_KINDS[kind].many}${where}.`);

/** What a charm changes, with one of whatever it counts beside it: "+20%". */
const by = (item: ItemId, what: 'stronger' | 'quicker' | 'bigger') => { const much = (PIECES[item]!.change!({ empty: 1, charms: 1 }) as Change)[what] ?? 0; return `${much < 0 ? '−' : '+'}${percent(Math.abs(much))}`; };

const starts = (when: string) => row('sets', when, 'triggers the patch it points at'), once = (ms: number) => aside(`At most once every ${seconds(ms)}.`), REST = 'the rest of the chain gets';
const keen = (item: ItemId) => PIECES[item]!.change!({ empty: 0, charms: 0 }) as Change;
const barrel = (over = false) => PIECES.rain_barrel!.change!({ empty: 0, charms: 0, over }) as Change;
/** For one tag. */
const each = (item: ItemId) => PIECES[item]!.change!({ empty: 0, charms: 0, tags: { fire: 1, lightning: 1, life: 1, wind: 1, shadow: 1, radiance: 1 } }) as Change;
const GRUDGES = (PIECES.acorn_rattle!.change!({ empty: 0, charms: 0 }) as Change).grudge!;

/** What fire and lightning do to the other pieces. */
const hurts = () => `Boots it points at deal ${TRAIL.damage} damage.`;
/** What a better tool does next to the first one. */
const pick = (id: 'pick_amber' | 'pick_silver') => `${percent(1 - PICKS[id].blows / PICKS.pick_stone.blows)} fewer blows than the Stone Pickaxe, and ${percent(PICKS[id].steady - 1)} more time for a perfect one. Rare finds are ${ROCK_FINDS.rare.pick[id]} times as likely.`;
const axe = (id: 'axe_amber' | 'axe_silver') => `Each blow cuts ${percent(AXES[id].bite - 1)} deeper than the Stone Axe, with ${percent(AXES[id].steady - 1)} more time for a perfect one. Rare finds are ${WOOD_FINDS.rare.axe[id]} times as likely.`;

/** What something that people craft is good for, or how it plays, in one plain line. For where someone picks what to craft. The tooltips leave it out, so that they stay short. */
export const GOOD_FOR: { readonly [I in ItemId]?: string } = {
  fire_patch: 'Damage that goes on after the hit.', lightning_patch: 'Groups that stand close together.', life_patch: 'Staying alive while you attack.', wind_patch: 'Making other elements stronger.', shadow_patch: 'Groups, the longer a fight lasts.', radiance_patch: 'Big groups.',
  friendship_braid: 'Two elements that help each other, such as Wind and Fire.', acorn_cup: 'Long fights with strong enemies.', honey_drop: 'Healing friends while you attack.', tinderbox: 'Fast hits on one enemy.', night_owl: 'Long fights with one strong enemy.',
  yellow_pendant: 'Using small things again and again.', blue_pendant: 'Using big things one right after another.',
  fireball_patch: 'Groups, from a distance.', bolt_patch: 'Enemies that are far apart.', healing_patch: 'Healing without a button.', knife_patch: 'Lots of hits, so point an element at it.',
  thorn_sword: 'Fast, for fighting one or two enemies up close.', greatsword: 'Slow and strong, for groups.', harvest_sickle: 'Enemies all around you, or healing friends beside you with a Life Patch.', acorn_maul: 'Slow, for hitting many enemies at once.', willow_bow: 'Damage from a safe distance.', bloom_staff: 'One enemy from a safe distance, or healing one friend with a Life Patch.',
  moonsliver: 'Fast, and its last stab also reaches enemies further away.', frostfang: 'Very strong hits up close, and a spin for when they are all around you.', bellringer: 'Slow, for hitting and stunning whole groups.', ramhorn_bow: 'Damage from far away, best when enemies stand in a line.', cloud_staff: 'Many enemies in a line, or healing friends with the same wave with a Life Patch.', edelweiss_spear: 'Keeping enemies at the tip, two steps away from you, and dashing through groups.', storm_staff: 'Groups up close, and a magic bolt from afar that each element changes.',
  acorn_shield: 'Protecting friends: enemies attack you, and you block.', silver_shield: 'Protecting friends, and hitting enemies further away.',
  silver_knives: 'Damage from a few steps away, in turns with your main hand.', wooden_quiver: 'Every bow needs one.',
  leather_boots: 'Getting out of the way.', clover_boots: 'Getting around faster, and luck for mining and woodcutting.',
  fire_pendant: 'More damage to one enemy.', lightning_pendant: 'Damage to groups.', life_pendant: 'Healing yourself or a friend in a fight.',
  buckle: 'Getting two moves out of one button.', forked_twig: 'Sharing one strong patch between two pieces of gear.', raindrop: 'Using a strong charm twice.', glass_bead: 'More patches that use energy than fit around your pendant.', bead_string: 'Energy for the other side of your patchwork.', bead_corner: 'Energy around a corner.',
  bramble_thorn: 'The most damage for one pocket, if nothing is at its red arrow.', quick_feather: 'Making your favorite gear faster at the cost of another piece.', puffcap: 'Hitting or healing more at once.', twin_cherry: 'Pendants and other strong single uses.', grumpy_stone: 'Heavy hits that don’t need to be fast.', magpie_nest: 'Patchworks full of patches.',
  ladybird: 'A small bonus for two pieces, with no penalty.', shy_snail: 'Patchworks with empty pockets.', queen_bee: 'Using long cooldowns more often.', firefly: 'Using your gear in turns.', balm_leaf: 'Healing without a healing weapon.',
  acorn_rattle: 'Tanks. Turned over, for healers and fighters whom enemies should leave alone.', bluebell: 'Tanks and anyone who fights close to friends.', beehive: 'Patchworks with several bugs.', sun_button: 'Making everything that one piece of gear or one patch does stronger, with no penalty.', sunflower: 'Gear and strong patches close together.', hot_coal: 'Several pieces of gear close together.',
  woodpecker: 'Starting chains with fast weapons.', crow_feather: 'Starting chains in fights with many small enemies.', hedgehog: 'Tanks who start chains.', slingshot: 'Using your gear without pressing a button.', firecracker: 'Enemies all around you.', echo_shell: 'Chains with weapons that hit hard.', domino: 'Setting off several patches at once.', snowball: 'Long chains, near their start.', jam_jar: 'Chains that begin often, for one strong burst.',
  rain_barrel: 'Saving up for many patches at once. Turned over, for small ones again and again.', swallow: 'Dashing into a fight.', helping_hand: 'Helping friends without giving up on fighting.', full_moon: 'Fighting with your weapon, and saving your energy.', blood_thistle: 'Long chains, if something heals you.', kettle_drum: 'Pressing Shift in the middle of a crowd.',
  mosquito: 'Staying alive while you attack.', stag_beetle: 'Finishing big enemies and bosses sooner.', lucky_penny: 'Heavy hits.', spinning_top: 'Weapons whose last hit is the best one.', grasshopper: 'Dashing in and out of a fight.', hand_mirror: 'Fighting in the middle of a crowd.', prize_pumpkin: 'Few, heavy hits that reach far.', dragonfly: 'Making two pieces of gear faster, with no penalty.', pocket_watch: 'Using your right click, boots and pendant more often.',
  frog: 'Patchworks with a row of bugs.', pinwheel: 'Gear that lies in one line.', fairy_ring: 'Strong patches that lie in a ring.', garden_gnome: 'Surviving more hits, with plants close together.', bird_bath: 'Patchworks with several birds.',
  candle: 'Patchworks full of Fire.', storm_kite: 'Patchworks full of Lightning.', seedling: 'Patchworks full of Life.', rainbow_ribbon: 'Getting to the next bonus of several Tags.',
  cloth_heart: 'Surviving more hits.', quilted_heart: 'Surviving more hits.', gem_heart: 'Surviving more hits.',
  planter: 'Growing a single plant.', garden_plot: 'Growing a lot with less watering.', cooking_fire: 'Turning crops into food that heals more.', stone_wall: 'A yard of your own.', lantern: 'Light around your home.', chopping_table: 'Star berry salads, without a fire.', pail: 'Faster harvests.', pick_stone: 'Your first pickaxe.', pick_amber: 'Faster mining.', pick_silver: 'The fastest mining, and rare gems.', axe_stone: 'Your first axe.', axe_amber: 'Purple wood.', axe_silver: 'Birch wood from the Birch Grove.',
  branch: 'When you have logs and no branches.', workbench: 'You need it for almost every recipe.', storage_chest: 'Making room in your bag.', builders_wand: 'Building a base.',
};

/** What a shield does in either hand. */
const BLOCKS = ['Hold right click to keep it up. Raising it Taunts.', `Raised less than ${seconds(GUARD.clean)} before a hit, it makes a Perfect Block.`];
export const TIPS: Readonly<Record<ItemId, TipText>> = {
  // Main hand. Their numbers are in stats.ts.
  thorn_sword: { does: ['Combo of 3: two quick slashes, then a heavy one.', 'Slow clicks repeat the first slash.'] },
  bloom_staff: { does: ['The beam is on for as long as you hold the button.', 'Combo of 3 pulses that damage the enemy you aim at.', `Heals only with a Life Patch pointing at it: then the pulses heal the friend you aim at, and the third raises that friend’s damage. Aimed at nobody, it heals you for ${percent(STAFF.self)} of that.`] },
  greatsword: { does: ['Combo of 3: two wide cuts, then one all around you.', `Right click: wooden spikes up to ${RIFT.far} tiles ahead deal ${WEAPONS.greatsword.special.damage} damage and Stun for ${seconds(RIFT.stuns)}. Cooldown ${seconds(RIFT.wait)}.`] },
  harvest_sickle: { does: ['Combo of 5: three slashes, then two hits all around you.', `Heals only with a Life Patch pointing at it: if the last one hits, it heals you and a friend within ${SICKLE.reach} tiles, and raises that friend’s damage.`] },
  acorn_maul: { does: ['Combo of 2 slow blows. Each hits every enemy in a circle in front of you.'] },
  // The second tier
  moonsliver: { does: ['Combo of 5: a stab, three quick cuts and a deep stab.', `The last stab sends a lance of light ${FEATHER.far} tiles ahead. It deals ${percent(FEATHER.part)} of its damage to enemies it missed.`] },
  frostfang: { does: ['Combo of 4: a cut from each side, a wide cut nearly all around you, then a smash.', `Right click: spin for ${seconds(spinning().for)} while you walk. ${SPIN.turns} turns, each deals ${WEAPONS.frostfang.special.damage} damage to everyone around you. Attack speed adds turns. Cooldown ${seconds(SPIN.wait)}.`] },
  bellringer: { does: ['Combo of 3 slow blows: a wide swing from each side, then one far ahead.', `The last blow sends out a ring that reaches ${TOLL.far} tiles and Stuns for ${seconds(TOLL.stuns)}. It deals ${percent(TOLL.part)} of its damage to enemies the blow missed.`] },
  ramhorn_bow: { does: ['Combo of 3: one arrow, two side by side, then one that flies further and goes through every enemy.', 'You walk at less than half your pace while you shoot.'] },
  cloud_staff: { does: ['Combo of 2: a wave of light, then a larger one. Each damages every enemy in its way.', `Heals only with a Life Patch pointing at it: then the waves heal every friend they meet, and the larger one raises their damage. A wave that hits an enemy heals you for ${WAVES_OF_LIGHT[0].back}, the larger one for ${WAVES_OF_LIGHT[1].back}.`] },
  edelweiss_spear: { does: ['Combo of 4 stabs. The third reaches further, and the last is the strongest.', `Right click: hold to charge for up to ${seconds(RUSH.held[1])}, then let go to dash into an enemy and stab 3 times for ${stabsOf(3).map(m => moveIn('edelweiss_spear', m).damage).join(', ')} damage. The dash ends with the first stab. Let go early for a shorter dash with 1 or 2. Cooldown ${seconds(RUSH.wait)}.`, `The outer ${percent(1 - WEAPONS.edelweiss_spear.tip.from)} of its range deals ${percent(WEAPONS.edelweiss_spear.tip.harder - 1)} more damage.`] },
  storm_staff: { does: [`Combo of 5: a slice, a slash forward, then three hits all around you: a twirl overhead, a spin with your whole body, and one long sweep that reaches furthest.`, `Right click: a magic bolt for ${STORM.quick} damage that flies ${STORM.reach} tiles. Held for up to ${seconds(STORM.full)}, it deals up to ${STORM.damage[1]}. Cooldown ${seconds(STORM.wait)}.`, `An element changes the bolt. Fire: slow, and bursts. Lightning: jumps to up to ${STORM.jumps} more enemies. Life: seeks an enemy, then heals whoever needs it most. Wind: a wide gust through everyone. Shadow: drags enemies together. Radiance: splits into more bolts.`] },
  // Off-hand
  silver_shield: { does: [`Combo of 3: two slashes with its rim, then a throw. It flies up to ${FLIES.far} tiles, hits every enemy in its way, and hits again on its way back for ${percent(FLIES.back)} of the damage.`, 'You can’t block or attack until it is back.', ...BLOCKS, 'Attack right after a Perfect Block, and you throw at once.'] },
  /** With the newer kind of gear it is a weapon. */
  get acorn_shield() { return SPIRIT.on ? { does: ['Combo of 3: two slashes with its rim, then a bash.', ...BLOCKS, 'Attack right after a Perfect Block, and you bash at once.'] } : { does: BLOCKS }; },
  silver_knives: { does: [`Throws a knife: ${KNIVES.damage} damage to the first enemy it hits. You carry ${KNIVES.most}.`, `Knives stick in the enemy. Your main hand deals ${percent(KNIVES.each)} more damage to it for each one. They come back to you after ${seconds(KNIVES.lies)}, or at once when it dies.`, `A knife that misses lies on the ground. Walk over it to pick it up, or it comes back after ${seconds(KNIVES.lies)}.`] },
  willow_bow: { does: ['Combo of 3: two quick shots, then three arrows in a fan.', 'You walk at less than half your pace while you shoot. An arrow stops at the first enemy it hits.'] },
  wooden_quiver: { does: ['Holds the arrows for any bow. They never run out.', 'No bow shoots without it.'] },
  // Boots
  leather_boots: { does: ['A dash.'] },
  clover_boots: { does: ['A dash.', `Rare finds in rocks and trees are ${ROCK_FINDS.rare.lucky} times as likely.`] },
  // Pendants. What they do to other pieces stands here, and never on those pieces.
  fire_pendant: { does: ['Throws a ball of fire.', `A main hand it points at Burns enemies for ${percent(FIRE.part)} more damage. The last hit of its Combo deals ${FIRE.third} more.`, hurts()] },
  lightning_pendant: { does: ['Throws lightning that jumps on to more enemies.', `A main hand it points at also hits ${LIGHTNING.jumps} more enemies for ${percent(LIGHTNING.part)} of the damage. The last hit of its Combo deals ${LIGHTNING.bolt} more and Stuns for ${seconds(LIGHTNING.stun)}.`, hurts()] },
  life_pendant: { does: ['Heals the friend you point at, or whoever in range has the least health left. That may be you.', `A main hand it points at has Life Steal: ${percent(LIFE.steal.part)} of its damage. A Wooden Staff, Silver Wand or Wooden Sickle it points at can heal friends.`, `Boots it points at deal ${TRAIL.damage} damage.`] },
  // Spirit energy. The numbers are in rules/spirit.ts.
  yellow_pendant: holds('yellow', 'Little of it, and it comes back fast, also in a fight.', `costs ${RELEASES.yellow.costs}. For ${seconds(RELEASES.yellow.lasts)}, your main hand is ${signed(RELEASES.yellow.quicker)} faster, and every swing that hits gives back ${RELEASES.yellow.gives}`),
  blue_pendant: holds('blue', 'A lot of it, but in a fight it comes back slowly.', `spends ${RELEASES.blue.costs}, and your next right click is ${RELEASES.blue.stronger} times as strong. With a shield, the next blow you block goes back instead`),
  // One for each element. They say what every hit with it does, so that the same goes for a weapon, a dash and a burst.
  fireball_patch: chained('fireball_patch', '', onTrigger(`throws a Fireball for ${THROW.damage} damage, and ${THROW.near} to enemies beside it. They Burn. Then it triggers the patch it points at.`), once(CHAIN.rests.casts)),
  bolt_patch: chained('bolt_patch', '', onTrigger(`strikes the nearest enemy with Lightning for ${THROW.damage} damage. It jumps to ${LIGHTNING.jumps} more for ${THROW.near}. Then it triggers the patch it points at.`), once(CHAIN.rests.casts)),
  healing_patch: chained('healing_patch', '', onTrigger(`heals whoever needs it most, you or a friend near you, for ${LIFE.heals + LIFE.health}. Then it triggers the patch it points at.`), once(CHAIN.rests.casts)),
  knife_patch: chained('knife_patch', '', onTrigger(`throws ${FAN.many} knives for ${KNIVES.damage} damage each. Then it triggers the patch it points at.`), once(CHAIN.rests.casts)),
  fire_patch: turner('fire', `Hits Burn for ${percent(FIRE.part)} more damage.`),
  lightning_patch: turner('lightning', `Hits jump to ${LIGHTNING.jumps} more enemies for ${percent(LIGHTNING.part)} of the damage.`),
  wind_patch: turner('wind'), shadow_patch: turner('shadow'), radiance_patch: turner('radiance'),
  friendship_braid: { is: `Connector · ${pockets(roomOf('friendship_braid'))}`, does: [row('gains', 'Point it at gear or a patch', 'can have a second element')] },
  acorn_cup: bender('acorn_cup', `Enemies hold ${PIECES.acorn_cup!.bends!.most} more stacks of each of your elements.`),
  honey_drop: bender('honey_drop', 'Life Spirit also heals friends close by when you hit.'),
  night_owl: bender('night_owl', `Your Shadow doesn’t tie enemies together any more. Instead, each hit in a row on one enemy does more, up to ${percent(SHADOWS.hunt.hold.deepens.part)} for each stack after ${SHADOWS.hunt.hold.deepens.hits} hits.`),
  tinderbox: bender('tinderbox', `Your Fire doesn’t burn over time any more. Instead, hits do ${percent(PIECES.tinderbox!.bends!.hold!.deepens!.part)} more for each stack of Burn.`),
  life_patch: turner('life', `Hits of a main hand give back ${percent(LIFE.steal.part)} of their damage as health. Everything else heals you and a friend for ${LIFE.health}.`),
  // Connectors
  buckle: joins('buckle', '', row('gains', 'Point both arrows at your main hand, off-hand or boots', `finishing a move with one uses the other for free, where it hit. At most once every ${seconds(BORROW)}`)),
  forked_twig: joins('forked_twig', 'Passes the patch that points at it on to 2 pieces of gear, at full strength for each.'),
  raindrop: joins('raindrop', 'Put it between a charm and gear. It repeats what the charm does, penalty included, for the gear it points at.'),
  glass_bead: joins('glass_bead', BEADS), bead_string: joins('bead_string', BEADS), bead_corner: joins('bead_corner', BEADS),
  // Charms, bugs and areas. What one does to a certain piece is said by board-text.ts, once it is on the patchwork.
  get bramble_thorn() {
    const { push } = sewn('bramble_thorn');
    if (push) return charm('bramble_thorn', '', front(`${signed(push.stronger!)} ${BOTH}`), row('pays', 'Gear at its red arrow', COST), row('pays', 'Patch at its red arrow', 'stops working'));
    const { stronger, pricks } = keen('bramble_thorn');
    return charm('bramble_thorn', '', front(`${signed(stronger!)} ${BOTH}`), row('pays', 'You', `enemies hit you ${percent(pricks!)} harder`));
  },
  quick_feather: charm('quick_feather', '', front(`${signed(sewn('quick_feather').pull!.quicker!)} Speed`), back(COST), aside(`With no gear at its red arrow: ${signed(sewn('quick_feather').free!.quicker!)} Speed, no penalty.`)),
  puffcap: charm('puffcap', '', row('gains', 'Gear at either arrow', `${by('puffcap', 'bigger')} range`)),
  twin_cherry: charm('twin_cherry', '', front(`works twice, the second time at ${percent(TWICE.part)} strength`), back(COST), aside('With no gear at its red arrow: no effect.')),
  grumpy_stone: charm('grumpy_stone', '', front(`${by('grumpy_stone', 'stronger')} ${BOTH}`), row('pays', 'Same gear', `${by('grumpy_stone', 'quicker')} Speed`)),
  magpie_nest: charm('magpie_nest', '', front(`${by('magpie_nest', 'stronger')} ${BOTH} and ${by('magpie_nest', 'bigger')} range for each patch that touches the nest. Hearts don’t count.`)),
  ladybird: charm('ladybird', '', row('gains', 'Gear at either arrow', `${by('ladybird', 'stronger')} ${BOTH}`)),
  shy_snail: charm('shy_snail', '', front(`${by('shy_snail', 'stronger')} ${BOTH} for each empty pocket beside the snail`)),
  queen_bee: charm('queen_bee', '', onTrigger(`the gear it points at is ready ${MOMENT.sooner / 1000} s sooner`), often),
  firefly: charm('firefly', '', onTrigger(`the gear it points at gets ${signed(MOMENT.stronger - 1)} ${BOTH} with its next use. For a main hand, that is a whole Combo.`), often),
  balm_leaf: charm('balm_leaf', '', onTrigger(`the next use of the gear it points at also heals you and friends within ${BALM.reach} tiles for ${BALM.heals}`), often),
  // What to do with spirit energy, see features/energy.ts.
  rain_barrel: charm('rain_barrel', '', row('gains', 'Point it at your pendant', `holds ${signed(barrel().holds!)} energy`), row('pays', 'Same pendant', `${signed(barrel().quicker!)} energy each second`), row('gains', 'Turned over', `${signed(barrel(true).quicker!)} energy each second, but it holds ${signed(barrel(true).holds!)}`)),
  swallow: charm('swallow', '', row('gains', 'Point it at your boots', `a dash through an enemy gives you ${keen('swallow').drinks} energy, once in each dash`)),
  full_moon: charm('full_moon', '', row('gains', 'Point it at your main hand', `${signed(keen('full_moon').brims!)} ${BOTH} while you have at least ${percent(ENERGY_PATCHES.plenty)} of your energy`)),
  helping_hand: charm('helping_hand', '', row('gains', 'Point it at a staff or sickle', 'also heals friends'), row('gains', 'Point it at a sword or shield', `last hit protects friends, ${signed(-AIDS.guard.much)} damage taken with a sword, ${signed(-aidBy('acorn_shield', 'guard').much)} with a shield`), row('gains', 'Point it at a hammer', `last hit makes friends stronger, ${signed(AIDS.strong.much)} damage`), row('gains', 'Point it at a bow or spear', `arrows, or the spear’s last hit, make friends faster, ${signed(AIDS.quick.much)} Speed with a bow, ${signed(aidBy('edelweiss_spear', 'quick').much)} with a spear`), row('pays', 'Same weapon', `${by('helping_hand', 'stronger')} damage, but ${signed(-weakerOf('harvest_sickle'))} for a sickle, a spear or a shield`), aside(`With no friend within ${HELPING.near} tiles for a few seconds, it does nothing and your damage is back to full. On a Wooden Staff or Silver Wand with Life, friends get ${signed(HELPING.life - 1)} healing.`)),
  blood_thistle: charm('blood_thistle', '', row('gains', 'Point it at your pendant', 'your patches go on working when your energy runs out'), row('pays', 'You', `1 health for each ${1 / ENERGY_PATCHES.health} energy that is missing. It stops at ${percent(ENERGY_PATCHES.spares)} of your health.`)),
  kettle_drum: charm('kettle_drum', '', row('gains', 'Point it at a yellow pendant', `a Rush goes on ${seconds(ENERGY_PATCHES.longer)} longer for each enemy you knock out in it, up to ${seconds(ENERGY_PATCHES.longest)} in all`), row('gains', 'Point it at a blue pendant', `a Surge also hits everyone within ${ENERGY_PATCHES.ring.reach} tiles for ${ENERGY_PATCHES.ring.damage} damage and pushes them away`)),
  acorn_rattle: charm('acorn_rattle', '', front(`${signed(GRUDGES)} Grudge`), row('gains', 'Turned over', `${signed(-GRUDGES)} Grudge`)),
  bluebell: charm('bluebell', '', row('gains', `You and friends within ${SHELTER.reach} tiles`, `${signed(-PIECES.bluebell!.guards!)} damage taken`), aside(`Bluebells add up, to ${signed(-SHELTER.most)} at most.`)),
  sun_button: charm('sun_button', '', row('gains', 'Point it at gear or a patch', `${signed((PIECES.sun_button!.change!({ empty: 0, charms: 0 }) as Change).efficacy!)} Efficacy`)),
  sunflower: charm('sunflower', '', row('gains', 'Gear and patches that touch it', `${signed(gives('sunflower').efficacy!)} Efficacy`)),
  beehive: area('beehive', '', row('gains', `Bugs within ${REACH} squares`, `${signed(gives('beehive').efficacy!)} Efficacy`)),
  hot_coal: area('hot_coal', '', row('gains', `Gear within ${REACH} squares`, `${signed(sewn('hot_coal').change!.stronger!)} ${BOTH}`), row('pays', 'Patches that touch it', 'stop working')),
  // Each has an area of another shape.
  frog: charm('frog', '', front(`${signed(counting('frog').stronger!)} ${BOTH} for each Bug ${where('frog')}`)),
  pinwheel: area('pinwheel', '', row('gains', `Gear ${where('pinwheel')}`, `${signed(gives('pinwheel').quicker!)} Speed`)),
  fairy_ring: area('fairy_ring', '', row('gains', `Patches ${where('fairy_ring')}`, `${signed(gives('fairy_ring').efficacy!)} Efficacy`)),
  garden_gnome: charm('garden_gnome', '', row('gains', 'You', `+${PIECES.garden_gnome!.grows!.health} health for each Plant ${where('garden_gnome')}`)),
  bird_bath: charm('bird_bath', '', front(`${signed(counting('bird_bath').quicker!)} Speed for each Bird ${where('bird_bath')}`)),
  // What starts a chain, and what is in one.
  woodpecker: starter('woodpecker', '', starts(`Every ${CHAIN.hits}th hit of your main hand`)),
  crow_feather: starter('crow_feather', '', starts('When an enemy that you hit is defeated')),
  hedgehog: starter('hedgehog', '', starts('When you get hurt'), once(CHAIN.rests.hurt)),
  slingshot: chained('slingshot', '', onTrigger('uses the gear it points at for free. That triggers each patch with this gear at its green arrow.'), once(CHAIN.rests.uses)),
  firecracker: chained('firecracker', '', onTrigger(`${CHAIN.burst.damage} damage to enemies within ${CHAIN.burst.reach} tiles, with the element of your pendant. Then it triggers the patch it points at.`), once(CHAIN.rests.bursts)),
  echo_shell: chained('echo_shell', '', onTrigger(`repeats the last hit of your main hand for ${percent(CHAIN.echo.part)} damage. Then it triggers the patch it points at.`), once(CHAIN.rests.echoes)),
  domino: chained('domino', '', onTrigger('triggers the patch at each of its 4 arrows')),
  snowball: chained('snowball', '', onTrigger(`triggers the patch it points at, and ${REST} ${signed(CHAIN.grows)} Efficacy`)),
  jam_jar: chained('jam_jar', '', onTrigger(`keeps it. Every ${CHAIN.jar}rd one triggers the patch it points at, and ${REST} ${signed(CHAIN.stored)} Efficacy.`)),
  mosquito: charm('mosquito', '', row('gains', 'Point it at your main hand', `+${percent(keen('mosquito').steals!)} Life Steal`)),
  stag_beetle: charm('stag_beetle', '', row('gains', 'Point it at your main hand', `+${percent(keen('stag_beetle').finishes!)} damage to enemies below ${percent(KEEN.low)} health`)),
  lucky_penny: charm('lucky_penny', '', row('gains', 'Point it at your main hand', `${percent(keen('lucky_penny').crits!)} chance of a Critical Hit`)),
  spinning_top: charm('spinning_top', '', row('gains', 'Point it at your main hand', `one more hit at the end of its combo: its last hit again, with ${signed(FINALE.power)} damage and healing and ${signed(FINALE.reach - 1)} range`), aside('A second Spinning Top adds another hit, just as strong, right out of the first.')),
  grasshopper: charm('grasshopper', '', row('gains', 'Point it at your main hand', 'your first hit out of a dash is the last hit of its combo')),
  hand_mirror: charm('hand_mirror', '', row('gains', 'Point it at your main hand', `with each hit, a ghost beside you strikes the same way for ${percent(keen('hand_mirror').mirrors!)} of its damage`)),
  prize_pumpkin: charm('prize_pumpkin', '', row('gains', 'Point it at your main hand', `it becomes a giant: ${by('prize_pumpkin', 'bigger')} range and ${by('prize_pumpkin', 'stronger')} damage and healing`), row('pays', 'Same main hand', `${by('prize_pumpkin', 'quicker')} Speed`)),
  dragonfly: charm('dragonfly', '', row('gains', 'Gear at either arrow', `${by('dragonfly', 'quicker')} Speed`)),
  pocket_watch: charm('pocket_watch', '', row('gains', 'You', `all cooldowns ${percent(PIECES.pocket_watch!.cools!)} shorter`)),
  // They go by the tags on the patchwork, see gains.ts.
  candle: charm('candle', '', front(`${signed(each('candle').stronger!)} ${BOTH} for each active Fire Tag, its own included`)),
  storm_kite: charm('storm_kite', '', front(`${signed(each('storm_kite').quicker!)} Speed for each active Lightning Tag, its own included`)),
  seedling: charm('seedling', '', row('gains', 'You', `+${PIECES.seedling!.grows!.health} health for each active Life Tag, its own included`)),
  rainbow_ribbon: charm('rainbow_ribbon', 'It has every Tag there is, so it counts for all of them at once.'),
  cloth_heart: heart('cloth_heart'), quilted_heart: heart('quilted_heart'), gem_heart: heart('gem_heart'),
  // Bosses
  golden_thimble: opens('the Seamantis', 'Your map shows where she is once you have found her.'), waking_coal: opens('the Wartlock', 'Your map shows where it is once you have found it.'), sky_bell: opens('the Bellwether', 'Your map shows where it is once you have found it.'),
  needle: { is: 'Tool', does: ['Sews patches onto your patchwork, a magic cloth that copies what you wear. Open it in your bag, or press P.', 'You keep it.'] },
  living_thread: partOf('the Seamantis'), ember: partOf('the Wartlock'), storm_pearl: partOf('the Bellwether'),
  // Tools
  chest_key: { is: 'Key', does: ['Opens the chest in the Mushroom Hollow.'] },
  workbench: { is: 'Tool', does: ['Place it and use it to craft everything you have a recipe for.'] },
  storage_chest: { is: 'Tool', does: ['Place it and keep as much in it as you like. Everyone shares what is inside.'] },
  builders_wand: { is: 'Tool', does: ['Builds walls, floors and doors from branches.', 'Walls and doors keep enemies away from your plants.'] },
  spark: { is: 'Keepsake', does: ['From beating the Wartlock. It does nothing.'] },
  pick_stone: { is: 'Tool', does: ['Breaks rocks for stone, amber and silver. Hold, and let go when the ring reaches the gold.'] },
  pick_amber: { is: 'Tool', does: ['Breaks rocks.', pick('pick_amber')] },
  pick_silver: { is: 'Tool', does: ['Breaks rocks.', pick('pick_silver')] },
  axe_stone: { is: 'Tool', does: ['Cuts green trees. Press when the light is on the gold.'] },
  axe_amber: { is: 'Tool', does: ['Cuts green trees and purple trees.', axe('axe_amber')] },
  axe_silver: { is: 'Tool', does: ['Cuts green trees, purple trees and birches.', axe('axe_silver'), `A perfect blow cuts ${percent(AXES.axe_silver.twice)} deeper.`] },
  // The garden
  planter: { is: 'For the garden', does: ['Holds one plant of any kind. Enemies leave it alone.'] },
  garden_plot: { is: 'For the garden', does: ['Holds 4 plants.', 'Water or pick all 4 at once.'] },
  cooking_fire: { is: 'For cooking', does: ['Put three crops in the pot. Some mixes make a dish.', 'Everyone shares one recipe book.'] },
  stone_wall: { is: 'For your home', does: ['Take it in hand to build walls and gates.'] },
  lantern: { is: 'For your home', does: ['Shines all night.'] },
  chopping_table: { is: 'For cooking', does: ['Chop three star berries into a salad. An even beat makes it better.'] },
  moon_piece: { is: 'From Ondalo', does: ['A crescent of pale stone. It looks as if it broke off something bigger.'] },
  homeward_button: { is: 'From Ondalo', does: ['Take it in hand and press it. It takes you home to the waterfall in a blink, from anywhere.', 'It never wears out.'] },
  deeper_backpack: { is: 'From Ondalo', does: ['Nine more spaces in your bag, for as long as you have it.'] },
  canoe: { is: 'For the river', does: ['Put it on the river in the Boulder Brook and get in. It takes you down to the sea.'] },
  pail: { is: 'For the garden', does: [`Fill it at any water. A full one waters ${PAIL.pours} times.`, `A watered plant grows ${percent(WATER.quicker)} faster for ${Math.round(WATER.lasts / 60_000)} min. Each watering adds as much again, up to ${1 + WATER.quicker * WATER.most} times as fast.`] },
  dewberry_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  bellsquash_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  moonmorel_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  cloudberry_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  starberry_seed: { is: 'Seed', does: ['Grows in a planter, which you craft at a workbench.'] },
  ...Object.fromEntries(DISH_IDS.map(id => [id, { is: 'Dish', does: [dishSays(id)] } satisfies TipText])) as unknown as Record<DishId, TipText>,
  fine_star_salad: { is: 'Dish', does: [foodSays('fine_star_salad')] },
  dewberry: from('Grows wild in the forest, and in planters.'), bellsquash: from('Grows wild beside the forest’s paths, and in planters.'),
  moonmorel: from('Grows wild in the Mushroom Hollow, and in planters.'), cloudberry: from('Grows wild on the mountain, and in planters.'),
  starberry: { is: 'Food', does: [foodSays('starberry'), 'Grows wild in the forest, and in planters.'] },
  elderberry: from('Grows wild in the forest, and in planters.'),
  bell_oats: from('Grows wild in the forest, and in planters.'),
  crook_barley: from('Grows wild in the forest, and in planters.'),
  lantern_gourd: from('Grows wild in the forest, and in planters.'),
  acorn_squash: from('Grows wild in the forest, and in planters.'),
  unicorn_carrot: from('Grows wild in the forest, and in planters.'),
  bilberry: from('Grows wild in the Mushroom Hollow, and in planters.'),
  buckwheat: from('Grows wild in the Mushroom Hollow, and in planters.'),
  braided_rye: from('Grows wild in the Mushroom Hollow, and in planters.'),
  button_squash: from('Grows wild in the Mushroom Hollow, and in planters.'),
  dusk_gourd: from('Grows wild in the Mushroom Hollow, and in planters.'),
  heartbeet: from('Grows wild in the Mushroom Hollow, and in planters.'),
  moon_truffle: from('Grows wild in the Mushroom Hollow, and in planters.'),
  elderberry_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  bell_oats_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  crook_barley_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  lantern_gourd_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  acorn_squash_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  unicorn_carrot_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  bilberry_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  buckwheat_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  braided_rye_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  button_squash_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  dusk_gourd_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  heartbeet_seed: { is: 'Seed', does: ['Grows in a planter.'] },
  moon_truffle_seed: { is: 'Spore', does: ['Grows in a planter.'] },
  glowcap_seed: { is: 'Spore', does: ['Grows in a planter.'] },
  rose_truffle_seed: { is: 'Spore', does: ['Grows in a planter.'] },
  // Materials: only where to get more. What people make from them is added by itself, see usesOf in stats.ts.
  gem_seed: { is: 'Seed', does: ['Grows in a planter. It lies in the forest.'] }, glow_gem: from('Grows from gem seeds.'), branch: from('Lies under the trees in the forest, and comes from every tree you cut. A workbench splits light wood into branches.'), stone: from('From rocks, and beside water in the forest.'), glowcap: from('Grows in the Mushroom Hollow.'),
  thistle_tuft: from('From imps and thistle cubs.'), golden_acorn: from('Rare, in the forest. The crow by the gardens trades a hint for it.'), rose_truffle: from('Rare, in the Mushroom Hollow. The crow by the cairns trades a hint for it.'),
  reed: from('Grows along the water in the forest.'), amber: from('From amber rocks, a bit further out in the forest. Any pickaxe breaks them.'), moon_moss: from('Grows in the Mushroom Hollow.'),
  edelweiss: from('Grows on the mountain.'), ice_shard: from('Lies on the mountain.'),
  soft_fur: drops('cub'), beeswax: drops('hive'), wobble_stone: drops('totter'), whirl_feather: drops('whirl'), bell_petal: drops('bellstilt'),
  cloud_wool: drops('fleecer', ' on the mountain'), horn_chip: drops('oompaw', ' on the mountain'), dawnsilver: from('From silver rocks on the mountain.'),
  star_iron: from('Rare, in plain rocks. Any pickaxe breaks them.'), black_opal: from('Extremely rare, in plain rocks.'), blue_amber: from('Rare, in amber rocks, a bit further out in the forest.'), sunstone: from('Extremely rare, in amber rocks.'), moonstone: from('Rare, in silver rocks on the mountain.'), star_sapphire: from('Extremely rare, in silver rocks.'),
  iron_nugget: drops('moletain', ' on the mountain'),
  imp_thorn: rares('imp'), golden_mane: rares('cub'), royal_honey: rares('hive'), steady_stone: rares('totter'), whirl_eye: rares('whirl'), whole_bell: rares('bellstilt'),
  golden_fleece: rares('fleecer', ' on the mountain'), whole_horn: rares('oompaw', ' on the mountain'), mountain_heart: rares('moletain', ' on the mountain'),
  golden_wart: from('From the Wartlock, each time you beat it again.'), shear_blade: from('From the Seamantis, each time you beat it again.'), golden_clapper: from('From the Bellwether, each time you beat it again.'),
  birch_wood: from('From green trees. Any axe cuts them.'), oak_wood: from('From the purple trees of the Mushroom Hollow. It takes an Amber Axe.'), redwood: from('From the white birches of the Birch Grove. It takes a Silver Axe.'),
  bark_curl: from('Uncommon, out of green trees. Any axe cuts them.'), owl_feather: from('Rare, out of green trees. Any axe cuts them.'), blue_egg: from('Very rare, out of green trees.'), golden_leaf: from('Extremely rare, out of green trees.'),
  big_acorn: from('Uncommon, out of the purple trees of the Mushroom Hollow. It takes an Amber Axe.'), curly_wood: from('Rare, out of the purple trees of the Mushroom Hollow. It takes an Amber Axe.'), clover: from('Rare, out of the purple trees of the Mushroom Hollow. It takes an Amber Axe.'), glow_mushroom: from('Very rare, out of purple trees.'), silver_acorn: from('Extremely rare, out of purple trees.'),
  red_cone: from('Uncommon, out of the white birches of the Birch Grove. It takes a Silver Axe.'), red_resin: from('Rare, out of the white birches of the Birch Grove. It takes a Silver Axe.'), ember_feather: from('Very rare, out of birches.'), glowing_heartwood: from('Extremely rare, out of birches.'),
};
