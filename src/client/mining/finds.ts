// What a rock hides now and then: one rare thing and one extremely rare thing for each ore. Only the page for trying to mine knows them so far.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { seeded } from '../../rules/map';
import { ITEM_SHAPES } from '../view/items';
import { join, put } from '../view/shapes';
import { faceted, soft, toward, type Corner, type Tones } from '../view/soft';
import type { Luck } from './panel';
import type { PickName } from './picks';
import { ORES, type Ore } from './rock';

export type Rarity = 'rare' | 'epic';
/** Always a small piece of a rare gem or mineral, because powerful recipes are to need them. */
export type Treasure = 'blue_amber' | 'sunstone' | 'star_iron' | 'black_opal' | 'moonstone' | 'star_sapphire';
export const TREASURES: Record<Ore, Record<Rarity, { item: Treasure; name: string; light: number }>> = {
  stone: { rare: { item: 'star_iron', name: 'Chunk of star iron', light: 0xb4c8ff }, epic: { item: 'black_opal', name: 'Sliver of black opal', light: 0x9ff5dc } },
  amber: { rare: { item: 'blue_amber', name: 'Blue amber chip', light: 0x8fd0ff }, epic: { item: 'sunstone', name: 'Sliver of sunstone', light: 0xffc06a } },
  dawnsilver: { rare: { item: 'moonstone', name: 'Moonstone chip', light: 0xe2e8ff }, epic: { item: 'star_sapphire', name: 'Sliver of star sapphire', light: 0x86aaff } },
};

/** The share of plain stones that hold one, with a plain pickaxe, no luck and no perfect blow. The extremely rare one is next to impossible then. */
const ODDS: Record<Rarity, number> = { rare: 1 / 300, epic: 1 / 15000 };
/** How many times as likely each gets: with a pickaxe, with luck, and if every blow was perfect. All three multiply, so it takes all of them together. A blow on a wrong spot halves it. */
const BETTER: Record<Rarity, { pick: Record<PickName, number>; luck: Record<Luck, number>; perfect: number }> = {
  rare: { pick: { stone: 1, amber: 1.4, silver: 2 }, luck: { 0: 1, 2: 1.5, 5: 2.5 }, perfect: 2.4 },
  epic: { pick: { stone: 1, amber: 2, silver: 4 }, luck: { 0: 1, 2: 2, 5: 4 }, perfect: 3.125 },
};
const CHIPPED = 0.5;
/** perfect: the share of the blows on this rock that were perfect. clean: whether none hit a wrong spot. */
export function oddsOf(ore: Ore, pick: PickName, luck: Luck, perfect: number, clean: boolean): Record<Rarity, number> {
  const of = (r: Rarity) => ODDS[r] * ORES[ore].hides * BETTER[r].pick[pick] * BETTER[r].luck[luck] * (1 + (BETTER[r].perfect - 1) * perfect) * (clean ? 1 : CHIPPED);
  return { rare: of('rare'), epic: of('epic') };
}
export function roll(odds: Record<Rarity, number>, chance = Math.random()): Rarity | null { return chance < odds.epic ? 'epic' : chance < odds.epic + odds.rare ? 'rare' : null; }

interface Look { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const NIGHT: Tones = [0x2b2f5c, 0x4d5596, 0x8d9ad6], SKY: Tones = [0x6fb8f2, 0xa9dcff, 0xf0fbff], WHITE: Tones = [0xdfeaff, 0xffffff, 0xffffff];
/** A broken piece with flat sides: points around a line that leans, drawn in towards both ends. Each seed breaks differently. */
function piece(seed: number, tall: number, wide: number, deep: number, low: number, high: number) {
  const random = seeded(seed), points: THREE.Vector3[] = [new THREE.Vector3(-0.02, 0.02, 0), new THREE.Vector3(0.05 * tall / 0.4, 0.02 + tall, 0)];
  for (const [t, r] of [[0.14, low], [0.42, 1], [0.72, high]] as const) for (let i = 0; i < 5; i++) { const a = (i + random() * 0.55 + t) / 5 * Math.PI * 2, k = r * (0.82 + random() * 0.3); points.push(new THREE.Vector3(Math.sin(a) * wide * k + 0.05 * (t - 0.4), 0.02 + tall * (t + (random() - 0.5) * 0.12), Math.cos(a) * deep * k)); }
  return new ConvexGeometry(points);
}
/** Gives every flat side one of these colors, or a share of the way there. */
const sides = (colors: readonly number[], share: number) => { const list = colors.map(c => new THREE.Color(c)); return (c: Corner) => toward(c, list[Math.floor(Math.abs(Math.sin(c.n.x * 31.7 + c.n.y * 17.3 + c.n.z * 47.1) * 997)) % list.length]!, share); };
/** Another color that comes in from below to above these heights. */
const rising = (color: number, from: number, to: number) => { const other = new THREE.Color(color); return (c: Corner) => toward(c, other, THREE.MathUtils.smoothstep(c.p.y, from, to)); };
/** Small bright flecks on its front. */
const flecks = (at: readonly (readonly [number, number, number, number])[], tones: Tones) => at.map(([x, y, z, size], i) => soft(put(new THREE.OctahedronGeometry(size), [x, y, z], [0, 0, i]), tones));
function star(points: number, wide: number, narrow: number, deep: number) {
  const s = new THREE.Shape(); for (let i = 0; i < points * 2; i++) { const a = i / points * Math.PI, r = i % 2 ? narrow : wide; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false });
}
const LOOKS: Record<Treasure, () => Look> = {
  blue_amber: () => ({ glow: soft(faceted(piece(4, 0.33, 0.17, 0.11, 0.85, 0.75)), [0x2f7fd0, 0x5cb8f5, 0xd4f4ff], rising(0xf5a63c, 0.2, 0.02)) }),
  sunstone: () => ({ glow: join([soft(faceted(piece(11, 0.5, 0.115, 0.085, 0.6, 0.62)), [0xe0561f, 0xff9a3c, 0xffe2a0], rising(0xffd76a, 0.22, 0.5)), ...flecks([[0.03, 0.2, 0.095, 0.016], [-0.035, 0.27, 0.09, 0.012], [0.035, 0.34, 0.075, 0.014]], [0xfff0b0, 0xfffbe0, 0xffffff])]) }),
  star_iron: () => ({
    solid: soft(faceted(piece(23, 0.32, 0.2, 0.15, 0.95, 0.8)), NIGHT, sides([0x4d5596, 0x6a76b8, 0x3b4180, 0x8d9ad6], 0.45)),
    glow: join(flecks([[0.06, 0.2, 0.15, 0.022], [-0.08, 0.15, 0.145, 0.017], [-0.01, 0.27, 0.115, 0.015], [0.11, 0.12, 0.12, 0.013]], SKY)),
  }),
  black_opal: () => ({ glow: soft(faceted(piece(31, 0.5, 0.125, 0.09, 0.62, 0.66)), [0x1c1a44, 0x2c2a66, 0x5c6cc0], sides([0x1f1d4a, 0x18b8a6, 0x2a2760, 0xf0549a, 0x3d7df0, 0xffa03c, 0x57d46a], 0.8)) }),
  moonstone: () => ({ glow: soft(faceted(piece(42, 0.31, 0.17, 0.12, 0.88, 0.72)), [0xa9b4e4, 0xe6eaff, 0xffffff], rising(0x9cc4ff, 0.14, 0.34)) }),
  star_sapphire: () => ({ glow: join([soft(faceted(piece(57, 0.5, 0.125, 0.095, 0.62, 0.64)), [0x1f3aa8, 0x3f6bea, 0x9cc4ff], sides([0x2a4cc8, 0x5a8cff, 0x3558d8], 0.5)), soft(put(star(6, 0.085, 0.011, 0.004), [0, 0.25, 0.12]), WHITE)]) }),
};
/** Call once, together with the pickaxes. */
export function makeTreasures() { Object.assign(ITEM_SHAPES, LOOKS); }
