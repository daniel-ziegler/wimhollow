// The builds that people can go after, such as shadow: which patches belong to one, what teaches each, and where its things are. Only on trial, see features/builds.ts.
// Nothing is drawn by chance: a material teaches what it is for, the first time somebody has it. One place never gives a whole build. Its later pieces turn up elsewhere, and until then people only have a hint.
import type { AreaId } from './areas-map';
import type { ItemId, Items, RecipeId } from './items';
import type { ImpKind } from './features/kinds';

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
  moon_moss: 'Shelf Stumps, on the ground and on enemies', glowcap: 'Mushroom Hollow and around it', owl_feather: 'Green trees, or the camp in the Shelf Stumps', whirl_feather: 'Whirligills, Puffball Field', reed: 'Beside water, most at Boulder Brook',
  ember_feather: 'White birches, or the camp in the Birch Grove', pale_silk: 'Veteran enemies', blue_silk: 'Elite enemies, or 4 pale silk', violet_silk: 'Bosses, the camp in the Birch Grove, or 4 blue silk',
};

/** The camps of the trial: near which point one stands, who guards its chest, and what that gives. rank: 2 is a Veteran and 3 an Elite. */
export const BUILD_CAMPS: readonly { readonly id: string; readonly area: AreaId; readonly near: readonly [x: number, z: number]; readonly guards: readonly (readonly [ImpKind, rank: number])[]; readonly gives: Items }[] = [
  { id: 'build-stumps', area: 'shelves', near: [470, 478], guards: [['imp', 2], ['imp', 3], ['imp', 2]], gives: { moon_moss: 2, owl_feather: 1, blue_silk: 2 } },
  { id: 'build-birches', area: 'birches', near: [452, 70], guards: [['whirl', 2], ['imp', 3], ['whirl', 2]], gives: { ember_feather: 1, owl_feather: 1, violet_silk: 3 } },
];
/** What the browser hears: which enemies are covered in shadow. */
export type BuildsNews = { readonly on: true; readonly dark: readonly number[] };
