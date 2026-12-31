// Where the light swings past a tree, and where a rock glints: people time their blows by it, so nothing of Wim's and nobody's name may cover it.
// companion.ts keeps Wim itself beside it, and ui/features/wim-bubble.ts its words. view/people.ts leaves out names there.
import type * as THREE from 'three';
import { choppingOf } from './chopping/chopping';
import type { Game } from './game';
import { miningOf } from './mining/mining';

/** A part of the picture around a spot in the world, whose height is counted from the ground there: how far it reaches to each side, and from how low to how high, in tiles on the screen. */
export interface Clear { readonly at: THREE.Vector3; readonly half: number; readonly low: number; readonly high: number }

/** What you time your blows by now, or null. */
export const keepClear = (game: Game): Clear | null => choppingOf(game).clear ?? miningOf(game).clear;
/** The same, but only while the light really swings or a rock glints, so that names don't go beside every tree. */
export const timedNow = (game: Game): Clear | null => { const trees = choppingOf(game); return trees.swings ? trees.clear : miningOf(game).clear; };
