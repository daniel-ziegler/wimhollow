// The builds that people can go after, such as shadow: which patches belong to one, what teaches each, and where its things are. Only on trial, see features/builds.ts.
// Nothing is drawn by chance: a material teaches what it is for, the first time somebody has it. One place never gives a whole build. Its later pieces turn up elsewhere, and until then people only have a hint.
import type { AreaId } from './areas-map';
import type { Wood } from './chopping';
import type { ItemId, Items, RecipeId } from './items';
import type { ImpKind } from './features/kinds';
import type { Ore } from './mining';

export interface Piece {
  readonly patch: ItemId & RecipeId; /** Having this for the first time teaches it. */ readonly taughtBy: ItemId; readonly area: AreaId;
  /** What it does, in a few plain words. */ readonly gets: string;
  /** What people read while they don't know it yet, and the goal for whoever follows that. */ readonly hint: string; readonly goal: string;
}
export interface Build { readonly id: string; readonly name: string; readonly gets: string; readonly pieces: readonly Piece[] }
export const BUILDS = [
  {
    id: 'shadow', name: 'Shadow', gets: 'Pile shadow up on one enemy. It takes more and more damage, and soon a shadow copies your blows.',
    pieces: [
      { patch: 'shadow_patch', taughtBy: 'moon_moss', area: 'shelves', gets: 'Your hits put shadow on an enemy', hint: 'Moon moss grows on the Shelf Stumps, and what lives there is covered in it.', goal: 'Look for Moon moss on the Shelf Stumps' },
      { patch: 'wind_patch', taughtBy: 'whirl_feather', area: 'puffs', gets: 'Wind makes shadow up to 25% stronger', hint: 'Something makes shadow stronger. The Whirligills in the Puffball Field carry it.', goal: 'Beat a Whirligill in the Puffball Field' },
      { patch: 'night_owl', taughtBy: 'ember_feather', area: 'birches', gets: 'Each shadow counts half as much again', hint: 'Someone who sees best at night. They say it was last heard far away, where the trees are white.', goal: 'Find out who calls in the Birch Grove' },
    ],
  },
] as const satisfies readonly Build[];

/** The worlds where materials teach the pieces of a build, so chance never does (features/teaching.ts). The other patches still come as a surprise. */
export const BY_MATERIAL = new WeakSet<object>();
export const isPiece = (recipe: string) => BUILDS.some(({ pieces }) => pieces.some(p => p.patch === recipe));

/** Where each of their materials is, in words. */
export const WHERE: { readonly [I in ItemId]?: string } = {
  moon_moss: 'Shelf Stumps, on the ground and on enemies', glowcap: 'Mushroom Hollow and around it', owl_feather: 'Green trees, or the camp in the Shelf Stumps', whirl_feather: 'Whirligills, Puffball Field', reed: 'Beside water, most at Boulder Brook', brook_flax: 'Boulder Brook, behind Ondalo’s beach',
  branch: 'On the ground in the forest, and from trees', stone: 'On the ground, and from rocks', birch_wood: 'Green trees', oak_wood: 'Purple trees in the Mushroom Hollow', amber: 'Amber rocks', bark_curl: 'Green trees', glow_gem: 'Plant gem seeds and pick what grows', beeswax: 'Grumblehives, most in the Giant Flowers', bell_petal: 'Bellstilts, Glowing Deeps',
  ember_feather: 'White birches, or the camp in the Birch Grove', pale_silk: 'Veteran enemies', blue_silk: 'Elite enemies, or 4 pale silk', violet_silk: 'Bosses, the camp in the Birch Grove, or 4 blue silk',
};

/** Finds that only luck brings, which are certain after so many trees or rocks without one: what it falls out of, and after how many. Only on trial, too. */
export const SURE = {
  bark_curl: { of: 'birch', after: 6 }, owl_feather: { of: 'birch', after: 12 }, ember_feather: { of: 'redwood', after: 15 }, star_iron: { of: 'stone', after: 8 }, blue_amber: { of: 'amber', after: 6 },
} as const satisfies { readonly [I in ItemId]?: { readonly of: Wood | Ore; readonly after: number } };
export type SureId = keyof typeof SURE;
export const SURE_IDS = Object.keys(SURE) as SureId[];
export const isSure = (item: ItemId): item is SureId => Object.hasOwn(SURE, item);

/** The camps of the trial: near which point one stands, who guards its chest, and what that gives. rank: 2 is a Veteran and 3 an Elite. */
export const BUILD_CAMPS: readonly { readonly id: string; readonly area: AreaId; readonly near: readonly [x: number, z: number]; readonly guards: readonly (readonly [ImpKind, rank: number])[]; readonly gives: Items; /** Only there with `&choice`. */ readonly choice?: true }[] = [
  { id: 'build-stumps', area: 'shelves', near: [470, 478], guards: [['imp', 2], ['imp', 3], ['imp', 2]], gives: { moon_moss: 2, owl_feather: 1, blue_silk: 2 } },
  { id: 'build-birches', area: 'birches', near: [452, 70], guards: [['whirl', 2], ['imp', 3], ['whirl', 2]], gives: { ember_feather: 1, owl_feather: 1, violet_silk: 3 } },
  { id: 'build-puffs', area: 'puffs', near: [488, 398], guards: [['whirl', 2], ['imp', 3], ['whirl', 2]], gives: { whirl_feather: 2, blue_silk: 2 }, choice: true },
  { id: 'build-caps', area: 'caps', near: [388, 498], guards: [['totter', 2], ['imp', 3], ['totter', 2]], gives: { wobble_stone: 2, blue_silk: 2 }, choice: true },
];
/** Ideas for what to do next, on trial with `&choice`: nobody finds these, people pick one by a short moving picture of it, and whatever is hard brings it closer, wherever it is. */
export interface Idea { readonly id: string; readonly name: string; readonly patches: readonly (ItemId & RecipeId)[]; /** Everything counts twice here. */ readonly home?: AreaId; /** It goes well with these patches, so whoever has one is offered it first. */ readonly suits?: readonly ItemId[] }
export const IDEAS = [
  { id: 'fire', name: 'Throw fireballs', patches: ['woodpecker', 'fireball_patch'], home: 'birches', suits: ['fire_patch'] },
  { id: 'shadow', name: 'A shadow fights with you', patches: ['shadow_patch'], home: 'shelves', suits: ['wind_patch'] },
  { id: 'lightning', name: 'Call down lightning', patches: ['lightning_patch'], suits: ['knife_patch'] },
  { id: 'wind', name: 'Slow them with wind', patches: ['wind_patch'], home: 'puffs', suits: ['shadow_patch', 'lightning_patch'] },
  { id: 'top', name: 'End with a big spin', patches: ['spinning_top'], suits: ['shadow_patch'] },
  { id: 'knives', name: 'Knives fly from your hits', patches: ['woodpecker', 'knife_patch'], suits: ['woodpecker', 'spinning_top'] },
] as const satisfies readonly Idea[];
export type IdeaId = (typeof IDEAS)[number]['id'];
export const isIdea = (id: unknown): id is IdeaId => IDEAS.some(i => i.id === id);
/** How many stitches each takes, and what brings how many: an enemy by its rank, and the chest of a camp. */
export const STITCHES = { needs: 10, veteran: 1, elite: 2, master: 4, chest: 4 } as const;

/** Patches that Ondalo has on trial (`&stall`), each for one thing from one place, so that its price already says where to go. */
export const STALL = { shadow_patch: { moon_moss: 6 }, wind_patch: { whirl_feather: 2 }, lightning_patch: { amber: 6 } } as const satisfies { readonly [R in ItemId & RecipeId]?: Items };
export type StallPatch = keyof typeof STALL;
export const STALL_IDS = Object.keys(STALL) as StallPatch[];
export const isStallPatch = (value: unknown): value is StallPatch => typeof value === 'string' && Object.hasOwn(STALL, value);
/** The worlds where it has them. */
export const HAS_STALL = new WeakSet<object>();

/** What the browser hears: which enemies are covered in shadow. stall: whether Ondalo has the patches of `STALL` instead of the page of builds. `left`, to one person: after how many more trees or rocks a find is certain. */
export type BuildsNews = { readonly on: true; readonly dark: readonly number[]; readonly stall: boolean } | { /** What this person works toward, how far each is, and what they have just finished. */ readonly work: IdeaId | null; readonly made: { readonly [I in IdeaId]?: number }; readonly done?: IdeaId } | { readonly left: { readonly [I in SureId]: number } };
