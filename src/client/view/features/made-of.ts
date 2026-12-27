// What everything in a fight is made of, and how each weapon hits. Only facts, and no drawing: whoever draws a hit, a trail or a ring puts it together from these.
// A new weapon or enemy needs its line here, and doesn't build without it. What the elements look like is in client/pack/look.ts.
import { kinOf, type WeaponName } from '../../../rules/features/combat';
import type { ImpKind } from '../../../rules/features/kinds';
import type { BossKind } from '../../../rules/features/bosses';
import type { Element } from '../../pack/look';
import { COLORS } from '../palette';
import type { BitSort } from './bits';

// ---- how it hits ----
/** The second tier, whose combos go their own ways. The last of the two-handed one is thrown. */
const ACROSS: { readonly [W in WeaponName]?: readonly (1 | -1 | 0 | null)[] } = { moonsliver: [0, -1, 1, -1, 0], frostfang: [-1, 1, -1, null, 1], bellringer: [1, -1, null], edelweiss_spear: [0, 0, 0, 0, 0, 0, 0], storm_staff: [1, 1, 1, 1, 1, 0], cloud_staff: [1, -1] };
/** Which way a blow goes across whoever it hits: 1 and -1 for a cut from side to side, 0 for one that goes straight in, and null for one that comes down from above. */
export function acrossOf(weapon: WeaponName, move: number): 1 | -1 | 0 | null {
  const own = ACROSS[weapon]; if (own) return own[move] ?? 0;
  if (kinOf(weapon) === 'acorn_maul') return null;
  if (kinOf(weapon) === 'thorn_sword') return move === 2 ? null : move ? -1 : 1;
  if (kinOf(weapon) === 'greatsword') return move >= 3 ? null : move === 1 ? -1 : 1;
  if (weapon === 'harvest_sickle') return move === 1 || move > 2 ? -1 : 1;
  return 0;
}

/** It cuts along, goes in, hits flat, or is only light. */
export type Way = 0 | 1 | 2 | 3;
export const CUT = 0, STAB = 1, BLUNT = 2, LIGHT = 3;
export function wayOf(weapon: WeaponName, across: ReturnType<typeof acrossOf>): Way {
  const kin = kinOf(weapon);
  return kin === 'bloom_staff' ? LIGHT : kin === 'fists' || kin === 'acorn_maul' || weapon === 'storm_staff' ? BLUNT : across === 0 ? STAB : CUT;
}

// ---- weapons ----
/** What it breaks into. How each is drawn is up to whoever draws it. */
export type Shred = 'needle' | 'spine' | 'fluff' | 'dot' | 'chip' | 'shard';
interface Sort { shape: Shred; /** Of all pieces, from 0 to 1. */ part: number; long: number; wide: number; fast: number; falls: number; drag: number; life: number }
export interface Matter { /** From its shadows to its brightest edge. */ colors: readonly [string, string, string, string]; sorts: readonly Sort[]; /** 0 is smooth like metal, and 1 torn and full of thorns. */ rough: number; /** 0 gets hot and cools down, 1 burns away. */ burns: number; /** How well lightning jumps between its pieces. */ conducts: number }
export const MATTERS = {
  /** Cold and clean: fine bright splinters with a facet that catches the light as they turn. The colors are those of gear/dawnsilver.ts, a little deeper in the shade so that they show on grass. */
  silver: { colors: ['#4a5878', '#a3b1c8', '#d9e3ee', '#fafdff'], rough: 0, burns: 0, conducts: 1, sorts: [{ shape: 'needle', part: 1, long: 0.2, wide: 0.045, fast: 7.5, falls: 9, drag: 3.4, life: 0.42 }] },
  /** Green spines that shoot out straight, and purple down that hangs in the air after them. */
  thistle: { colors: ['#2f5a3c', '#5f9a4e', '#b583d6', '#f0d3f5'], rough: 1, burns: 1, conducts: 0.35, sorts: [{ shape: 'spine', part: 0.55, long: 0.15, wide: 0.036, fast: 7, falls: 10, drag: 3.6, life: 0.4 }, { shape: 'fluff', part: 0.45, long: 0.13, wide: 0.13, fast: 4.4, falls: 0.8, drag: 4.6, life: 0.8 }] },
  /** Bare hands: only a little dust. */
  skin: { colors: ['#b99a78', '#e6d9ba', '#f6ecd4', '#fffaf0'], rough: 0, burns: 1, conducts: 0.2, sorts: [{ shape: 'dot', part: 0.6, long: 0.05, wide: 0.05, fast: 3.4, falls: 1, drag: 5, life: 0.35 }] },
} as const satisfies Record<string, Matter>;
export type MatterId = keyof typeof MATTERS;
export const MATTER_IDS = Object.keys(MATTERS) as MatterId[];
/** Every weapon says what it is made of, and which element lives in it if nobody adds one. A new one doesn't build without its line. */
export const MADE_OF: Record<WeaponName, readonly [matter: MatterId, own?: Element]> = {
  fists: ['skin'], thorn_sword: ['thistle'], greatsword: ['thistle'], harvest_sickle: ['thistle'], acorn_maul: ['thistle'], willow_bow: ['thistle'], bloom_staff: ['thistle', 'life'],
  moonsliver: ['silver'], frostfang: ['silver'], bellringer: ['silver'], ramhorn_bow: ['silver'], edelweiss_spear: ['silver'], cloud_staff: ['silver', 'life'], storm_staff: ['silver', 'lightning'],
};
export const POWERS = ['fire', 'lightning', 'life'] as const;
export type Power = (typeof POWERS)[number];
export const isPower = (e: Element | undefined): e is Power => POWERS.includes(e as Power);

// ---- enemies ----
const { plums, woods } = COLORS;
export type Body = ImpKind | BossKind | 'wartlock';
/** What flies off each kind, and how many of each for a cut with the sword. The colors are the `fluff` of its figure, or its own. */
export const FLIES: Readonly<Record<Body, readonly (readonly [sort: BitSort, count: number, colors?: readonly number[]])[]>> = {
  imp: [['petal', 9], ['leaf', 4]], // a thistle
  cub: [['petal', 7], ['wool', 5]], // a mane of thistle down
  hive: [['drop', 9, [0xf5a51f, 0xf2be55, 0xffd45f]], ['chip', 5, [0xe9ad3e, 0xb8743c]]], // honey and bits of comb
  totter: [['spore', 7], ['chip', 5]], whirl: [['spore', 10], ['petal', 3]], // mushrooms
  bellstilt: [['leaf', 9], ['drop', 3]], // flowers
  fleecer: [['wool', 13]], oompaw: [['wool', 8], ['chip', 3]], // wool and fur
  moletain: [['drop', 5, [0x8a5f48, 0x74503f, 0xa07355]], ['wool', 6]], // earth in its fur
  wartlock: [['spore', 9, [plums[1], plums[2], plums[3]]], ['chip', 6, [woods[1], woods[2]]]], // mold and bits of its shell
  seamantis: [['petal', 11, [0xf4c6d2, 0xe898b6, 0xd3759d]], ['wool', 5, [0xf8e6d6, 0xfffaf0]]], // her skirt of petals, and lint
  bellwether: [['wool', 16, [0xcbb0d8, 0xb593c6, 0x9b78b4]]], // its fleece
};
