// What every combat effect is made from: what things are made of, what an element does to such things, and what each weapon is. Only descriptions and numbers, each said once.
// mix.ts puts them together by rules, so no pair of them is designed by hand. A new material, element, weapon or enemy needs one line here, and docs/guide/makings.md says how.
import { NIGHT_AIR, NIGHT_HIT } from './nightglass';
import type { Element } from '../pack/look';
import type { WeaponName } from '../../rules/features/combat';
import type { BossKind } from '../../rules/features/bosses';
import type { ImpKind } from '../../rules/features/kinds';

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
export type Shred = 'needle' | 'spine' | 'fluff' | 'dot' | 'chip' | 'shard' | 'petal';
export interface Sort { shape: Shred; part: number; long: number; wide: number; fast: number; falls: number; drag: number; life: number }
export interface Stuff extends Matter { sorts: readonly Sort[]; /** Thorns, hairs or fibres stand off it. Without them it is smooth and breaks along straight lines. */ rough: boolean; /** The air that it moves, if that isn't what the rule in mix.ts makes of its colors. */ air?: Air }
/** The lit side of moved air and its shaded side. */
export type Air = readonly [light: number, shade: number];
/** Air that nothing colors. */
export const PLAIN: Air = [0xfffbe6, 0xaedbcf];
const stuff = (name: string, colors: Four, rough: boolean, sorts: readonly Sort[], traits: Partial<Traits>, air?: Air): Stuff => ({ ...matter(name, colors, [], traits), rough, sorts, ...(air && { air }) });
/** What weapons are made of. */
export const MATERIALS = {
  /** Cold and clean: fine bright splinters with a facet that catches the light as they turn. The colors are those of gear/dawnsilver.ts, a little deeper in the shade so that they show on grass. */
  silver: stuff('Silver', [0x4a5878, 0xa3b1c8, 0xd9e3ee, 0xfafdff], false, [{ shape: 'needle', part: 1, long: 0.2, wide: 0.045, fast: 7.5, falls: 9, drag: 3.4, life: 0.42 }], { hard: 0.9, shines: 1, glows: 1, leads: 1 }, [0xfbfdff, 0xaecbe6]),
  /** Dark glass: a few long splinters, black with one bright edge. Its colors are in nightglass.ts. */
  nightglass: stuff('Nightglass', NIGHT_HIT, false, [{ shape: 'needle', part: 0.8, long: 0.17, wide: 0.04, fast: 8, falls: 7, drag: 3.6, life: 0.36 }], { hard: 0.9, shines: 0.7, glows: 0.6, leads: 0.4 }, NIGHT_AIR),
  /** The pink rock of the Mushroom Hollow. Paler than the petals of Blossom, and it breaks along straight lines. */
  rose_quartz: stuff('Rose quartz', [0xa8527a, 0xe58fb0, 0xf9c9d8, 0xfff3f4], false, [{ shape: 'needle', part: 0.9, long: 0.17, wide: 0.05, fast: 7, falls: 9, drag: 3.4, life: 0.42 }], { hard: 0.9, shines: 0.9, glows: 0.7, leads: 0.5 }, [0xfff2f5, 0xf0b4c8]),
  /** From the Golden Tree, for bows. */
  golden_wood: stuff('Golden wood', [0xa8702a, 0xe0a63a, 0xf7d57e, 0xfff4cc], false, [{ shape: 'spine', part: 1.9, long: 0.155, wide: 0.044, fast: 7, falls: 8, drag: 3.2, life: 0.3 }], { hard: 0.45, burns: 0.9, leads: 0.1, lives: 0.7 }, PLAIN),
  /** Green spines that shoot out straight, and purple down that hangs in the air after them. */
  thistle: stuff('Thistle', [0x2f5a3c, 0x5f9a4e, 0xb583d6, 0xf0d3f5], true, [{ shape: 'spine', part: 0.55, long: 0.15, wide: 0.036, fast: 7, falls: 10, drag: 3.6, life: 0.4 }, { shape: 'fluff', part: 0.45, long: 0.13, wide: 0.13, fast: 4.4, falls: 0.8, drag: 4.6, life: 0.8 }], { hard: 0.25, burns: 1, leads: 0.35, lives: 1, wet: 0.15 }, PLAIN),
  /** Bark outside and pale where it is carved, as in view/thorn-sword.ts: flat chips that tumble, and long splinters. It tears along its grain, so it isn't rough. */
  // Two or three small splinters that are soon gone: Tobias found chips far too much, and a tiny one too little.
  wood: stuff('Wood', [0x8a5240, 0xb0714a, 0xe3b478, 0xfae0b0], false, [{ shape: 'spine', part: 1.9, long: 0.155, wide: 0.044, fast: 7, falls: 8, drag: 3.2, life: 0.3 }], { hard: 0.45, burns: 0.9, leads: 0.1, lives: 0.7 }, PLAIN),
  /** The petals of a large pink flower. */
  blossom: stuff('Blossom', [0xb9507c, 0xee86a8, 0xfbc4d4, 0xfff1e4], false, [{ shape: 'petal', part: 1, long: 0.12, wide: 0.07, fast: 4.6, falls: 2, drag: 4, life: 0.75 }], { burns: 1, leads: 0.35, lives: 1, wet: 0.2 }, PLAIN),
  stone: stuff('Stone', [0x5a547a, 0x7d748f, 0xc9bda6, 0xf4ead0], false, [{ shape: 'shard', part: 0.6, long: 0.09, wide: 0.07, fast: 5.6, falls: 15, drag: 1.4, life: 0.5 }, { shape: 'dot', part: 0.4, long: 0.07, wide: 0.07, fast: 3, falls: 0.5, drag: 5, life: 0.45 }], { hard: 1, shines: 0.1, glows: 0.35 }),
  amber: stuff('Amber', [0xb8743c, 0xf2b63d, 0xffdf86, 0xfff3c0], false, [{ shape: 'shard', part: 1, long: 0.12, wide: 0.065, fast: 6.5, falls: 11, drag: 2.2, life: 0.5 }], { hard: 0.7, shines: 0.7, glows: 0.5, burns: 0.5, leads: 0.6 }),
  /** Bare hands: only a little dust. */
  skin: stuff('Bare hands', [0xb99a78, 0xe6d9ba, 0xf6ecd4, 0xfffaf0], true, [{ shape: 'dot', part: 0.6, long: 0.05, wide: 0.05, fast: 3.4, falls: 1, drag: 5, life: 0.35 }], { burns: 0.6, leads: 0.2, lives: 0.3 }, PLAIN),
} as const satisfies Record<string, Stuff>;
export type Material = keyof typeof MATERIALS;
export const MATERIAL_IDS = Object.keys(MATERIALS) as Material[];

const HONEY = [0xf5a51f, 0xf2be55, 0xffd45f] as const, COMB = [0xe9ad3e, 0xb8743c] as const, EARTH = [0x8a5f48, 0x74503f, 0xa07355] as const;
export type Foe = ImpKind | BossKind | 'wartlock';
/** What each kind of enemy is made of. Without colors of their own, its pieces have all four. */
export const BODIES: Readonly<Record<Foe, Matter>> = {
  imp: matter('Thistle and leaves', [0xe27fa6, 0xeda0bd, 0xc94f86, 0x8b78d8], [['petal', 9], ['leaf', 4]], { burns: 0.9, leads: 0.4, lives: 1, wet: 0.2 }),
  netter: matter('Thistle and vines', [0x3f9d8f, 0x8fdcc0, 0xe6f2b0, 0x7c5a3a], [['petal', 7], ['leaf', 7]], { burns: 0.9, leads: 0.4, lives: 1, wet: 0.2 }),
  mender: matter('Camomile', [0xfffaf0, 0xf6ecd4, 0xf2b63d, 0xd9a86a], [['petal', 10], ['leaf', 4]], { burns: 0.9, leads: 0.4, lives: 1, wet: 0.2 }),
  drizzlepot: matter('Wet leaves', [0x7fb24f, 0x94c45a, 0xd9527a, 0x6fd0e0], [['leaf', 8], ['drop', 5, [0x6fd0e0, 0xdff8fa]]], { burns: 0.4, leads: 0.8, lives: 1, wet: 0.9 }),
  cub: matter('Thistle down', [0xffc93f, 0xffeb94, 0xf0962f, 0xd4682a], [['petal', 7], ['wool', 5]], { burns: 1, leads: 0.4, lives: 0.8 }),
  thistlurk: matter('Golden petals', [0xffc93f, 0xf0962f, 0x5f9a4c, 0x4b8643], [['petal', 10], ['leaf', 4]], { burns: 1, leads: 0.4, lives: 1 }),
  huffball: matter('Puffball', [0xf0dfc2, 0xd9b98c, 0xb98a62, 0x9a6fb0], [['spore', 12], ['chip', 2]], { burns: 0.8, leads: 0.5, lives: 0.7, wet: 0.3 }),
  barkguard: matter('Bark and soft wood', [0x8a5f42, 0xf0d2a0, 0x6a4632, 0xf2703f], [['chip', 10], ['petal', 3, [0xe0a03a, 0xf2703f]]], { burns: 1, hard: 0.6, leads: 0.2 }),
  prismhorn: matter('Stone and crystal', [0xa183ea, 0xe2d4ff, 0x7a5fd0, 0x8b90a6], [['chip', 10], ['drop', 4, [0xb06fe0, 0xe7b6ff]]], { hard: 0.9, shines: 0.6, glows: 0.4, leads: 0.4 }),
  hive: matter('Honeycomb', [0xe9ad3e, 0xf2be55, 0xf5a51f, 0xffeb94], [['drop', 9, HONEY], ['chip', 5, COMB]], { hard: 0.3, glows: 0.5, burns: 0.4, leads: 0.5, wet: 0.7 }),
  totter: matter('Mushroom', [0x4c9d90, 0xdfaa50, 0xd66f5e, 0xf3dcc0], [['spore', 7], ['chip', 5]], { hard: 0.2, burns: 0.5, leads: 0.6, lives: 0.8, wet: 0.5 }),
  whirl: matter('Spores', [0xe8a868, 0xf7d9a4, 0xc9834e, 0xfff3c0], [['spore', 10], ['petal', 3]], { burns: 0.8, leads: 0.5, lives: 0.7, wet: 0.3 }),
  bellstilt: matter('Wet flowers', [0x8fd0ec, 0x4f9ccb, 0xe4f6fb, 0xa45fdc], [['leaf', 9], ['drop', 3]], { burns: 0.4, leads: 0.8, lives: 1, wet: 0.7 }),
  fleecer: matter('Wool', [0xf6ecd6, 0xeaddc2, 0xfbf4e4, 0x98a1b9], [['wool', 13]], { burns: 1, leads: 0.7, lives: 0.3 }),
  oompaw: matter('Fur', [0xb5703f, 0xf0d3a2, 0xdba862, 0x7c4a35], [['wool', 8], ['chip', 3]], { hard: 0.2, burns: 0.8, leads: 0.4, lives: 0.3 }),
  moletain: matter('Fur full of earth', [0x725576, 0xeab6a6, 0xee8a8c, 0x8d96ab], [['drop', 5, EARTH], ['wool', 6]], { hard: 0.5, glows: 0.2, burns: 0.4, leads: 0.1, lives: 0.2, wet: 0.2 }),
  // The bosses, whose pieces fly out to both sides because they are so large.
  wartlock: matter('Toad and shell', [0x6d4a8f, 0x8f6bb0, 0xb596d0, 0x8a5240], [['spore', 9, [0x6d4a8f, 0x8f6bb0, 0xb596d0]], ['chip', 6, [0x8a5240, 0xb0714a]]], { hard: 0.4, burns: 0.3, leads: 0.6, lives: 0.6, wet: 0.7 }),
  seamantis: matter('Petals and thread', [0xd3759d, 0xe898b6, 0xf4c6d2, 0xfffaf0], [['petal', 11, [0xf4c6d2, 0xe898b6, 0xd3759d]], ['wool', 5, [0xf8e6d6, 0xfffaf0]]], { burns: 0.9, leads: 0.3, lives: 0.9, wet: 0.1 }),
  bellwether: matter('Storm wool', [0x7f5f9e, 0x9b78b4, 0xb593c6, 0xcbb0d8], [['wool', 16, [0xcbb0d8, 0xb593c6, 0x9b78b4]]], { burns: 0.8, leads: 0.9, lives: 0.3, wet: 0.3 }),
  knightshift: matter('Light and old cloth', [0x4d5296, 0xffc93f, 0xfff3bd, 0x373b75], [['petal', 9, [0x4d5296, 0x373b75]], ['spore', 6, [0xffc93f, 0xfff3bd]]], { burns: 0.5, leads: 0.5, lives: 0.1, glows: 0.4 }),
  snufferer: matter('Red fur and petals', [0xb94c2d, 0xd96a3c, 0xf6c794, 0xffb9cf], [['wool', 9, [0xd96a3c, 0xe9874f, 0xfff1dc]], ['petal', 7, [0xf07fa8, 0xffb9cf]]], { burns: 0.9, leads: 0.4, lives: 1 }),
};

/** What an element does to pieces of something. tint: how far their colors become its own, 1 is all the way. bright: how much more it shines, or less. The rest changes the numbers of a Piece: those with `x` multiply, the others are added. */
export interface Change { tint?: number; bright?: number; xMany?: number; xSize?: number; xLong?: number; xFast?: number; xLife?: number; xFalls?: number; falls?: number; drag?: number; sways?: number; up?: number; /** How many embers they leave behind, how often it jumps from one to the next, how far they float up in place of falling, and whether spines become leaves, all from 0 to 1. */ embers?: number; jumps?: number; floats?: number; blooms?: number }
/** always: what it does to anything. on: what it does to whatever has a trait, and as much as it has of it.
 * stays: how long it goes on in an enemy that has the trait, compared with an imp.
 * air: the air that a blade or a slam moves with it, if the rule in mix.ts isn't enough.
 * wears: what is loose around the weapon (view/wind/carried.ts). Without `coat` nothing is drawn on the weapon, and its swings keep the wind of the weapon in the color of the element.
 * after: what goes on in the enemy after a blow, for so long in an imp. Fire and life have none, because the rules of the game say when something burns or heals. */
export interface Power { name: string; always: Change; on: { readonly [T in Trait]?: Change }; stays: { readonly [T in Trait]?: number }; air?: Air; after?: After; wears?: Wears }
/** What is loose around a weapon and is dragged behind by a swing. coat: what pack/edge.ts draws on the blade and in a swing stays too. shines: the blade itself takes the light of the element.
 * drift: where the air around it goes, in tiles a second. sinks: how fast what flew off goes down, and below 0 it rises. many: how many things, where 1 is as many as leaves in wind. */
export interface Wears { things: readonly Light[]; many: number; drift: readonly [x: number, y: number, z: number]; sinks: number; coat?: true; shines?: true; /** A faint light, also at rest. bits: around each thing. blade: on the blade, from 0 to 1. */ glows?: { bits: number; blade: number; color: number }; wisps?: Wisps }
/** Soft torn ribbons that stream off the blade. lasts: in milliseconds. air: in colors of their own. */
export interface Wisps { many: number; lasts: number; wide: number; strong: number; /** Until the weapon strikes, they creep along it toward its tip this fast, in tiles a second, instead of going off with the air. */ creeps?: number; air?: Air }
/** One sort of what is carried: how much of it, how large and how wide and long. */
export interface Light { part: number; size: number; shape: readonly [wide: number, long: number]; colors: readonly number[] }
/** zap: a shock over its body. grows: it stands up where the blow landed. clings: it stays on the enemy. carries: what is light sails on, the way of the blow: leaves, or small suns. */
export interface After { how: 'zap' | 'grows' | 'clings' | 'carries'; ms: number; size: number }
/** Their colors are in pack/look.ts, with everything else about how they are drawn. */
export const POWERS: Readonly<Record<Element, Power>> = {
  // Metal glows, plants fly up as embers, and what is wet only steams.
  fire: { name: 'Fire', always: { tint: 0.25, bright: 0.2, embers: 0.35 }, on: { glows: { tint: 0.65, bright: 0.35, xLife: 1.25 }, burns: { tint: 0.6, bright: 0.2, xMany: 1.1, xLife: 1.25, xSize: 0.95, xFalls: 0.5, falls: -1.5, sways: 0.3, up: 0.8, embers: 0.5 }, wet: { tint: -0.35, xLife: 0.75, embers: -0.4 } }, stays: { burns: 0.6, wet: -0.5 }, air: [0xffeab8, 0xf5925a] },
  // Short, quick and bright, and it jumps along whatever leads it. Its air is a deep blue, because silver's own is a pale one.
  lightning: { name: 'Lightning', always: { tint: 0.2, bright: 0.3 }, on: { leads: { tint: 0.65, bright: 0.45, xFast: 1.12, xLife: 0.9, xLong: 1.15, jumps: 1 }, wet: { tint: 0.2, xMany: 1.2, jumps: 0.2 } }, stays: { leads: 0.5, wet: 0.4 }, air: [0xdcf2ff, 0x3d74ee], after: { how: 'zap', ms: 200, size: 0.8 },
    // Sparks that fall off the blade.
    wears: { many: 0.55, drift: [0.1, 0, 0.1], sinks: 2.4, coat: true, shines: true, things: [{ part: 1, size: 0.06, shape: [0.22, 1.3], colors: [0xffffff, 0xd8f0ff, 0x9fd2ff] }] } },
  // Everything breaks into splinters of ice, most of all what is wet.
  frost: { name: 'Frost', always: { tint: 0.5, bright: 0.2, sways: -0.3, xLong: 1.15, falls: 2 }, on: { wet: { tint: 0.4, xMany: 1.5, xSize: 1.2, falls: 3 }, hard: { tint: 0.2, xMany: 1.3, xLong: 1.2 }, lives: { tint: 0.2 } }, stays: { wet: 0.6 }, after: { how: 'grows', ms: 700, size: 0.7 },
    // Cold air is heavy: it runs down from the blade, with ice that glitters in it.
    wears: { many: 0.8, drift: [0.2, -0.75, 0.15], sinks: 1.5, shines: true, wisps: { many: 4, lasts: 620, wide: 0.12, strong: 0.7, air: [0xf6fdff, 0xa9d2f2] }, things: [{ part: 3, size: 0.07, shape: [0.55, 1.2], colors: [0xffffff, 0xd4eeff, 0x9fd0f5] }, { part: 2, size: 0.05, shape: [1, 1], colors: [0xffffff, 0xe6f6ff] }] } },
  // It carries off what is light and leaves the color as it is. Only its swings are teal, because those without an element are white already. Its bursts stay clear (view/wind/burst.ts).
  wind: { name: 'Wind', always: { tint: 0.12, xFast: 1.35, xLife: 1.35, falls: -3, sways: 0.35 }, on: { lives: { xMany: 1.3, sways: 0.3 }, hard: { tint: 0.15, falls: 1.5, sways: -0.3 } }, stays: { lives: 0.4 }, air: [0xeafff6, 0x4fc4ae], after: { how: 'carries', ms: 800, size: 0.17 },
    wears: { many: 1, drift: [0.95, 0.3, 0.3], sinks: 0.55, wisps: { many: 3, lasts: 520, wide: 0.1, strong: 0.8 }, things: [{ part: 5, size: 0.12, shape: [0.85, 1.15], colors: [0x82bc5c, 0xa3c763, 0xcfe07c, 0x5f9f55] }, { part: 2, size: 0.09, shape: [1.1, 0.9], colors: [0xf2b5c4, 0xf8d3da] }, { part: 3, size: 0.07, shape: [0.4, 1.2], colors: [0xfff8e2, 0xf3e6c0] }] } },
  // Slow and dark, and it eats the light of whatever shines.
  shadow: { name: 'Shadow', always: { tint: 0.65, bright: -0.35, xFast: 0.75, xLife: 1.4, falls: -7, sways: 0.25, floats: 0.5 }, on: { shines: { tint: 0.2, bright: -0.2 }, lives: { xSize: 0.8, xLife: 0.85 } }, stays: { lives: 0.4 }, air: [0xa06cc8, 0x3c1762], after: { how: 'clings', ms: 900, size: 0.55 },
    // Dark smoke that lags behind the blade.
    wears: { many: 0.6, drift: [0.12, 0.45, 0.05], sinks: -0.35, wisps: { many: 7, lasts: 700, wide: 0.17, strong: 0.95, creeps: 0.8, air: [0x8a45c4, 0x32134f] }, things: [{ part: 1, size: 0.055, shape: [0.8, 1], colors: [0x32134f, 0x5a2490, 0x8a45c4] }] } },
  radiance: { name: 'Radiance', always: { tint: 0.5, bright: 0.4, falls: -4, xLife: 1.1, floats: 0.3 }, on: { shines: { tint: 0.3, bright: 0.4, xMany: 1.35, xLong: 1.3 } }, stays: { shines: 0.5 },
    // Motes of light that rise as over a sunny meadow.
    wears: { many: 1.15, drift: [0.1, 0.4, 0.1], sinks: -0.6, shines: true, glows: { bits: 0.6, blade: 0.36, color: 0xffe9a0 }, wisps: { many: 3, lasts: 480, wide: 0.055, strong: 0.95, air: [0xfffbe0, 0xffd257] }, things: [{ part: 3, size: 0.05, shape: [1, 1], colors: [0xffffff, 0xfff3b0, 0xffd65c] }, { part: 1, size: 0.08, shape: [0.35, 1.2], colors: [0xfff3b0, 0xffd65c] }] } },
  // Plants bloom, and all else floats and takes a green shimmer.
  life: { name: 'Life', always: { tint: 0.4, bright: 0.2, falls: -4, xLife: 1.7, drag: 1, floats: 1 }, on: { lives: { tint: 0.2, xMany: 1.2, sways: 0.35, blooms: 1 }, hard: { sways: 0.15 } }, stays: { lives: 0.5 }, air: [0xf3ffd2, 0x8fd672],
    // Pollen and small new leaves that float up.
    wears: { many: 0.6, drift: [0.1, 0.35, 0.1], sinks: -0.45, coat: true, shines: true, things: [{ part: 2, size: 0.045, shape: [1, 1], colors: [0xf8ffc8, 0xd9ff8f] }, { part: 1, size: 0.075, shape: [0.7, 1.1], colors: [0x8fd672, 0xb9ec8a] }] } },
};

export type Way = 'cut' | 'stab' | 'blunt' | 'arrow' | 'magic';
/** What somebody strikes with. How heavy each of its blows is stands with its swing (`oomph` in view/features/combat.ts). */
export interface Making { way: Way; material: Material; /** Something else on it, of which a little comes along, such as the wooden handle of the Thistle Hammer. */ hint?: Material; }
/** Every weapon needs its line, or nothing builds. Go by what strikes in its picture: the Wooden Sword is carved from a branch, and the head of the Thistle Hammer is a thistle. */
export const MAKINGS: Readonly<Record<WeaponName, Making>> = {
  fists: { way: 'blunt', material: 'skin' },
  thorn_sword: { way: 'cut', material: 'wood' }, greatsword: { way: 'cut', material: 'wood' }, harvest_sickle: { way: 'cut', material: 'wood' }, acorn_maul: { way: 'blunt', material: 'thistle', hint: 'wood' }, willow_bow: { way: 'arrow', material: 'wood' }, bloom_staff: { way: 'magic', material: 'wood' },
  nightglass_daggers: { way: 'cut', material: 'nightglass' }, nightglass_halberd: { way: 'cut', material: 'nightglass' }, moonsliver: { way: 'cut', material: 'silver' }, frostfang: { way: 'cut', material: 'silver' }, edelweiss_spear: { way: 'stab', material: 'silver' }, bellringer: { way: 'blunt', material: 'silver' }, ramhorn_bow: { way: 'arrow', material: 'wood' }, emberwood_crossbow: { way: 'arrow', material: 'rose_quartz', hint: 'golden_wood' }, emberwood_greatbow: { way: 'arrow', material: 'wood', hint: 'nightglass' }, cloud_staff: { way: 'magic', material: 'silver' }, moonwood_lantern: { way: 'magic', material: 'nightglass' }, storm_staff: { way: 'blunt', material: 'silver' }, acorn_shield: { way: 'cut', material: 'wood' }, silver_shield: { way: 'cut', material: 'silver' }, nightglass_shield: { way: 'blunt', material: 'nightglass' },
};
