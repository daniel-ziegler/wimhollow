// Cutting wood, in worlds with gear: the trees, the axes, and how a blow is judged by its timing. The server decides with this, and the browser shows a blow with it at once.
// A light swings past the trunk. People strike when it is on the gold part, and after every hit it gets a new speed that nobody can foresee.
import { GRANDS } from './areas-map';
import { oakFoot } from './forest';
import type { ItemId, Items } from './items';
import type { Land } from './land';
import type { Scenery } from './map';
import { CLOVER } from './mining';
import { mix } from './numbers';

/** From the first to the last level: the green trees of the forest, the purple trees of the Hollow, and the white birches. The words are older than that, and saved worlds hold them in the names of items: 'birch' is a green tree, and 'redwood' a birch. */
export type Wood = 'birch' | 'oak' | 'redwood';
export interface WoodInfo {
  name: string;
  /** Shows on a Treasure map. */ prized?: true;
  many: string; /** The axe that it takes at least, from 1 to 3. */ level: number;
  /** What everyone who helped gets, and how much more of its wood whoever cut it well. */ gives: Items; wood: ItemId; well: number;
  /** How much work it is. */ tough: number; /** How much time it leaves for a good or perfect blow. */ eases: number;
  /** How often something falls out of it. */ hides: number; /** How long it takes until it is back, in milliseconds. */ back: number;
}
export const WOODS: Readonly<Record<Wood, WoodInfo>> = {
  birch: { name: 'Tree', many: 'green trees', level: 1, gives: { birch_wood: 3, branch: 5 }, wood: 'birch_wood', well: 1, tough: 0.7, eases: 1.15, hides: 0.7, back: 10 * 60_000 },
  oak: { name: 'Purple tree', many: 'the purple trees', level: 2, gives: { oak_wood: 3, branch: 4 }, wood: 'oak_wood', well: 1, tough: 1.2, eases: 1, hides: 1, back: 15 * 60_000 },
  redwood: { name: 'Birch', many: 'the white birches', level: 3, prized: true, gives: { redwood: 3, branch: 4 }, wood: 'redwood', well: 1, tough: 1.7, eases: 0.85, hides: 1.5, back: 20 * 60_000 },
};
export const WOOD_IDS = Object.keys(WOODS) as Wood[];

// ---- which trees ----
/** Every tree that grows in the world, by its number in the land. */
export interface Tree { readonly id: number; readonly x: number; readonly z: number; readonly wood: Wood; readonly item: Scenery; /** How wide its trunk is for walking. */ readonly wide: number }
/** What a tree gives, or null for anything that nobody can cut. The giant trees are among those. */
export function woodOf({ kind, look }: Scenery): Wood | null {
  if (kind === 'oak') return 'birch';
  if (kind === 'hollowtree') return 'oak';
  return kind === 'grand' && GRANDS[look!]!.key.startsWith('birch') ? 'redwood' : null;
}
export const isGiant = ({ kind, look }: Scenery) => kind === 'grand' && GRANDS[look!]!.key.startsWith('trunk');
export const nameOf = ({ wood }: Tree) => WOODS[wood].name;
const known = new WeakMap<Land['map'], ReadonlyMap<number, Tree>>();
/** All trees of a land that can be cut, standing or not. */
export function treesOf({ map }: Pick<Land, 'map'>): ReadonlyMap<number, Tree> {
  let all = known.get(map);
  if (!all) {
    const found = new Map<number, Tree>();
    for (const item of map.scenery) { const wood = woodOf(item); if (wood) found.set(item.id, { id: item.id, x: item.x, z: item.z, wood, item, wide: item.kind === 'oak' ? oakFoot(item) : item.kind === 'grand' ? GRANDS[item.look!]!.foot * item.size : item.radius }); }
    known.set(map, all = found);
  }
  return all;
}
/** Closed brambles this near hold a tree. Those trees are part of the hedge, and without them people could walk around the first puzzle. */
const HOLDS = 2;
export function isHeld(land: Land, { x, z, wide }: Tree): boolean {
  const far = Math.ceil(HOLDS + wide), tx = Math.floor(x), tz = Math.floor(z);
  for (let b = -far; b <= far; b++) for (let a = -far; a <= far; a++) for (const t of land.thingsOn(tx + a, tz + b)) if (t.kind === 'bramble' && !t.state.open && Math.hypot(t.x - x, t.z - z) < HOLDS + wide) return true;
  return false;
}

export interface AxeInfo { level: number; /** How hard it hits next to the first one. */ bite: number; /** How much more time it leaves. */ steady: number; /** How hard a perfect blow strikes a second time. */ twice: number }
/** From the worst to the best. People use the best one in their bag. */
export const AXES = {
  axe_stone: { level: 1, bite: 1, steady: 1, twice: 0 }, axe_amber: { level: 2, bite: 1.35, steady: 1.2, twice: 0 }, axe_silver: { level: 3, bite: 1.7, steady: 1.4, twice: 0.6 },
} as const satisfies { readonly [I in ItemId]?: AxeInfo };
export type AxeId = keyof typeof AXES;
export const AXE_IDS = Object.keys(AXES) as AxeId[];
export const bestAxe = (bag: Readonly<Items>): AxeId | null => [...AXE_IDS].reverse().find(id => bag[id]) ?? null;
/** The first axe that is good enough for a tree. */
export const axeFor = (wood: Wood): AxeId => AXE_IDS.find(id => AXES[id].level >= WOODS[wood].level)!;
export const cuts = (axe: AxeId | null, wood: Wood) => axe !== null && AXES[axe].level >= WOODS[wood].level;

// ---- the light ----
/** shortest and longest: the speeds that a light can get, from one time through the trunk to the next in milliseconds. hard: how hard a perfect blow is. apart: a new speed differs from the last by at least this much, so that everyone notices it. bigs: how many of all blows are big. */
export const PACE = { quick: { shortest: 440, longest: 700, hard: 1.4 }, big: { shortest: 820, longest: 1080, hard: 3.6 }, bigs: 0.3, apart: 110 } as const;
export const isBig = (long: number) => long >= PACE.big.shortest;
export const isPace = (long: unknown): long is number => typeof long === 'number' && long >= PACE.quick.shortest && long <= PACE.big.longest;
/** Nobody can tell what comes next: big or quick, and how fast. */
export function newPace(last: number, random: () => number): number {
  const { shortest, longest } = PACE[random() < PACE.bigs ? 'big' : 'quick'];
  let long: number; do long = mix(shortest, longest, random()); while (Math.abs(long - last) < PACE.apart);
  return long;
}
/** wider, below: how many times as wide somebody's level makes the gold part. gold and right: how far beside the middle is still perfect, and good, in milliseconds, and never more than a share of the way from one time through the trunk to the next. */
const TIME = { gold: 80, right: 180, goldShare: 0.2, rightShare: 0.36 } as const;
export function windowsOf(long: number, wood: Wood, axe: AxeId, wider = 1) {
  const wide = WOODS[wood].eases * AXES[axe].steady, right = Math.min(TIME.right * wide, long * TIME.rightShare);
  return { gold: Math.min(right, Math.min(TIME.gold * wide, long * TIME.goldShare) * wider), right };
}

// ---- a blow ----
export type Grade = 'perfect' | 'good' | 'early' | 'late';
export const isGood = (grade: Grade) => grade === 'perfect' || grade === 'good';
/** off: how many milliseconds after the middle people struck, or less than 0 before it. */
export function gradeOf(off: number, long: number, wood: Wood, axe: AxeId, wider = 1): Grade { const { gold, right } = windowsOf(long, wood, axe, wider), far = Math.abs(off); return far <= gold ? 'perfect' : far <= right ? 'good' : off < 0 ? 'early' : 'late'; }
/** Milliseconds. hit and miss: how long the light stands still where you struck. rests: after this long without a blow, a row of perfect ones is over. late: how much sooner than that a blow may reach the server. */
export const HELD = { hit: 380, miss: 520, rests: 8000, late: 150 } as const;
/** How soon after the last blow the next one of a grade can come: the light has to come back first, and it is closest after a blow that was off. */
export const soonest = (long: number, grade: Grade) => HELD.hit - HELD.late + long * (grade === 'perfect' ? 0.3 : grade === 'good' ? 0.14 : 0);
/** How much stronger each perfect one in a row makes the next. */
export const POWER = [1, 1.25, 1.5, 1.8, 2.1] as const;
/** The work that an oak of plain toughness takes, and the largest share of a tree that one strike does, so that the best axe still has a few to enjoy. */
const NEEDS = 18, MOST = 0.2;
/** before: how many perfect blows came right before. */
export const hardOf = (grade: Grade, long: number, before: number) => { const { hard } = PACE[isBig(long) ? 'big' : 'quick']; return grade === 'perfect' ? hard * POWER[Math.min(before, POWER.length - 1)]! : grade === 'good' ? hard * 0.6 : 0.4; };
/** The share of a whole tree that a blow does. */
export function workOf(grade: Grade, long: number, before: number, wood: Wood, axe: AxeId): number {
  const { bite, twice } = AXES[axe], once = Math.min(MOST, hardOf(grade, long, before) * bite / (NEEDS * WOODS[wood].tough));
  return once * (grade === 'perfect' ? 1 + twice : 1);
}
/** From here on a tree falls. */
export const DONE = 0.995;
/** What a felled tree leaves. A few blows take it away for good, without the light, and then the tree never comes back. apart and rests: the milliseconds that lie at least between two blows, and after the last blow until its stump can be struck, which is while the tree falls, because Tobias wants it so. */
export const STUMP = { blows: 3, apart: 300, rests: 450, gives: 1 } as const;
/** Whoever has at least this share of perfect blows on a tree gets more of its wood. */
export const WELL = 0.6;
export const givesOf = (wood: Wood, well: boolean): Items => { const { gives, wood: item, well: more } = WOODS[wood]; return well ? { ...gives, [item]: (gives[item] ?? 0) + more } : { ...gives }; };
/** How close people stand, from the middle of the trunk. */
export const reachOf = ({ wide }: Tree) => Math.max(1.75, wide + 1.35);

// ---- what falls out of a tree ----
/** From the least rare to the rarest. */
export const RARITIES = ['uncommon', 'rare', 'superb', 'epic'] as const;
export type Rarity = (typeof RARITIES)[number];
/** Always on top of the wood. The uncommon one of the better trees is one more piece of it. Recipes take the uncommon and rare ones. Strong patches take the rarest, as they do the finds of mining. Weapons of a third tier will too. */
export const FINDS = {
  birch: { uncommon: 'bark_curl', rare: 'owl_feather', superb: 'blue_egg', epic: 'golden_leaf' },
  oak: { uncommon: 'oak_wood', rare: 'golden_acorn', superb: 'glow_mushroom', epic: 'silver_acorn' },
  redwood: { uncommon: 'redwood', rare: 'red_resin', superb: 'ember_feather', epic: 'glowing_heartwood' },
} as const satisfies Record<Wood, Record<Rarity, ItemId>>;
/** A second rare find, as likely as the first. */
const SECOND: { readonly [W in Wood]?: ItemId } = { oak: 'clover' };
/** What fell out. chance: from 0 to 1, and only matters where there are two rare finds. */
export const findOf = (wood: Wood, rarity: Rarity, chance: number): ItemId => (rarity === 'rare' && chance < 0.5 && SECOND[wood]) || FINDS[wood][rarity];
/** How many of each fall out of one whole tree, with the first axe, no luck, and only good blows. */
const ODDS: Record<Rarity, number> = { uncommon: 1 / 8, rare: 1 / 40, superb: 1 / 500, epic: 1 / 1000 };
/** How many times as likely each gets with an axe and with a perfect blow. CLOVER comes on top. */
export const BETTER: Record<Rarity, { axe: Record<AxeId, number>; perfect: number }> = {
  uncommon: { axe: { axe_stone: 1, axe_amber: 1.25, axe_silver: 1.6 }, perfect: 2 }, rare: { axe: { axe_stone: 1, axe_amber: 1.4, axe_silver: 2 }, perfect: 2.4 },
  superb: { axe: { axe_stone: 1, axe_amber: 1.7, axe_silver: 3 }, perfect: 2.8 }, epic: { axe: { axe_stone: 1, axe_amber: 2, axe_silver: 4 }, perfect: 3.125 },
};
/** A blow at the wrong time shakes little loose. */
const MISSED = 0.3;
/**
 * The chance that one blow shakes something loose. It goes with the work that the blow does, so fewer and harder blows bring just as much as many weak ones, and a better axe and a perfect blow bring more on top of that.
 * An axe that needs half the blows therefore finds more than twice as much with each. work: what `workOf` says.
 */
export function oddsOf(work: number, grade: Grade, wood: Wood, axe: AxeId, lucky: boolean, luck = 1): Record<Rarity, number> {
  const of = (r: Rarity) => Math.min(0.5, luck * work * ODDS[r] * WOODS[wood].hides * BETTER[r].axe[axe] * (lucky ? CLOVER : 1) * (grade === 'perfect' ? BETTER[r].perfect : grade === 'good' ? 1 : MISSED));
  return { uncommon: of('uncommon'), rare: of('rare') * (SECOND[wood] ? 2 : 1), superb: of('superb'), epic: of('epic') };
}
/** chance: from 0 to 1. */
export function roll(odds: Record<Rarity, number>, chance: number): Rarity | null { for (const r of [...RARITIES].reverse()) { if (chance < odds[r]) return r; chance -= odds[r]; } return null; }
