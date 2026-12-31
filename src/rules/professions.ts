// The levels of what people get better at by doing it: gathering, farming and cooking. Gathering is wood, stone and all that grows or lies hidden in the wild. It and cooking have sixteen levels, and farming has ten for now.
// Small jumps bring the same small things again and again. Every third one is a big jump, which costs more and lets people pick one knack. In gathering and cooking a big jump brings its small things too, and what each level brings takes turns in a fixed order. A level never closes anything.
import { STACK, type ItemId } from './items';

export const CRAFTS = { gathering: { name: 'Gathering', who: 'gatherer' }, farming: { name: 'Farming', who: 'farmer' }, cooking: { name: 'Cooking', who: 'cook' } } as const;
export type Craft = keyof typeof CRAFTS;
export const CRAFT_IDS = Object.keys(CRAFTS) as Craft[];
export const isCraft = (value: unknown): value is Craft => typeof value === 'string' && Object.hasOwn(CRAFTS, value);

/** The points that each level begins at. Saves hold the points and not the level. Cooking had five levels before, from 0, 10, 35, 80 and 160 points, and nobody's number may get smaller. `npm run balance:professions` says how long each takes. */
const TEN = [0, 10, 25, 60, 85, 115, 180, 225, 275, 400] as const;
export const FROM: Readonly<Record<Craft, readonly number[]>> = { gathering: [0, 10, 25, 60, 90, 125, 190, 235, 280, 365, 420, 480, 580, 650, 725, 860], farming: TEN, cooking: [0, 10, 25, 55, 75, 100, 140, 170, 200, 250, 285, 320, 370, 405, 440, 500] };
export const topOf = (craft: Craft) => FROM[craft].length;
/** From 1. */
export const levelAt = (craft: Craft, learned: number) => FROM[craft].filter(from => learned >= from).length;
/** The levels that a big jump leads to, and what people are called from there on. */
const BIG = [4, 7, 10, 13, 16] as const;
export type Big = (typeof BIG)[number];
export const isBigJump = (level: number): level is Big => (BIG as readonly number[]).includes(level);
export const bigsOf = (craft: Craft): readonly Big[] => BIG.filter(big => big <= topOf(craft));
const RANKS = { 10: ['Apprentice', 'Journeyman', 'Expert', 'Master'], 16: ['Apprentice', 'Journeyman', 'Adept', 'Expert', 'Artisan', 'Master'] } as const;
export const rankOf = (craft: Craft, level: number) => RANKS[topOf(craft) as keyof typeof RANKS][bigsOf(craft).filter(big => level >= big).length]!;
export const titleOf = (craft: Craft, level: number) => `${rankOf(craft, level)} ${CRAFTS[craft].who}`;
/** How many small jumps someone has behind them. */
export const smallsAt = (level: number) => level - 1 - BIG.filter(big => level >= big).length;
// ---- what the levels bring ----
/** For each small jump of farming: how much faster grows what they plant. */
export const SMALL = { farming: 0.05 } as const;
export const smallOf = (craft: keyof typeof SMALL, learned: number) => smallsAt(levelAt(craft, learned)) * SMALL[craft];
/** Every level of gathering, big ones too, brings more of everything, bigger stacks, and one of these. at: the levels that bring it. luck: how much likelier rare finds are. gold: how much wider the part of each blow is that counts as perfect. sees: finds show on the map from so many tiles further away. pace: how much faster people walk outside fights. */
export const GAINS = { luck: { each: 0.09, at: [2, 5, 8, 11, 14] }, gold: { each: 0.03, at: [3, 6, 9, 12, 15] }, sees: { each: 10, at: [4, 10, 16] }, pace: { each: 0.03, at: [7, 13] } } as const;
/** The same for cooking. It only ever changes the dishes that someone makes, and never how food works on them: Tobias's rule. odds: how likely a dish comes out tasty or delicious at the best kitchen, at level 1 and with each of these levels. back: how likely one ingredient of a dish comes back. batch: how many more of a dish at once. quick: how much faster it is done. lasts: how much longer each dish works for whoever eats it, with every level. */
export const COOK_GAINS = { odds: { tasty: { first: 0.2, each: 0.06 }, delicious: { first: 0.01, each: 0.008 }, at: [2, 5, 8, 11, 14] }, back: { each: 0.02, at: [3, 6, 9, 12, 15] }, batch: { each: 1, at: [4, 10, 16] }, quick: { each: 0.2, at: [7, 13] }, lasts: { each: 0.01 } } as const;
const timesIn = (at: readonly number[], level: number) => at.filter(one => level >= one).length;
export interface Cook { readonly tasty: number; readonly delicious: number; readonly back: number; readonly batch: number; readonly quick: number; /** In whole hundredths, because it is saved with each dish. */ readonly lasts: number }
const cookAt = (level: number): Cook => {
  const { odds: { tasty, delicious, at }, back, batch, quick, lasts } = COOK_GAINS, better = timesIn(at, level);
  return { tasty: tasty.first + better * tasty.each, delicious: delicious.first + better * delicious.each, back: timesIn(back.at, level) * back.each, batch: timesIn(batch.at, level) * batch.each, quick: 1 + timesIn(quick.at, level) * quick.each, lasts: Math.round((level - 1) * lasts.each * 100) };
};
/** What someone's cooking level does for their dishes. */
export const cookOf = (learned: number) => cookAt(levelAt('cooking', learned));
type Gain = keyof typeof GAINS;
/** What the levels up to this one add up to. */
const sumOf = (gain: Gain, level: number) => GAINS[gain].at.filter(at => level >= at).length * GAINS[gain].each;
/** How much of what stands in WOODS, ORES, WILD and HOLDS someone gets: first at level 1, and more with each level, so that it is about all of it at level 8 and three times the first at level 16. Players read how much more it is than at level 1. */
export const YIELD = { first: 0.5, more: 1 / 15 } as const;
const yieldAt = (level: number) => YIELD.first + (level - 1) * YIELD.more;
const gatherer = (learned: number) => levelAt('gathering', learned);
export const yieldFrom = (learned: number) => yieldAt(gatherer(learned));
/** From how many tiles away finds show on the map once they do. Before the first level of `GAINS.sees` none do. */
const SEES = 20;
const seesAt = (level: number) => (level < GAINS.sees.at[0] ? 0 : SEES - GAINS.sees.each + sumOf('sees', level));
type Has = (id: KnackId) => boolean;
/** From how many tiles away finds show on the map, or 0. */
export const seesFrom = (learned: number) => seesAt(gatherer(learned));
/** What people are in the middle of. chain: perfect blows in a row, from one tree or rock to the next. run: things gathered shortly after each other. kinds: different kinds in a row. out: things gathered on this outing. */
export interface Flow { readonly chain: number; readonly run: number; readonly kinds: number; readonly out: number }
export const NO_FLOW: Flow = { chain: 0, run: 0, kinds: 0, out: 0 };
/** How many times as likely rare finds are. */
export const luckFrom = (learned: number, has: Has, { chain, run }: Flow) => (1 + sumOf('luck', gatherer(learned))) * (1 + (has('hot_streak') ? Math.min(KNACK.chain.most, chain) * KNACK.chain.luck : 0) + (has('lucky_run') ? Math.min(KNACK.run.full, run) * KNACK.run.luck : 0));
/** How many times as many of a gathered thing fit in one stack, next to somebody at level 1. Every level counts, big ones too, so that a stack of 30 grows by 2 each time and holds 60 at the last one. Tobias wanted that, and never more slots. */
export const STACKS = { each: 1 / 15, bundles: 2 } as const;
const stacksAt = (level: number) => 1 + (level - 1) * STACKS.each;
export const stacksFrom = (learned: number, has: Has) => stacksAt(gatherer(learned)) * (has('big_bundles') ? STACKS.bundles : 1);
/** How many times as fast they walk outside fights, with what boots do on top. The server and the browser both walk with this, so the server says when it changes. */
export const paceFrom = (learned: number, has: Has, { run }: Flow) => 1 + sumOf('pace', gatherer(learned)) + (has('tailwind') ? Math.min(KNACK.run.full, run) * KNACK.run.pace : 0);
/** How many times as wide the gold part of their next blow is. */
export const wideFrom = (learned: number, has: Has, { chain }: Flow) => 1 + sumOf('gold', gatherer(learned)) + (has('in_flow') ? Math.min(KNACK.chain.most, chain) * KNACK.chain.gold : 0);
/** A chain after one more blow. A good one keeps it without adding to it. The server and the browser both count with this. Losing only one after a miss would keep every chain full for good, see `npm run balance:professions`. */
export const chainAfter = (chain: number, blow: 'perfect' | 'good' | 'early' | 'late', has: Has) => (blow === 'perfect' ? chain + 1 : blow === 'good' ? chain : has('unbroken') ? Math.floor(chain / 2) : 0);
/** How many times as hard the blow hits that made the chain this long. */
export const beatOf = (chain: number, blow: string, has: Has) => (blow === 'perfect' && chain % KNACK.chain.beat === 0 && has('fifth_beat') ? KNACK.chain.hits : 1);
/** Whether the first blow at a tree or rock is perfect, however it was timed. */
export const flies = (has: Has, { run }: Flow) => run >= KNACK.run.full && has('flying_start');

// ---- the picks ----
/** Knacks: at each big jump people pick one, and later they can swap it for another. cook: how likely a dish brings another one, how much longer good ones last, how likely the spices come back, how much more honey and edelweiss do, how often a ghost cooks, in milliseconds, and how close its chest is. rain: one watering counts as so many. wide: how far one watering reaches, in tiles. beside: how near the plants are that a harvest helps, and ahead: by how much of their time. star and tenth: every how many harvests or finds bring something. chain: for each perfect blow in a row, how much likelier finds and how much wider the gold part get, and how many count at most, every how many one hits so many times as hard, every how many bring a find, and how long the chain waits for the next blow, in milliseconds. run: how soon the next thing has to follow, in milliseconds, how many make it full, how much each of those adds, every how many bring a find, and how close a wild plant has to be to be picked in passing. mark: how many times as much a marked thing gives, how long the next mark takes, how long one stays, how far away it is, in tiles, and every how many bring a find. out: every how many things make finds so much likelier, and how often at most, every how many heal a heart, how many in each area give more and how many times as much, how much more each full stack gives and how many count, and from how many things on every how many bring a find. kinds: how many different ones in a row bring a find. */
export const KNACK = {
  rain: 2, wide: 4, beside: 1.6, ahead: 0.25, star: 12,
  cook: { another: 0.2, slow: 0.15, saves: 0.5, strong: 0.25, every: 300_000, reach: 2.5, busy: { faster: 2, reach: 8 }, exquisite: 0.5 },
  chain: { luck: 0.05, gold: 0.015, most: 20, beat: 5, hits: 2, finds: 30, waits: 120_000 },
  run: { within: 25_000, full: 5, pace: 0.04, luck: 0.1, finds: 15, reach: 1.2 }, mark: { gives: 3, again: 120_000, stays: 600_000, near: 70, far: 110, finds: 2 }, kinds: 4,
  out: { heals: 10, first: 3, times: 2, pack: 30, stack: 0.05, stacks: 10, from: 50, finds: 10 },
} as const;
/** What a swap costs. The first pick is free. */
export const SWAP = { glow_gem: 1 } as const;
const pc = (part: number) => `${Math.round(part * 100)}%`;
/** A chance as people read it, with a tenth where that matters. */
export const chance = (part: number) => `${part < 0.1 ? Math.round(part * 1000) / 10 : Math.round(part * 100)}%`;
interface Knack { craft: Craft; at: Big; name: string; text: string; /** Its picture. */ item: ItemId; /** The id of another one that this does nothing without. */ needs?: string }
/** The ids are saved. */
export const KNACKS = {
  ghost_gardener: { craft: 'farming', at: 4, name: 'Ghost gardener', text: 'When a harvest empties a planter, a ghost plants the same seed again from your bag', item: 'garden_plot' },
  long_rain: { craft: 'farming', at: 4, name: 'Long rain', text: 'Each watering counts twice and lasts twice as long', item: 'pail' },
  good_neighbors: { craft: 'farming', at: 7, name: 'Good neighbors', text: `Each crop you pick moves the plants beside it ahead by a quarter`, item: 'unicorn_carrot' },
  star_harvest: { craft: 'farming', at: 7, name: 'Star harvest', text: `Every ${KNACK.star}th crop you pick brings a Starlit Fruit`, item: 'starlit_fruit' },
  golden_morning: { craft: 'farming', at: 10, name: 'Golden morning', text: 'The first crop you plant each day turns golden', item: 'heirloom_seed' },
  wide_rain: { craft: 'farming', at: 10, name: 'Cloud in a pail', text: 'One watering reaches all planters around you', item: 'pail_lily' },
  // Two ways to cook, for people to mix: cook more, or cook better. All of it is in the dish and works for whoever eats it.
  another_one: { craft: 'cooking', at: 4, name: 'Second helping', text: '1 in 5 dishes you cook brings another one just like it', item: 'dewberry_compote' },
  slow_cooking: { craft: 'cooking', at: 4, name: 'Slow cooking', text: 'Tasty and delicious dishes you cook last 15% longer', item: 'grumble_honey' },
  saved_spices: { craft: 'cooking', at: 7, name: 'Saved spices', text: 'Half the time you get the spices and spirit salt of a dish back', item: 'spirit_salt' },
  strong_spices: { craft: 'cooking', at: 7, name: 'Strong spices', text: 'Honey and edelweiss do a quarter more on dishes you cook', item: 'edelweiss' },
  ghost_cook: { craft: 'cooking', at: 10, name: 'Ghost cook', text: 'A ghost makes the last dish you cooked again every 5 minutes, as well as you do. It takes everything from a chest beside your cooking station and puts the dish back in', item: 'cooking_fire' },
  two_tricks: { craft: 'cooking', at: 10, name: 'Two tricks', text: 'You can add two plants as spices to one dish', item: 'clover' },
  busy_ghost: { craft: 'cooking', at: 13, name: 'Busy ghost', text: 'Your Ghost cook works twice as fast and takes what it needs from every chest close by', item: 'storage_chest', needs: 'ghost_cook' },
  fourth_spice: { craft: 'cooking', at: 13, name: 'Fourth spice', text: 'One more spice fits on each dish, wherever spices fit at all', item: 'glowcap' },
  ghost_kitchen: { craft: 'cooking', at: 16, name: 'Ghost kitchen', text: 'Your Ghost cook works at every station where you cook, each time on the last dish you made there', item: 'gilded_porridge', needs: 'ghost_cook' },
  exquisite: { craft: 'cooking', at: 16, name: 'Exquisite', text: `Half of your delicious dishes come out exquisite instead: they last 125% longer and are 60% stronger than plain ones`, item: 'star_sapphire' },
  // Four ways to gather: chains of perfect blows, runs, the hunt, and outings that go on for long. Each changes what people do. What only makes a number bigger belongs into the small jumps.
  hot_streak: { craft: 'gathering', at: 4, name: 'Hot streak', text: `Each perfect blow in a row makes rare finds ${pc(KNACK.chain.luck)} likelier, up to ${KNACK.chain.most}, for plants too`, item: 'golden_leaf' },
  tailwind: { craft: 'gathering', at: 4, name: 'Tailwind', text: `Each thing you gather in a run makes you ${pc(KNACK.run.pace)} faster outside fights, up to ${KNACK.run.full}`, item: 'cloud_wool' },
  marked: { craft: 'gathering', at: 4, name: 'Marked', text: `One tree, rock or plant far off is marked for you and gives ${KNACK.mark.gives} times as much. The next mark comes after ${KNACK.mark.again / 60_000} minutes`, item: 'owl_feather' },
  big_bundles: { craft: 'gathering', at: 4, name: 'Big bundles', text: 'Twice as many of everything you gather fit in one slot', item: 'deeper_backpack' },
  in_flow: { craft: 'gathering', at: 7, name: 'In the flow', text: `Each perfect blow in a row gives you more time for the next one, up to ${pc(KNACK.chain.gold * KNACK.chain.most)} more`, item: 'pick_amber' },
  flying_start: { craft: 'gathering', at: 7, name: 'Flying start', text: `From ${KNACK.run.full} things in a run on, your first blow at each tree and rock is perfect`, item: 'axe_amber' },
  treasure_map: { craft: 'gathering', at: 7, name: 'Treasure map', text: 'Rocks with ore and the finest trees show on your map', item: 'amber' },
  trail_snack: { craft: 'gathering', at: 7, name: 'Trail snack', text: `Every ${KNACK.out.heals}th thing on an outing heals a heart`, item: 'dewberry' },
  unbroken: { craft: 'gathering', at: 10, name: 'Unbroken', text: 'A miss ends only half of your perfect blows in a row, not all', item: 'glowing_heartwood' },
  on_the_go: { craft: 'gathering', at: 10, name: 'On the go', text: `From ${KNACK.run.full} things in a run on, you pick wild plants just by running past`, item: 'leather_boots' },
  sixth_sense: { craft: 'gathering', at: 10, name: 'Sixth sense', text: 'The edge of your small map shows the way to the closest find beyond it', item: 'blue_egg' },
  new_ground: { craft: 'gathering', at: 10, name: 'New ground', text: `The first ${KNACK.out.first} things in each area on an outing give twice as much`, item: 'edelweiss' },
  fifth_beat: { craft: 'gathering', at: 13, name: 'Fifth beat', text: `Every ${KNACK.chain.beat}th perfect blow in a row hits twice as hard`, item: 'axe_silver' },
  lucky_run: { craft: 'gathering', at: 13, name: 'Lucky run', text: `Each thing you gather in a run makes rare finds ${pc(KNACK.run.luck)} likelier, up to ${KNACK.run.full}`, item: 'clover' },
  collector: { craft: 'gathering', at: 13, name: 'Collector', text: `${KNACK.kinds} different kinds in a row bring a sure rare find`, item: 'golden_acorn' },
  full_pack: { craft: 'gathering', at: 13, name: 'Full pack', text: `Every ${KNACK.out.pack} of one gathered thing that you carry give ${pc(KNACK.out.stack)} more of everything you gather, up to ${pc(KNACK.out.stack * KNACK.out.stacks)}`, item: 'storage_chest' },
  full_chain: { craft: 'gathering', at: 16, name: 'Full chain', text: `Every ${KNACK.chain.finds} perfect blows in a row bring a sure rare find`, item: 'pick_silver' },
  wind_walker: { craft: 'gathering', at: 16, name: 'Wind walker', text: `Every ${KNACK.run.finds}th thing you gather in a run brings a sure rare find`, item: 'clover_boots' },
  long_trail: { craft: 'gathering', at: 16, name: 'Long trail', text: `One thing far off is always marked for you and leads straight to the next. Every ${KNACK.mark.finds}nd one holds a sure rare find`, item: 'star_sapphire' },
  grand_tour: { craft: 'gathering', at: 16, name: 'Grand tour', text: `From ${KNACK.out.from} things on an outing on, every ${KNACK.out.finds}th brings a sure rare find`, item: 'silver_acorn' },
} as const satisfies Record<string, Knack>;
/** What a run is, for players. */
export const RUN_TEXT = `A run goes on while you gather or strike something every ${KNACK.run.within / 1000} seconds`;
export const OUT_TEXT = 'An outing goes on until you put something into a chest, go home with the Homeward Button or lose your last heart';
export type KnackId = keyof typeof KNACKS;
export const KNACK_IDS = Object.keys(KNACKS) as KnackId[];
export const isKnack = (value: unknown): value is KnackId => typeof value === 'string' && Object.hasOwn(KNACKS, value);
/** Which other knack this one does nothing without. Nobody can pick it before that one. */
export const needsOf = (id: KnackId) => (KNACKS[id] as Knack).needs as KnackId | undefined;
export const knacksAt = (craft: Craft, at: Big): KnackId[] => KNACK_IDS.filter(id => KNACKS[id].craft === craft && KNACKS[id].at === at);
/** The levels where people pick something. Some big jumps have nothing to pick yet. */
export const picksOf = (craft: Craft) => bigsOf(craft).filter(at => knacksAt(craft, at).length > 0);

// ---- in words ----
/** How much more somebody at the last level gets than at the first, from wild plants and from harvests, where gathering is on trial. What it does is in plenty.ts. */
export const PLANTS_GROW = 0.5, HARVEST_GROWS = 1.08;
/** How the chances rise with a level. Whoever cooked before the 16 levels came has better ones already, until a level goes past those. */
function oddsText(was: Cook, now: Cook, had: { tasty: number; delicious: number }): string {
  const rises = (id: 'tasty' | 'delicious') => now[id] > had[id], one = (id: 'tasty' | 'delicious') => `${chance(Math.max(now[id], had[id]))}${id === 'tasty' ? ' come out' : ''} ${id}${rises(id) ? `, not ${chance(Math.max(was[id], had[id]))}` : ' as before'}`;
  return rises('tasty') || rises('delicious') ? `at the best kitchen ${one('tasty')}, and ${one('delicious')}` : `at the best kitchen you keep your better chances from before: ${chance(had.tasty)} tasty and ${chance(had.delicious)} delicious`;
}
const NONE: { tasty: number; delicious: number } = { tasty: 0, delicious: 0 };
/** What the jump to this level brings, for players. */
export function bringsAt(craft: Craft, level: number, gathers = false, /** The chances a cook had at the best kitchen before cooking had 16 levels, see `since` in cooks.ts. */ had = NONE): string {
  const names = isBigJump(level) ? knacksAt(craft, level).map(id => KNACKS[id].name) : [], pick = names.length ? `Pick one: ${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : '';
  if (craft === 'gathering') {
    const gain = (Object.keys(GAINS) as Gain[]).find(id => (GAINS[id].at as readonly number[]).includes(level));
    const also = gain && { luck: `rare finds are ${pc(GAINS.luck.each)} likelier`, gold: `you have ${pc(GAINS.gold.each)} more time for a perfect blow`, sees: `finds show on your map from ${seesAt(level)} tiles away`, pace: `you walk ${pc(GAINS.pace.each)} faster outside fights` }[gain];
    return `${pick ? `${pick}. Also you` : 'You'} gather ${pc(YIELD.more / YIELD.first)} more wood and stone and ${pc(PLANTS_GROW / (topOf(craft) - 1))} more from plants, stacks hold ${Math.round(STACK * STACKS.each)} more${also ? `, and ${also}` : ''}`;
  }
  if (craft === 'cooking') {
    const was = cookAt(level - 1), now = cookAt(level);
    const also = now.tasty > was.tasty ? oddsText(was, now, had) : now.back > was.back ? `you have ${pc(COOK_GAINS.back.each)} more chance to get an ingredient back` : now.batch > was.batch ? 'you can cook 1 more of a dish at once' : `you cook ${pc(COOK_GAINS.quick.each)} faster`;
    return `${pick ? `${pick}. Also dishes` : 'Dishes'} you cook last ${pc(COOK_GAINS.lasts.each)} longer, and ${also}`;
  }
  if (craft === 'farming' && gathers) return `${pick ? `${pick}. Also your` : 'Your'} harvests grow by ${pc(HARVEST_GROWS / (topOf(craft) - 1))}${pick ? '' : `, and what you plant grows ${pc(SMALL.farming)} faster`}`;
  if (pick) return pick;
  return `What you plant grows ${Math.round(SMALL.farming * 100)}% faster`;
}
/** What the levels have brought so far, for players, or nothing yet. */
export function smallsText(craft: Craft, level: number, gathers = false, /** As in bringsAt. */ had = NONE): string {
  if (craft === 'gathering') {
    const luck = sumOf('luck', level), gold = sumOf('gold', level), pace = sumOf('pace', level), sees = seesAt(level);
    const more = (level - 1) * YIELD.more / YIELD.first;
    return [...(more ? [`you gather ${pc(more)} more wood and stone than at level 1`, `wild plants give you ${pc(PLANTS_GROW * (level - 1) / (topOf(craft) - 1))} more`] : []), ...(level > 1 ? [`stacks hold ${Math.round(STACK * (stacksAt(level) - 1))} more`] : []), ...(sees ? [`finds show on your map from ${sees} tiles away`] : []), ...(luck ? [`rare finds are ${pc(luck)} likelier`] : []), ...(gold ? [`you have ${pc(gold)} more time for a perfect blow`] : []), ...(pace ? [`you walk ${pc(pace)} faster outside fights`] : [])].join(', ').replace(/^./, first => first.toUpperCase());
  }
  if (craft === 'cooking') {
    const { back, batch, quick, lasts, ...own } = cookAt(level), tasty = Math.max(own.tasty, had.tasty), delicious = Math.max(own.delicious, had.delicious);
    return [`At the best kitchen ${chance(tasty)} of your dishes come out tasty and ${chance(delicious)} delicious`, ...(lasts ? [`they last ${lasts}% longer`] : []), ...(back ? [`you have a ${pc(back)} chance to get an ingredient back`] : []), ...(batch ? [`you can cook ${batch} more of a dish at once`] : []), ...(quick > 1 ? [`you cook ${pc(quick - 1)} faster`] : [])].join(', ');
  }
  const all = Math.round(smallsAt(level) * SMALL[craft] * 100);
  if (craft === 'farming' && gathers && level > 1) return [`Your harvests are ${pc(HARVEST_GROWS * (level - 1) / (topOf(craft) - 1))} bigger than at level 1`, ...(all ? [`what you plant grows ${all}% faster`] : [])].join(', ');
  return all ? `What you plant grows ${all}% faster` : '';
}

// ---- what teaches ----
/** Points for the first tree or rock of a kind, on top of what each gives. */
export const FIRST_OF_KIND = 5;
/** Points for a tree or rock by its kind, and for doing it well. Whoever helped learns as much. */
/** Harder ones take many times longer (hardness.ts), so they teach much more: with the right tool they are the quicker way to learn. */
export const TREE_TEACHES = { birch: 1, oak: 4, redwood: 8, golden: 10, moon: 12, ember: 12 } as const;
export const ROCK_TEACHES = { stone: 1, amber: 2, dawnsilver: 4, rose_quartz: 8, nightglass: 12 } as const;
export const WELL_TEACHES = 1;
/** Points for a crop by how long it grew: one for each half day of the game, so that no crop is the best one to learn with. Gem plants teach nothing, because they are ready again every minute. One in wet soil teaches as much more as anything done well. */
export const cropTeaches = (grew: number, day: number) => Math.max(1, Math.round(grew / (day / 2)));
/** Points for what people find in the wild. What lies around everywhere, such as branches and stones, teaches nothing. */
export const FIND_TEACHES = { plant: 1, hideaway: 2, rare: 2, common: 1 } as const;
/** How often a wild plant hides something, before any luck. Only in the lab for now, because heirloom seeds and starlit fruit belong to farming. */
export const HIDES = { heirloom_seed: 1 / 100, starlit_fruit: 1 / 2000 } as const;
/** What a sure rare find is where no tree or rock says it, such as at a wild plant: one after the other for each person, so that heirloom seeds stay special. */
export const SURE = ['clover', 'golden_acorn', 'owl_feather', 'heirloom_seed'] as const satisfies readonly ItemId[];
