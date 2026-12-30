// The levels of what people get better at by doing it: cooking, farming, gathering, woodcutting and mining. All of them share the same ten levels, names and points, and differ only in what teaches and what a level brings.
// Small jumps bring the same small thing again and again. Every third one is a big jump, which costs more and lets people pick one of two knacks. A level never closes anything.
import type { ItemId } from './items';

export const CRAFTS = {
  cooking: { name: 'Cooking', who: 'cook' }, farming: { name: 'Farming', who: 'farmer' }, gathering: { name: 'Gathering', who: 'gatherer' }, woodcutting: { name: 'Woodcutting', who: 'woodcutter' }, mining: { name: 'Mining', who: 'miner' },
} as const;
export type Craft = keyof typeof CRAFTS;
export const CRAFT_IDS = Object.keys(CRAFTS) as Craft[];
export const isCraft = (value: unknown): value is Craft => typeof value === 'string' && Object.hasOwn(CRAFTS, value);

/** The points that each level begins at. Saves hold the points and not the level. Cooking had five levels before, from 0, 10, 35, 80 and 160 points, and nobody's number may get smaller. Every number is a guess. */
export const FROM = [0, 10, 25, 60, 85, 115, 180, 225, 275, 400] as const;
export const TOP = FROM.length;
/** From 1. */
export const levelAt = (learned: number) => FROM.filter(from => learned >= from).length;
/** The levels that a big jump leads to, and what people are called from there on. */
export const BIG = [4, 7, 10] as const;
export type Big = (typeof BIG)[number];
export const isBigJump = (level: number): level is Big => (BIG as readonly number[]).includes(level);
const RANKS = ['Apprentice', 'Journeyman', 'Expert', 'Master'] as const;
export const rankOf = (level: number) => RANKS[BIG.filter(big => level >= big).length]!;
export const titleOf = (craft: Craft, level: number) => `${rankOf(level)} ${CRAFTS[craft].who}`;
/** How many small jumps someone has behind them. */
export const smallsAt = (level: number) => level - 1 - BIG.filter(big => level >= big).length;
// ---- what the levels bring ----
/** For each small jump. cooking: how much more often a dish comes out boosted. farming: how much faster grows what they plant. gathering: from how many tiles further away finds show on their map. The others: how much more often a tree or rock gives one more piece. */
export const SMALL: Readonly<Record<Craft, number>> = { cooking: 0.05, farming: 0.05, gathering: 6, woodcutting: 0.1, mining: 0.1 };
export const smallOf = (craft: Craft, learned: number) => smallsAt(levelAt(learned)) * SMALL[craft];
/** From how many tiles away finds show on the map of someone who has only begun. */
export const SEES = 12;
export const seesFrom = (learned: number, farEyes: boolean) => (SEES + smallOf('gathering', learned)) * (farEyes ? KNACK.far : 1);

// ---- the picks ----
/** Knacks: at each big jump people pick one of two, and later they can swap it for the other. ghost: how much of a perfect blow a ghost of the axe adds, and pick: one of the pickaxe. row: how many blows in a row it takes. each and most: how much likelier each blow in a row makes a find, and in all. rain: one watering counts as so many. wide: how far one watering reaches, in tiles. beside: how near the plants are that a harvest helps, and ahead: by how much of their time. star and tenth: every how many harvests or finds bring something. extra: how much more a wild plant gives. holds: how many times as much is in a hiding place. */
export const KNACK = {
  ghost: 1, pick: 0.6, row: 2, streak: { each: 0.25, most: 2 }, stump: 0.25, moonlit: 60_000, domino: 0.5,
  second: 0.2, glow: 0.15, lasts: 1.5, foods: 4, pinch: 0.5, table: 8,
  rain: 2, wide: 4, beside: 1.6, ahead: 0.25, star: 12, extra: 1, holds: 2, far: 2, tenth: 10,
} as const;
/** What a swap costs. The first pick is free. */
export const SWAP = { glow_gem: 1 } as const;
const oneOf = (part: number) => Math.round(1 / part);
const streak = `Each one in a row makes rare finds ${Math.round(KNACK.streak.each * 100)}% likelier, up to twice as likely`;
interface Knack { craft: Craft; at: Big; name: string; text: string; /** Its picture. */ item: ItemId }
/** The ids are saved. The first two of each level are what people pick from. */
export const KNACKS = {
  second_helping: { craft: 'cooking', at: 4, name: 'Ghost cook', text: `A ghost cooks along: 1 in ${oneOf(KNACK.second)} dishes brings a second one`, item: 'dewberry_compote' },
  warm_glow: { craft: 'cooking', at: 4, name: 'Warm glow', text: `${KNACK.glow * 100} more in 100 dishes come out boosted`, item: 'star_stew' },
  long_glow: { craft: 'cooking', at: 7, name: 'Long glow', text: 'Boosted dishes last 3 times as long for you, not twice', item: 'cloud_pudding' },
  last_pinch: { craft: 'cooking', at: 7, name: 'One more pinch', text: `1 in ${oneOf(KNACK.pinch)} spices is still there after you cook with it`, item: 'silk_soup' },
  big_appetite: { craft: 'cooking', at: 10, name: 'Big appetite', text: `${KNACK.foods} foods work at once for you`, item: 'picnic_skillet' },
  shared_table: { craft: 'cooking', at: 10, name: 'Shared table', text: 'What you eat also works for friends close by', item: 'three_berry_pie' },
  ghost_gardener: { craft: 'farming', at: 4, name: 'Ghost gardener', text: 'When a harvest empties a planter, a ghost plants the same seed again from your bag', item: 'garden_plot' },
  long_rain: { craft: 'farming', at: 4, name: 'Long rain', text: 'Each watering counts twice and lasts twice as long', item: 'pail' },
  good_neighbors: { craft: 'farming', at: 7, name: 'Good neighbors', text: `Each crop you pick moves the plants beside it ahead by a quarter`, item: 'unicorn_carrot' },
  star_harvest: { craft: 'farming', at: 7, name: 'Star harvest', text: `Every ${KNACK.star}th crop you pick brings a Starlit Fruit`, item: 'starlit_fruit' },
  golden_morning: { craft: 'farming', at: 10, name: 'Golden morning', text: 'The first crop you plant each day turns golden', item: 'heirloom_seed' },
  wide_rain: { craft: 'farming', at: 10, name: 'Cloud in a pail', text: 'One watering reaches all planters around you', item: 'pail_lily' },
  ghost_hands: { craft: 'gathering', at: 4, name: 'Ghost hands', text: `A ghost picks along: every wild plant gives ${KNACK.extra} more fruit`, item: 'dewberry' },
  seed_pockets: { craft: 'gathering', at: 4, name: 'Seed pockets', text: `Every wild plant gives ${KNACK.extra} more seed`, item: 'dewberry_seed' },
  double_bottom: { craft: 'gathering', at: 7, name: 'Double bottom', text: 'Every hiding place holds twice as much for you', item: 'soft_fur' },
  crows_friend: { craft: 'gathering', at: 7, name: 'Friend of the crow', text: 'The crow at the puzzles gives you every hint for free', item: 'golden_acorn' },
  far_eyes: { craft: 'gathering', at: 10, name: 'Far eyes', text: 'Finds show on your map from twice as far away', item: 'owl_feather' },
  lucky_tenth: { craft: 'gathering', at: 10, name: 'Tenth find', text: `Every ${KNACK.tenth}th wild plant or hiding place brings an Heirloom Seed`, item: 'heirloom_seed' },
  ghost_axe: { craft: 'woodcutting', at: 4, name: 'Ghost axe', text: 'After each perfect blow, a ghost of your axe strikes too', item: 'axe_silver' },
  in_rhythm: { craft: 'woodcutting', at: 4, name: 'In rhythm', text: `Every ${KNACK.row}nd perfect blow in a row knocks a piece of wood loose`, item: 'birch_wood' },
  shaken_loose: { craft: 'woodcutting', at: 7, name: 'Shaken loose', text: `${streak.replace('one', 'perfect blow')}`, item: 'golden_leaf' },
  under_stump: { craft: 'woodcutting', at: 7, name: 'Under the stump', text: `1 in ${oneOf(KNACK.stump)} stumps you clear hides a find`, item: 'golden_acorn' },
  clean_cut: { craft: 'woodcutting', at: 10, name: 'One clean cut', text: 'One perfect blow fells a green tree', item: 'axe_amber' },
  domino: { craft: 'woodcutting', at: 10, name: 'Domino', text: 'A tree you fell cuts halfway through the next one', item: 'branch' },
  ghost_pick: { craft: 'mining', at: 4, name: 'Ghost pickaxe', text: 'After each perfect blow, a ghost of your pickaxe strikes too', item: 'pick_silver' },
  ringing_stone: { craft: 'mining', at: 4, name: 'Ringing stone', text: `Every ${KNACK.row}nd good blow in a row knocks a piece loose`, item: 'stone' },
  bright_seam: { craft: 'mining', at: 7, name: 'Bright seam', text: `${streak.replace('one', 'good blow')}`, item: 'star_iron' },
  moonlit_rocks: { craft: 'mining', at: 7, name: 'Moonlit rocks', text: 'Rocks you break at night are back after a minute', item: 'moonstone' },
  clean_break: { craft: 'mining', at: 10, name: 'One clean break', text: 'One perfect blow breaks a plain or amber rock', item: 'pick_amber' },
  hidden_heart: { craft: 'mining', at: 10, name: 'Hidden heart', text: 'Every plain rock holds 1 amber, and every amber rock 1 silver', item: 'amber' },
} as const satisfies Record<string, Knack>;
export type KnackId = keyof typeof KNACKS;
export const KNACK_IDS = Object.keys(KNACKS) as KnackId[];
export const isKnack = (value: unknown): value is KnackId => typeof value === 'string' && Object.hasOwn(KNACKS, value);
export const knacksAt = (craft: Craft, at: Big) => KNACK_IDS.filter(id => KNACKS[id].craft === craft && KNACKS[id].at === at);
/** How many times as likely a row of blows makes a find. row: with this blow. */
export const streakLuck = (row: number) => Math.min(KNACK.streak.most, 1 + row * KNACK.streak.each);

// ---- in words ----
const oneIn = (part: number) => Math.round(1 / part);
const SMALL_TEXT: Readonly<Record<Craft, string>> = {
  cooking: `1 more in ${oneIn(SMALL.cooking)} dishes comes out boosted`,
  farming: `What you plant grows ${Math.round(SMALL.farming * 100)}% faster`,
  gathering: `Finds show on your map from ${SMALL.gathering} tiles further away`,
  woodcutting: `1 more in ${oneIn(SMALL.woodcutting)} trees gives an extra piece of wood`,
  mining: `1 more in ${oneIn(SMALL.mining)} rocks gives an extra piece`,
};
/** What the jump to this level brings, for players. */
export const bringsAt = (craft: Craft, level: number) => (isBigJump(level) ? `Pick one of two: ${knacksAt(craft, level).map(id => KNACKS[id].name).join(' or ')}` : SMALL_TEXT[craft]);
/** What the small levels have brought so far, for players, or nothing yet. */
export function smallsText(craft: Craft, level: number): string {
  const much = smallsAt(level) * SMALL[craft];
  if (craft === 'gathering') return `Rare plants and hiding places show on your map from ${SEES + much} tiles away`;
  const all = Math.round(much * 100);
  if (craft === 'farming') return all ? `What you plant grows ${all}% faster` : '';
  const what = { cooking: 'dishes come out boosted', woodcutting: 'trees give an extra piece of wood', mining: 'rocks give an extra piece' }[craft];
  return all ? `${all}${craft === 'cooking' ? ' more' : ''} in 100 ${what}` : '';
}

// ---- what teaches ----
/** Points for the first tree or rock of a kind, on top of what each gives. */
export const FIRST_OF_KIND = 5;
/** Points for a tree or rock by its kind, and for doing it well. Whoever helped learns as much. */
export const TREE_TEACHES = { birch: 1, oak: 2, redwood: 3, golden: 4, moon: 5, ember: 5 } as const;
export const ROCK_TEACHES = { stone: 1, amber: 2, dawnsilver: 3, rose_quartz: 4, nightglass: 5 } as const;
export const WELL_TEACHES = 1;
/** Points for a crop by how long it grew: one for each half day of the game, so that no crop is the best one to learn with. Gem plants teach nothing, because they are ready again every minute. One in wet soil teaches as much more as anything done well. */
export const cropTeaches = (grew: number, day: number) => Math.max(1, Math.round(grew / (day / 2)));
/** Points for what people find in the wild. What lies around everywhere, such as branches and stones, teaches nothing. */
export const FIND_TEACHES = { plant: 1, hideaway: 2, rare: 2, common: 1 } as const;
