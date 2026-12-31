// The levels of what people get better at by doing it. Gathering is wood, stone and all that grows or lies hidden in the wild. Farming is what grows in planters.
// What each level brings takes turns in a fixed order, and every third one is a big jump, which costs more points and also lets people pick one knack. A level never closes anything.
import { STACK, type ItemId } from './items';

export const CRAFTS = { gathering: { name: 'Gathering', who: 'gatherer' }, farming: { name: 'Farming', who: 'farmer' }, cooking: { name: 'Cooking', who: 'cook' } } as const;
export type Craft = keyof typeof CRAFTS;
export const CRAFT_IDS = Object.keys(CRAFTS) as Craft[];
export const isCraft = (value: unknown): value is Craft => typeof value === 'string' && Object.hasOwn(CRAFTS, value);

/** The points that each level begins at. Saves hold the points and not the level, so nobody's level may get lower. `npm run balance:professions` says how long each takes. */
export const FROM: Readonly<Record<Craft, readonly number[]>> = { gathering: [0, 10, 25, 60, 90, 125, 190, 235, 280, 365, 420, 480, 580, 650, 725, 860], farming: [0, 10, 25, 55, 80, 110, 155, 190, 230, 290, 330, 370, 430, 475, 520, 590], cooking: [0, 10, 25, 55, 75, 100, 140, 170, 200, 250, 285, 320, 370, 405, 440, 500] };
export const topOf = (craft: Craft) => FROM[craft].length;
/** From 1. */
export const levelAt = (craft: Craft, learned: number) => FROM[craft].filter(from => learned >= from).length;
/** The levels that a big jump leads to, and what people are called from there on. */
const BIG = [4, 7, 10, 13, 16] as const;
export type Big = (typeof BIG)[number];
export const isBigJump = (level: number): level is Big => (BIG as readonly number[]).includes(level);
export const bigsOf = (craft: Craft): readonly Big[] => BIG.filter(big => big <= topOf(craft));
const RANKS = ['Apprentice', 'Journeyman', 'Adept', 'Expert', 'Artisan', 'Master'] as const;
export const rankOf = (craft: Craft, level: number) => RANKS[bigsOf(craft).filter(big => level >= big).length]!;
export const titleOf = (craft: Craft, level: number) => `${rankOf(craft, level)} ${CRAFTS[craft].who}`;
// ---- what the levels bring ----
/** Every level of gathering, big ones too, brings more of everything, bigger stacks, and one of these. at: the levels that bring it. luck: how much likelier rare finds are. gold: how much wider the part of each blow is that counts as perfect. sees: finds show on the map from so many tiles further away. pace: how much faster people walk outside fights. */
export const GAINS = { luck: { each: 0.09, at: [2, 5, 8, 11, 14] }, gold: { each: 0.03, at: [3, 6, 9, 12, 15] }, sees: { each: 10, at: [4, 10, 16] }, pace: { each: 0.03, at: [7, 13] } } as const;
type Gain = keyof typeof GAINS;
/** What the levels up to this one add up to. */
const sumOf = (gain: Gain, level: number) => GAINS[gain].at.filter(at => level >= at).length * GAINS[gain].each;
/** How much of the wood and stone in WOODS and ORES a tree or rock gives someone: first at level 1, and more with each level, so that it is about all of it at level 8 and three times the first at level 16. Players read how much more it is than at level 1. `first` is the one number for it: Tobias wanted the base halved. */
export const YIELD = { first: 0.5, more: 1 / 15 } as const;
const yieldAt = (level: number) => YIELD.first + (level - 1) * YIELD.more;
const gatherer = (learned: number) => levelAt('gathering', learned);
export const yieldFrom = (learned: number) => yieldAt(gatherer(learned));
/** Wild plants give everything at level 1 already, and this much more at the last level. */
const PLANTS_GROW = 0.5;
export const plantsFrom = (learned: number) => 1 + PLANTS_GROW * (gatherer(learned) - 1) / (topOf('gathering') - 1);
/** From how many tiles away finds show on the map once they do. Before the first level of `GAINS.sees` none do. */
const SEES = 20;
const seesAt = (level: number) => (level < GAINS.sees.at[0] ? 0 : SEES - GAINS.sees.each + sumOf('sees', level));
type Has = (id: KnackId) => boolean;
/** From how many tiles away finds show on the map, or 0. */
export const seesFrom = (learned: number) => seesAt(gatherer(learned));
/** What people are in the middle of. chain: perfect blows in a row, from one tree or rock to the next. net: how far a Safety net is charged. beat: perfect blows in a row since the last Shockwave. */
export interface Flow { readonly chain: number; readonly net: number; readonly beat: number }
export const NO_FLOW: Flow = { chain: 0, net: 0, beat: 0 };
/** What the picks add is added up, and never multiplied. Tobias's rule. */
const sumIf = (has: Has, all: { readonly [K in KnackId]?: number }) => (Object.entries(all) as [KnackId, number][]).reduce((sum, [id, more]) => sum + (has(id) ? more : 0), 0);
/** How many times as likely rare finds are. */
export const luckFrom = (learned: number, has: Has, { chain }: Flow) => (1 + sumOf('luck', gatherer(learned))) * (1 + sumIf(has, { hot_streak: Math.min(KNACK.chain.most, chain) * KNACK.chain.luck }));
/** How much of everything their picks give them. same: whether it is the same kind as the last thing. */
export const pickedShare = (has: Has, same: boolean) => 1 + sumIf(has, { more_of_same: same ? KNACK.same : 0, bigger_bundles: KNACK.bundles.more });
/** How many times as many of a gathered thing fit in one stack, next to somebody at level 1. Every level counts, big ones too, so that a stack of 30 grows by 2 each time and holds 60 at the last one. Tobias wanted that, and never more slots. */
export const STACKS = { each: 1 / 15 } as const;
const stacksAt = (level: number) => 1 + (level - 1) * STACKS.each;
export const stacksFrom = (learned: number, has: Has) => stacksAt(gatherer(learned)) * (1 + sumIf(has, { big_bundles: KNACK.bundles.stacks, bigger_bundles: KNACK.bundles.stacks }));
/** How many times as fast they walk outside fights, with what boots do on top. The server and the browser both walk with this, so the server says when it changes. */
export const paceFrom = (learned: number, has: Has) => 1 + sumOf('pace', gatherer(learned)) + sumIf(has, { light_feet: KNACK.feet });
/** How many times as wide the gold part of their next blow is. */
export const wideFrom = (learned: number) => 1 + sumOf('gold', gatherer(learned));
/** How many times as hard they hit trees and rocks. */
export const armsFrom = (has: Has) => (has('strong_arms') ? 1 / (1 - KNACK.arms) : 1);
type Blow = 'perfect' | 'good' | 'early' | 'late';
/** What a blow does to what they are in the middle of. blow: what it counts as. saved: a Safety net made it perfect. wave: it sets off a Shockwave. The server and the browser both count with this. */
export function landed({ chain, net, beat }: Flow, blow: Blow, has: Has): { flow: Flow; blow: Blow; saved: boolean; wave: boolean } {
  const saved = blow === 'good' && net >= KNACK.net && has('safety_net'), perfect = saved || blow === 'perfect', beats = perfect ? beat + 1 : 0, wave = beats >= KNACK.wave.every;
  // Any other blow costs half of the streak, a good one too, or there would be nothing for a Safety net to save. Losing only one would keep every streak full for good, see `npm run balance:professions`.
  return { flow: { chain: perfect ? Math.min(KNACK.chain.most, chain + 1) : Math.floor(chain / 2), net: saved ? 0 : perfect ? Math.min(KNACK.net, net + 1) : net, beat: wave ? 0 : beats }, blow: perfect ? 'perfect' : blow, saved, wave: wave && has('shockwave') };
}

/** What every level of cooking brings. It only ever changes the dishes that someone makes, and never how food works on them: Tobias's rule. odds: how likely a dish comes out tasty or delicious at the best kitchen, at level 1 and with each of these levels. back: how likely one ingredient of a dish comes back. batch: how many more of a dish at once. quick: how much faster it is done. lasts: how much longer each dish works for whoever eats it, with every level. */
export const COOK_GAINS = { odds: { tasty: { first: 0.2, each: 0.06 }, delicious: { first: 0.01, each: 0.008 }, at: [2, 5, 8, 11, 14] }, back: { each: 0.02, at: [3, 6, 9, 12, 15] }, batch: { each: 1, at: [4, 10, 16] }, quick: { each: 0.2, at: [7, 13] }, lasts: { each: 0.01 } } as const;
export interface Cook { readonly tasty: number; readonly delicious: number; readonly back: number; readonly batch: number; readonly quick: number; /** In whole hundredths, because it is saved with each dish. */ readonly lasts: number }
const cookAt = (level: number): Cook => {
  const { odds: { tasty, delicious, at }, back, batch, quick, lasts } = COOK_GAINS, times = (some: readonly number[]) => some.filter(one => level >= one).length, better = times(at);
  return { tasty: tasty.first + better * tasty.each, delicious: delicious.first + better * delicious.each, back: times(back.at) * back.each, batch: times(batch.at) * batch.each, quick: 1 + times(quick.at) * quick.each, lasts: Math.round((level - 1) * lasts.each * 100) };
};
/** What someone's cooking level does for their dishes. */
export const cookOf = (learned: number) => cookAt(levelAt('cooking', learned));

/** What every level of farming brings. more: how much more someone harvests, with every level, next to level 1. quick: how much faster grows what they plant. stars: how much likelier Starlit Fruits and heirloom seeds are in what they plant. water: how many more waterings fit in their pail. */
export const FARM_GAINS = { more: { each: 0.07 }, quick: { each: 0.06, at: [2, 5, 8, 11, 14] }, stars: { each: 0.1, at: [3, 6, 9, 12, 15] }, water: { each: 1, at: [4, 7, 10, 13, 16] } } as const;
interface Farmer { readonly more: number; readonly quick: number; readonly stars: number; readonly water: number }
const farmerAt = (level: number): Farmer => { const sum = (gain: 'quick' | 'stars' | 'water') => FARM_GAINS[gain].at.filter(at => level >= at).length * FARM_GAINS[gain].each; return { more: (level - 1) * FARM_GAINS.more.each, quick: sum('quick'), stars: sum('stars'), water: sum('water') }; };
const farmer = (learned: number) => farmerAt(levelAt('farming', learned));
/** How much faster grows what they plant. It adds to what makes a planter faster. */
export const quickFrom = (learned: number, has: Has) => farmer(learned).quick + sumIf(has, { good_soil: KNACK.farm.soil });
/** How many times as likely Starlit Fruits and heirloom seeds are in what they plant. */
export const starsFrom = (learned: number, has: Has) => 1 + farmer(learned).stars + sumIf(has, { lucky_garden: KNACK.farm.lucky });
/** How many times as much they harvest. alike: from a plot or row with only one kind of plant. */
export const harvestFrom = (learned: number, has: Has, alike: boolean) => 1 + farmer(learned).more + sumIf(has, { full_baskets: KNACK.farm.full, one_of_a_kind: alike ? KNACK.farm.alike : 0, fuller_baskets: KNACK.farm.fuller });
/** How many more waterings fit in their pail. */
export const waterFrom = (learned: number) => farmer(learned).water;

// ---- the picks ----
/** Knacks: at each big jump people pick one, and later they can swap it for another.
 * chain: for each perfect blow in a row, how much likelier finds get, how many count at most, and how long the streak waits for the next blow, in milliseconds. net: how many perfect blows charge a Safety net. They needn't be in a row, or it would hardly ever save anything (`npm run balance:professions`). eye: how many times as likely a perfect blow brings the very rarest finds. wave: every how many perfect blows in a row, how far it goes, in tiles, and how hard it hits next to the blow itself. feet: how much faster people walk. double: how many finds are two. better: how many come one rarity higher. same: how much more the same kind again gives. bundles: how much more fits in a stack with each of the two, and how much more the second gives. arms: how many blows it saves. cook: how likely a dish brings another one, how much longer good ones last, how likely the spices come back, how much more honey and edelweiss do, how often a ghost cooks, in milliseconds, how close its chest is, and how many delicious dishes come out exquisite.
 * farm: how far one watering goes, in tiles, how much more a harvest gives with each of three, how much likelier the garden's finds are, how much faster everything grows, every which plant brings a Starlit Fruit, how much of a harvest a ghost brings, how long it leaves ripe plants for people first, in milliseconds, and how far its chest can be, how many plants grow huge and how much those give, how many bring a find from the wild, how many are ripe again at once, and how many of the garden's finds are two. */
export const KNACK = {
  chain: { luck: 0.05, most: 20, waits: 120_000 }, net: 5, eye: 2, wave: { every: 5, reach: 6, hits: 2 },
  feet: 0.2, double: 0.5, better: 0.05, same: 0.4, bundles: { stacks: 0.5, more: 0.2 }, arms: 0.4,
  cook: { another: 0.2, slow: 0.15, saves: 0.5, strong: 0.25, every: 300_000, reach: 2.5, exquisite: 0.5 },
  farm: { pours: 6, full: 0.2, alike: 0.4, fuller: 0.5, lucky: 0.4, soil: 0.25, star: 25, ghost: 0.6, waits: 60_000, reach: 8, giant: 1 / 5, huge: 3, digs: 1 / 12, again: 1 / 5, twins: 0.5 },
} as const;
/** What a swap costs. The first pick is free. */
export const SWAP = { glow_gem: 1 } as const;
const pc = (part: number) => `${Math.round(part * 100)}%`;
/** A chance as people read it, with a half where that matters. */
export const chance = (part: number) => `${part < 0.1 ? Math.round(part * 1000) / 10 : Math.round(part * 100)}%`;
interface Knack { craft: Craft; at: Big; name: string; text: string; /** Its picture. */ item: ItemId }
/** The ids are saved. */
export const KNACKS = {
  // Three ways to gather, for people to mix: a rhythm of perfect blows, exploring, and hauling.
  hot_streak: { craft: 'gathering', at: 4, name: 'Hot streak', text: `Each perfect blow in a row makes rare finds ${pc(KNACK.chain.luck)} likelier, up to twice as likely. Every other blow, a good one too, costs half of that`, item: 'golden_leaf' },
  light_feet: { craft: 'gathering', at: 4, name: 'Light feet', text: `You walk ${pc(KNACK.feet)} faster outside fights`, item: 'cloud_wool' },
  big_bundles: { craft: 'gathering', at: 4, name: 'Big bundles', text: `Stacks of what you gather hold ${pc(KNACK.bundles.stacks)} more`, item: 'deeper_backpack' },
  safety_net: { craft: 'gathering', at: 7, name: 'Safety net', text: `After every ${KNACK.net} perfect blows, your next good one counts as perfect too`, item: 'pick_amber' },
  treasure_map: { craft: 'gathering', at: 7, name: 'Treasure map', text: 'Rocks with ore and the finest trees show on your map', item: 'amber' },
  more_of_same: { craft: 'gathering', at: 7, name: 'More of the same', text: `You get ${pc(KNACK.same)} more from anything of the same kind as the last thing you gathered`, item: 'stone' },
  golden_eye: { craft: 'gathering', at: 10, name: 'Golden eye', text: 'Perfect blows are twice as likely to bring the very rarest finds', item: 'glowing_heartwood' },
  two_for_one: { craft: 'gathering', at: 10, name: 'Two for one', text: 'Half of your rare finds are two instead of one', item: 'blue_egg' },
  bigger_bundles: { craft: 'gathering', at: 10, name: 'Bigger bundles', text: `Stacks hold another ${pc(KNACK.bundles.stacks)} more, and you gather ${pc(KNACK.bundles.more)} more of everything`, item: 'storage_chest' },
  shockwave: { craft: 'gathering', at: 13, name: 'Shockwave', text: `Every ${KNACK.wave.every}th perfect blow in a row also hits all trees and rocks around you, twice as hard`, item: 'pick_silver' },
  one_better: { craft: 'gathering', at: 13, name: 'One better', text: `${Math.round(KNACK.better * 100)} in 100 of your rare finds come one rarity higher`, item: 'silver_acorn' },
  strong_arms: { craft: 'gathering', at: 13, name: 'Strong arms', text: `Trees and rocks take ${pc(KNACK.arms)} fewer blows`, item: 'axe_silver' },
  // Three ways to farm, for people to mix: less work, more of everything, and the garden's finds. What a plant does while it grows goes by who planted it, and what a harvest gives by who harvests.
  cloud_pail: { craft: 'farming', at: 4, name: 'Cloud in a pail', text: 'When you water, all planters around you get water', item: 'pail' },
  full_baskets: { craft: 'farming', at: 4, name: 'Full baskets', text: `Everything you harvest gives ${pc(KNACK.farm.full)} more`, item: 'bellsquash' },
  lucky_garden: { craft: 'farming', at: 4, name: 'Lucky garden', text: `Starlit Fruits and heirloom seeds are ${pc(KNACK.farm.lucky)} likelier in everything you plant`, item: 'heirloom_seed' },
  good_soil: { craft: 'farming', at: 7, name: 'Good soil', text: `Everything you plant grows ${pc(KNACK.farm.soil)} faster`, item: 'planter' },
  one_of_a_kind: { craft: 'farming', at: 7, name: 'One of a kind', text: `When you harvest a garden plot or row with only one kind of plant, it gives ${pc(KNACK.farm.alike)} more`, item: 'garden_plot' },
  star_harvest: { craft: 'farming', at: 7, name: 'Star harvest', text: `Every ${KNACK.farm.star}th plant you harvest brings a Starlit Fruit. Gem plants don’t count`, item: 'starlit_fruit' },
  ghost_gardener: { craft: 'farming', at: 10, name: 'Ghost gardener', text: `A ghost harvests what you planted once it’s ripe, and plants it again. It brings ${pc(KNACK.farm.ghost)} of what you would, into a chest nearby`, item: 'storage_chest' },
  giants: { craft: 'farming', at: 10, name: 'Giants', text: '1 in 5 plants you plant grows huge and gives triple', item: 'giant_melon' },
  in_the_soil: { craft: 'farming', at: 10, name: 'Something in the soil', text: '1 in 12 plants you harvest digs up a rare find from the wild. Gem plants don’t', item: 'golden_acorn' },
  right_back: { craft: 'farming', at: 13, name: 'Right back', text: '1 in 5 plants you harvest is ripe again at once', item: 'unicorn_carrot' },
  fuller_baskets: { craft: 'farming', at: 13, name: 'Fuller baskets', text: `Everything you harvest gives ${pc(KNACK.farm.fuller)} more`, item: 'acorn_squash' },
  twins: { craft: 'farming', at: 13, name: 'Twins', text: 'Half of the Starlit Fruits and heirloom seeds you harvest come twice', item: 'falling_star' },
  // Two ways to cook, for people to mix: cook more, or cook better. All of it is in the dish and works for whoever eats it.
  another_one: { craft: 'cooking', at: 4, name: 'Second helping', text: '1 in 5 dishes you cook brings another one just like it', item: 'dewberry_compote' },
  slow_cooking: { craft: 'cooking', at: 4, name: 'Slow cooking', text: `Tasty and delicious dishes you cook last ${pc(KNACK.cook.slow)} longer`, item: 'grumble_honey' },
  saved_spices: { craft: 'cooking', at: 7, name: 'Saved spices', text: 'Half the time you get the spices and spirit salt of a dish back', item: 'spirit_salt' },
  strong_spices: { craft: 'cooking', at: 7, name: 'Strong spices', text: `Honey and edelweiss do ${pc(KNACK.cook.strong)} more on dishes you cook`, item: 'edelweiss' },
  ghost_cook: { craft: 'cooking', at: 10, name: 'Ghost cook', text: `A ghost makes the last dish you cooked again every ${KNACK.cook.every / 60_000} minutes, as well as you do. It takes everything from a chest beside your cooking station and puts the dish back in`, item: 'cooking_fire' },
  two_tricks: { craft: 'cooking', at: 10, name: 'Two tricks', text: 'You can add two plants as spices to one dish', item: 'clover' },
  third_helping: { craft: 'cooking', at: 13, name: 'Third helping', text: 'Another 1 in 5 dishes you cook brings one more just like it', item: 'gilded_porridge' },
  exquisite: { craft: 'cooking', at: 13, name: 'Exquisite', text: 'Half of your delicious dishes come out exquisite instead: they last 125% longer and are 60% stronger than plain ones', item: 'star_sapphire' },
} as const satisfies Record<string, Knack>;
export type KnackId = keyof typeof KNACKS;
export const KNACK_IDS = Object.keys(KNACKS) as KnackId[];
export const isKnack = (value: unknown): value is KnackId => typeof value === 'string' && Object.hasOwn(KNACKS, value);
export const knacksAt = (craft: Craft, at: Big): KnackId[] => KNACK_IDS.filter(id => KNACKS[id].craft === craft && KNACKS[id].at === at);
/** Whether the last level of a profession lets people pick any one more that they haven't taken, whatever its level. It does where it has no picks of its own, which is Tobias's rule for all three. */
const lastOf = (craft: Craft) => topOf(craft) as Big;
export const isFreeAt = (craft: Craft, at: number) => at === lastOf(craft) && knacksAt(craft, lastOf(craft)).length === 0;
/** The levels where people pick something. */
export const picksOf = (craft: Craft) => bigsOf(craft).filter(at => knacksAt(craft, at).length > 0 || isFreeAt(craft, at));
const atOf = (id: KnackId): Big => KNACKS[id].at;
/** The knack of a level that somebody picked there. A second one of the same level is their free one. */
export const pickedAt = (craft: Craft, at: number, picked: Iterable<KnackId>): KnackId | undefined => [...picked].find(id => KNACKS[id].craft === craft && atOf(id) === at);
/** The one that somebody picked at the last level: the later of two of one level. */
export const freeOf = (craft: Craft, picked: Iterable<KnackId>): KnackId | undefined => { const all = [...picked]; return all.find(id => KNACKS[id].craft === craft && pickedAt(craft, atOf(id), all) !== id); };
/** The big levels where someone could pick and hasn't. */
export const openPicks = (craft: Craft, level: number, picked: Iterable<KnackId>): Big[] => { const all = [...picked]; return picksOf(craft).filter(at => level >= at && !(isFreeAt(craft, at) ? freeOf(craft, all) : pickedAt(craft, at, all))); };
/** What somebody has after they pick this one, and whether that swaps another, or null where they can't. free: for the pick of the last level. The first pick in each place costs nothing. */
export function pickedWith(id: KnackId, free: boolean, level: number, picked: readonly KnackId[]): { picked: KnackId[]; swaps: boolean } | null {
  const { craft } = KNACKS[id], at = atOf(id), own = pickedAt(craft, at, picked), last = freeOf(craft, picked);
  if (picked.includes(id) || level < at || (free && (level < topOf(craft) || !isFreeAt(craft, topOf(craft))))) return null;
  // Whoever hasn't picked anything at its own level yet takes it there, and keeps the other one open.
  if (!own) return { picked: [...picked, id], swaps: false };
  if (free) return { picked: [...picked.filter(other => other !== last), id], swaps: last !== undefined };
  return { picked: picked.map(other => (other === own ? id : other)), swaps: true };
}
/** What somebody keeps at a lower level. Only tests and the lab take levels away. */
export const keptAt = (craft: Craft, level: number, picked: readonly KnackId[]): KnackId[] => { const last = level < topOf(craft) ? freeOf(craft, picked) : undefined; return picked.filter(id => KNACKS[id].craft !== craft || (atOf(id) <= level && id !== last)); };

// ---- in words ----
/** What the jump to this level brings, for players. */
export function bringsAt(craft: Craft, level: number): string {
  const names = isBigJump(level) ? knacksAt(craft, level).map(id => KNACKS[id].name) : [], pick = names.length ? `Pick one: ${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : isFreeAt(craft, level) ? 'Pick any one more that you haven’t taken yet' : '';
  if (craft === 'cooking') {
    const was = cookAt(level - 1), now = cookAt(level);
    const also = now.tasty > was.tasty ? `at the best kitchen ${chance(now.tasty)} come out tasty, not ${chance(was.tasty)}, and ${chance(now.delicious)} delicious, not ${chance(was.delicious)}` : now.back > was.back ? `you have ${pc(COOK_GAINS.back.each)} more chance to get an ingredient back` : now.batch > was.batch ? 'you can cook 1 more of a dish at once' : `you cook ${pc(COOK_GAINS.quick.each)} faster`;
    return `${pick ? `${pick}. Also dishes` : 'Dishes'} you cook last ${pc(COOK_GAINS.lasts.each)} longer, and ${also}`;
  }
  if (craft === 'farming') {
    const was = farmerAt(level - 1), now = farmerAt(level);
    const also = now.quick > was.quick ? `everything you plant grows ${pc(FARM_GAINS.quick.each)} faster` : now.stars > was.stars ? `Starlit Fruits and heirloom seeds are ${pc(FARM_GAINS.stars.each)} likelier in what you plant` : 'your pail holds one more watering';
    return `${pick ? `${pick}. Also you` : 'You'} harvest ${pc(FARM_GAINS.more.each)} more, and ${also}`;
  }
  const gain = (Object.keys(GAINS) as Gain[]).find(id => (GAINS[id].at as readonly number[]).includes(level));
  const also = gain && { luck: `rare finds are ${pc(GAINS.luck.each)} likelier`, gold: `you have ${pc(GAINS.gold.each)} more time for a perfect blow`, sees: `finds show on your map from ${seesAt(level)} tiles away`, pace: `you walk ${pc(GAINS.pace.each)} faster outside fights` }[gain];
  return `${pick ? `${pick}. Also you` : 'You'} gather ${pc(YIELD.more / YIELD.first)} more wood and stone and ${pc(PLANTS_GROW / (topOf(craft) - 1))} more from wild plants, stacks hold ${Math.round(STACK * STACKS.each)} more${also ? `, and ${also}` : ''}`;
}
/** What the levels have brought so far, for players, or nothing yet. */
export function smallsText(craft: Craft, level: number): string {
  if (craft === 'cooking') {
    const { tasty, delicious, back, batch, quick, lasts } = cookAt(level);
    return [`At the best kitchen ${chance(tasty)} of your dishes come out tasty and ${chance(delicious)} delicious`, ...(lasts ? [`they last ${lasts}% longer`] : []), ...(back ? [`you have a ${pc(back)} chance to get an ingredient back`] : []), ...(batch ? [`you can cook ${batch} more of a dish at once`] : []), ...(quick > 1 ? [`you cook ${pc(quick - 1)} faster`] : [])].join(', ');
  }
  if (level < 2) return '';
  if (craft === 'farming') {
    const { more, quick, stars, water } = farmerAt(level);
    return [`You harvest ${pc(more)} more than at level 1`, `everything you plant grows ${pc(quick)} faster`, ...(stars ? [`Starlit Fruits and heirloom seeds are ${pc(stars)} likelier in it`] : []), ...(water ? [`your pail holds ${water} more waterings`.replace('1 more waterings', '1 more watering')] : [])].join(', ');
  }
  const luck = sumOf('luck', level), gold = sumOf('gold', level), pace = sumOf('pace', level), sees = seesAt(level);
  return [`You gather ${pc((level - 1) * YIELD.more / YIELD.first)} more wood and stone than at level 1`, `wild plants give you ${pc(PLANTS_GROW * (level - 1) / (topOf(craft) - 1))} more`, `stacks hold ${Math.round(STACK * (stacksAt(level) - 1))} more`, ...(sees ? [`finds show on your map from ${sees} tiles away`] : []), ...(luck ? [`rare finds are ${pc(luck)} likelier`] : []), ...(gold ? [`you have ${pc(gold)} more time for a perfect blow`] : []), ...(pace ? [`you walk ${pc(pace)} faster outside fights`] : [])].join(', ');
}

// ---- what teaches ----
/** Points for the first tree or rock of a kind, on top of what each gives. */
export const FIRST_OF_KIND = 5;
/** Points for a tree or rock by its kind, and for doing it well. Whoever helped learns as much. */
export const TREE_TEACHES = { birch: 1, oak: 2, redwood: 3, golden: 4, moon: 5, ember: 5 } as const;
export const ROCK_TEACHES = { stone: 1, amber: 2, dawnsilver: 3, rose_quartz: 4, nightglass: 5 } as const;
export const WELL_TEACHES = 1;
/** Points for each plant that people harvest at home: more for one that takes at least a day of the game. Gem plants are ready so fast that they teach only a little, and their first one nothing extra. */
export const HARVEST_TEACHES = { quick: 1, slow: 2, gem: 0.25 } as const;
/** Points for what people find in the wild. What lies around everywhere, such as branches and stones, teaches nothing. */
export const FIND_TEACHES = { plant: 1, hideaway: 2, rare: 2, common: 1 } as const;
