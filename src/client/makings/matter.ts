// What every combat effect is made from: what things are made of, what an element does to such things, and how a blow lands. Only descriptions and numbers, each said once.
// mix.ts puts them together by rules, so no pair of them is designed by hand. A new material, element, weapon or enemy needs one line here, and docs/guide/makings.md says how.
import type { Element } from '../pack/look';
import type { WeaponName } from '../../rules/features/combat';
import type { ImpKind } from '../../rules/features/kinds';
import type { ItemId } from '../../rules/items';

export type Range = readonly [least: number, most: number];
/** A small thing that flies off. many: for a plain cut. fast: how fast it sets off, where 1 is as fast as the blow sends it. up: how fast it rises at first. falls: how fast it is pulled down, and below 0 it floats up. drag: how soon it slows.
 * sways: how far it drifts from side to side. life: in seconds. size: in tiles. shape: how long it is each way. puffs: 1 swells and shrinks again, 0 only shrinks. */
export interface Piece { many: number; fast: number; up: Range; falls: number; drag: number; sways: number; life: Range; size: Range; shape: readonly [number, number, number]; puffs: number }
const piece = (many: number, p: Partial<Piece> & Pick<Piece, 'up' | 'falls' | 'drag' | 'life' | 'size' | 'shape'>): Piece => ({ many, fast: 1, sways: 0, puffs: 0, ...p });
/** Sorts of pieces that many things share. The numbers are those that enemies have always had. */
export const PIECES = {
  petal: piece(9, { falls: 9, drag: 2.6, up: [1.2, 3.6], life: [0.45, 0.8], size: [0.055, 0.105], shape: [1, 0.3, 1.7] }),
  dust: piece(4, { falls: 0, drag: 5, up: [0.5, 0.5], life: [0.25, 0.45], size: [0.09, 0.15], shape: [1, 1, 1], puffs: 1 }),
  leaf: piece(4, { falls: 2.4, drag: 2.4, up: [0.8, 2.6], life: [0.8, 1.6], size: [0.07, 0.12], shape: [1, 0.2, 1.7], sways: 0.55 }),
  chip: piece(5, { falls: 13, drag: 1.2, up: [1.8, 4], life: [0.4, 0.65], size: [0.05, 0.085], shape: [0.6, 0.4, 2.3] }),
  drop: piece(6, { falls: 14, drag: 1, up: [1.4, 3.2], life: [0.35, 0.65], size: [0.045, 0.085], shape: [1, 1.25, 1] }),
  wool: piece(8, { fast: 0.8, falls: 1.5, drag: 4.2, up: [0.7, 1.9], life: [0.7, 1.25], size: [0.075, 0.14], shape: [1, 0.85, 1.1], sways: 0.3 }),
  spore: piece(8, { fast: 0.8, falls: -0.3, drag: 4, up: [0.3, 1], life: [0.55, 1], size: [0.05, 0.1], shape: [1, 1, 1], sways: 0.35, puffs: 1 }),
} as const satisfies Record<string, Piece>;
export type PieceSort = keyof typeof PIECES;

/** What something is like, each from 0 to 1. An element works on these and never asks what it is, so that it knows what to do with things that nobody has thought of yet.
 * hard: rings and splinters. shines: throws light back. glows: gets red hot, instead of burning. burns: catches fire. leads: lightning runs through it. lives: grows and heals. wet: puts fire out and freezes. */
export interface Traits { hard: number; shines: number; glows: number; burns: number; leads: number; lives: number; wet: number }
export type Trait = keyof Traits;
/** From its shade to its edge of light. */
export type Four = readonly [deep: number, middle: number, bright: number, core: number];
export interface Matter extends Traits { name: string; colors: Four; /** What comes off it, how many for a plain blow, and in its own colors if they aren't these. */ gives: readonly (readonly [sort: PieceSort, many: number, colors?: readonly number[]])[] }
const matter = (name: string, colors: Four, gives: Matter['gives'], traits: Partial<Traits>): Matter => ({ name, colors, gives, hard: 0, shines: 0, glows: 0, burns: 0, leads: 0, lives: 0, wet: 0, ...traits });

/** What a weapon's material breaks into. Each is drawn in its own way in view/features/hit-looks.ts. part: of all pieces, from 0 to 1. long and wide in tiles, fast in tiles a second, life in seconds. */
export type Shred = 'needle' | 'spine' | 'fluff' | 'dot' | 'chip' | 'shard';
export interface Sort { shape: Shred; part: number; long: number; wide: number; fast: number; falls: number; drag: number; life: number }
export interface Stuff extends Matter { sorts: readonly Sort[]; /** Thorns, hairs or fibres stand off it. Without them it is smooth and breaks along straight lines. */ rough: boolean }
const stuff = (name: string, colors: Four, rough: boolean, sorts: readonly Sort[], traits: Partial<Traits>): Stuff => ({ ...matter(name, colors, [], traits), rough, sorts });
/** What weapons are made of. */
export const MATERIALS = {
  /** Cold and clean: fine bright splinters with a facet that catches the light as they turn. The colors are those of gear/dawnsilver.ts, a little deeper in the shade so that they show on grass. */
  silver: stuff('Silver', [0x4a5878, 0xa3b1c8, 0xd9e3ee, 0xfafdff], false, [{ shape: 'needle', part: 1, long: 0.2, wide: 0.045, fast: 7.5, falls: 9, drag: 3.4, life: 0.42 }], { hard: 0.9, shines: 1, glows: 1, leads: 1 }),
  /** Green spines that shoot out straight, and purple down that hangs in the air after them. */
  thistle: stuff('Thistle', [0x2f5a3c, 0x5f9a4e, 0xb583d6, 0xf0d3f5], true, [{ shape: 'spine', part: 0.55, long: 0.15, wide: 0.036, fast: 7, falls: 10, drag: 3.6, life: 0.4 }, { shape: 'fluff', part: 0.45, long: 0.13, wide: 0.13, fast: 4.4, falls: 0.8, drag: 4.6, life: 0.8 }], { hard: 0.25, burns: 1, leads: 0.35, lives: 1, wet: 0.15 }),
  wood: stuff('Wood', [0x5f3943, 0x8a5240, 0xb0714a, 0xf0c890], true, [{ shape: 'chip', part: 1, long: 0.14, wide: 0.045, fast: 6, falls: 13, drag: 2, life: 0.5 }], { hard: 0.45, burns: 0.9, leads: 0.1, lives: 0.7 }),
  stone: stuff('Stone', [0x5a547a, 0x7d748f, 0xc9bda6, 0xf4ead0], false, [{ shape: 'shard', part: 0.6, long: 0.09, wide: 0.07, fast: 5.6, falls: 15, drag: 1.4, life: 0.5 }, { shape: 'dot', part: 0.4, long: 0.07, wide: 0.07, fast: 3, falls: 0.5, drag: 5, life: 0.45 }], { hard: 1, shines: 0.1, glows: 0.35 }),
  amber: stuff('Amber', [0xb8743c, 0xf2b63d, 0xffdf86, 0xfff3c0], false, [{ shape: 'shard', part: 1, long: 0.12, wide: 0.065, fast: 6.5, falls: 11, drag: 2.2, life: 0.5 }], { hard: 0.7, shines: 0.7, glows: 0.5, burns: 0.5, leads: 0.6 }),
  /** Bare hands: only a little dust. */
  skin: stuff('Bare hands', [0xb99a78, 0xe6d9ba, 0xf6ecd4, 0xfffaf0], true, [{ shape: 'dot', part: 0.6, long: 0.05, wide: 0.05, fast: 3.4, falls: 1, drag: 5, life: 0.35 }], { burns: 0.6, leads: 0.2, lives: 0.3 }),
} as const satisfies Record<string, Stuff>;
export type Material = keyof typeof MATERIALS;
export const MATERIAL_IDS = Object.keys(MATERIALS) as Material[];

const HONEY = [0xf5a51f, 0xf2be55, 0xffd45f] as const, COMB = [0xe9ad3e, 0xb8743c] as const, EARTH = [0x8a5f48, 0x74503f, 0xa07355] as const;
/** What each kind of enemy is made of. Without colors of their own, its pieces have all four. */
export const BODIES: Readonly<Record<ImpKind, Matter>> = {
  imp: matter('Thistle and leaves', [0xe27fa6, 0xeda0bd, 0xc94f86, 0x8b78d8], [['petal', 9], ['leaf', 4]], { burns: 0.9, leads: 0.4, lives: 1, wet: 0.2 }),
  cub: matter('Thistle down', [0xffc93f, 0xffeb94, 0xf0962f, 0xd4682a], [['petal', 7], ['wool', 5]], { burns: 1, leads: 0.4, lives: 0.8 }),
  hive: matter('Honeycomb', [0xe9ad3e, 0xf2be55, 0xf5a51f, 0xffeb94], [['drop', 9, HONEY], ['chip', 5, COMB]], { hard: 0.3, glows: 0.5, burns: 0.4, leads: 0.5, wet: 0.7 }),
  totter: matter('Mushroom', [0x4c9d90, 0xdfaa50, 0xd66f5e, 0xf3dcc0], [['spore', 7], ['chip', 5]], { hard: 0.2, burns: 0.5, leads: 0.6, lives: 0.8, wet: 0.5 }),
  whirl: matter('Spores', [0xe8a868, 0xf7d9a4, 0xc9834e, 0xfff3c0], [['spore', 10], ['petal', 3]], { burns: 0.8, leads: 0.5, lives: 0.7, wet: 0.3 }),
  bellstilt: matter('Wet flowers', [0x8fd0ec, 0x4f9ccb, 0xe4f6fb, 0xa45fdc], [['leaf', 9], ['drop', 3]], { burns: 0.4, leads: 0.8, lives: 1, wet: 0.7 }),
  fleecer: matter('Wool', [0xf6ecd6, 0xeaddc2, 0xfbf4e4, 0x98a1b9], [['wool', 13]], { burns: 1, leads: 0.7, lives: 0.3 }),
  oompaw: matter('Fur', [0xb5703f, 0xf0d3a2, 0xdba862, 0x7c4a35], [['wool', 8], ['chip', 3]], { hard: 0.2, burns: 0.8, leads: 0.4, lives: 0.3 }),
  moletain: matter('Fur full of earth', [0x725576, 0xeab6a6, 0xee8a8c, 0x8d96ab], [['drop', 5, EARTH], ['wool', 6]], { hard: 0.5, glows: 0.2, burns: 0.4, leads: 0.1, lives: 0.2, wet: 0.2 }),
};

/** What an element does to pieces of something. tint: how far their colors become its own, 1 is all the way. bright: how much more it shines, or less. The rest changes the numbers of a Piece: those with `x` multiply, the others are added. */
export interface Change { tint?: number; bright?: number; xMany?: number; xSize?: number; xLong?: number; xFast?: number; xLife?: number; xFalls?: number; falls?: number; drag?: number; sways?: number; up?: number; /** How many embers they leave behind, how often it jumps from one to the next, how far they float up in place of falling, and whether spines become leaves, all from 0 to 1. */ embers?: number; jumps?: number; floats?: number; blooms?: number }
/** always: what it does to anything. on: what it does to whatever has a trait, and as much as it has of it.
 * stays: how long it goes on in an enemy that has the trait, compared with an imp. */
export interface Power { name: string; always: Change; on: { readonly [T in Trait]?: Change }; stays: { readonly [T in Trait]?: number } }
/** Their colors are in pack/look.ts, with everything else about how they are drawn. */
export const POWERS: Readonly<Record<Element, Power>> = {
  // Metal glows, plants fly up as embers, and what is wet only steams.
  fire: { name: 'Fire', always: { tint: 0.25, bright: 0.2, embers: 0.35 }, on: { glows: { tint: 0.65, bright: 0.35, xLife: 1.25 }, burns: { tint: 0.6, bright: 0.2, xMany: 1.1, xLife: 1.25, xSize: 0.95, xFalls: 0.5, falls: -1.5, sways: 0.3, up: 0.8, embers: 0.5 }, wet: { tint: -0.35, xLife: 0.75, embers: -0.4 } }, stays: { burns: 0.6, wet: -0.5 } },
  // Short, quick and bright, and it jumps along whatever leads it.
  lightning: { name: 'Lightning', always: { tint: 0.2, bright: 0.3 }, on: { leads: { tint: 0.65, bright: 0.45, xFast: 1.12, xLife: 0.9, xLong: 1.15, jumps: 1 }, wet: { tint: 0.2, xMany: 1.2, jumps: 0.2 } }, stays: { leads: 0.5, wet: 0.4 } },
  // Everything breaks into splinters of ice, most of all what is wet.
  frost: { name: 'Frost', always: { tint: 0.5, bright: 0.2, sways: -0.3, xLong: 1.15, falls: 2 }, on: { wet: { tint: 0.4, xMany: 1.5, xSize: 1.2, falls: 3 }, hard: { tint: 0.2, xMany: 1.3, xLong: 1.2 }, lives: { tint: 0.2 } }, stays: { wet: 0.6 } },
  // It carries off what is light and leaves the color as it is.
  wind: { name: 'Wind', always: { tint: 0.12, xFast: 1.35, xLife: 1.35, falls: -3, sways: 0.35 }, on: { lives: { xMany: 1.3, sways: 0.3 }, hard: { tint: 0.15, falls: 1.5, sways: -0.3 } }, stays: {} },
  // Slow and dark, and it eats the light of whatever shines.
  shadow: { name: 'Shadow', always: { tint: 0.65, bright: -0.35, xFast: 0.75, xLife: 1.4, falls: -7, sways: 0.25, floats: 0.5 }, on: { shines: { tint: 0.2, bright: -0.2 }, lives: { xSize: 0.8, xLife: 0.85 } }, stays: { lives: 0.4 } },
  radiance: { name: 'Radiance', always: { tint: 0.5, bright: 0.4, falls: -4, xLife: 1.1, floats: 0.3 }, on: { shines: { tint: 0.3, bright: 0.4, xMany: 1.35, xLong: 1.3 } }, stays: {} },
  // Plants bloom, and all else floats and takes a green shimmer.
  life: { name: 'Life', always: { tint: 0.4, bright: 0.2, falls: -4, xLife: 1.7, drag: 1, floats: 1 }, on: { lives: { tint: 0.2, xMany: 1.2, sways: 0.35, blooms: 1 }, hard: { sways: 0.15 } }, stays: { lives: 0.5 } },
};

export type Way = 'cut' | 'stab' | 'blunt' | 'arrow' | 'magic';
/** How a blow sends pieces off. spread: how wide, in radians to each side. fast: how fast, in tiles a second. much: how many. aside: how far it takes them along with the blade, for one that goes from side to side. splits: how much of the weapon itself flies too. */
export const WAYS: Readonly<Record<Way, { name: string; spread: number; fast: number; much: number; aside: number; splits: number }>> = {
  cut: { name: 'Cut', spread: 0.55, fast: 5.4, much: 1, aside: 0.8, splits: 1 }, stab: { name: 'Stab', spread: 0.5, fast: 5, much: 0.8, aside: 0, splits: 0.7 }, blunt: { name: 'Blunt', spread: Math.PI, fast: 3.4, much: 1.35, aside: 0.8, splits: 0.6 },
  arrow: { name: 'Arrow', spread: 0.35, fast: 5, much: 0.8, aside: 0, splits: 0.5 }, magic: { name: 'Magic', spread: 0.9, fast: 3.6, much: 0.8, aside: 0, splits: 1.1 },
};
/** What somebody strikes with. weight: 0 is a feather and 1 the heaviest hammer. own: the element that it has even without a pendant. */
export interface Making { way: Way; material: Material; weight: number; own?: Element }
export const MAKINGS = {
  fists: { way: 'blunt', material: 'skin', weight: 0.1 },
  thorn_sword: { way: 'cut', material: 'thistle', weight: 0.35 }, moonsliver: { way: 'cut', material: 'silver', weight: 0.35 }, harvest_sickle: { way: 'cut', material: 'thistle', weight: 0.3 },
  greatsword: { way: 'cut', material: 'thistle', weight: 0.75 }, frostfang: { way: 'cut', material: 'silver', weight: 0.75 }, edelweiss_spear: { way: 'stab', material: 'silver', weight: 0.45 },
  acorn_maul: { way: 'blunt', material: 'thistle', weight: 0.9 }, bellringer: { way: 'blunt', material: 'silver', weight: 1 }, storm_staff: { way: 'blunt', material: 'silver', weight: 0.5, own: 'lightning' },
  willow_bow: { way: 'arrow', material: 'thistle', weight: 0.2 }, ramhorn_bow: { way: 'arrow', material: 'silver', weight: 0.25 },
  bloom_staff: { way: 'magic', material: 'thistle', weight: 0.1, own: 'life' }, cloud_staff: { way: 'magic', material: 'silver', weight: 0.15, own: 'life' },
  silver_knives: { way: 'arrow', material: 'silver', weight: 0.15 }, acorn_shield: { way: 'blunt', material: 'wood', weight: 0.6 },
} as const satisfies { readonly [_ in WeaponName]: Making } & { readonly [_ in ItemId]?: Making };
export type Striker = keyof typeof MAKINGS;
