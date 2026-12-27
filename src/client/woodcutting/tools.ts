// The axes of the page for trying to cut wood, and what a tree can hold: wood always, and now and then something rare on top.
import * as THREE from 'three';
import type { ItemId } from '../../rules/items';
import { ITEM_SHAPES } from '../view/items';
import { COLORS } from '../view/palette';
import { bare, join, part, put } from '../view/shapes';
import { petal, soft, toward, tube as softTube, turned, type Tones } from '../view/soft';
import { AXE } from './swing';

const { woods, golds, teals } = COLORS;
const id = (name: string) => name as ItemId; // only this page knows them, so they are in no bag and no save
export type ToolName = 'stone' | 'amber' | 'silver';
/** bite: how hard it hits next to the first one. steady: how much more time and room it leaves. twice: how hard a perfect hit strikes a second time. edge: the color of its slashes. */
export const TOOLS: Record<ToolName, { name: string; axe: ItemId; bite: number; steady: number; twice: number; edge: number; says: string }> = {
  stone: { name: 'Stone', axe: id('axe_stone'), bite: 1, steady: 1, twice: 0, edge: 0xffe2a0, says: 'Stone axe: the first one you make.' },
  amber: { name: 'Amber', axe: id('axe_amber'), bite: 1.3, steady: 1.2, twice: 0, edge: 0xff9a3c, says: 'Amber axe: hits harder and makes the gold wider.' },
  silver: { name: 'Silver', axe: id('axe_silver'), bite: 1.6, steady: 1.4, twice: 0.6, edge: 0xf39ad0, says: 'Silver axe: hits harder still, and perfect hits strike twice.' },
};

export type Wood = 'birch' | 'oak' | 'redwood';
export type Rarity = 'uncommon' | 'rare' | 'superb' | 'epic';
/** From the least rare to the rarest, with the color of their light. */
export const RARITIES: Record<Rarity, { name: string; light: number }> = { uncommon: { name: 'Uncommon', light: 0xa6ecc4 }, rare: { name: 'Rare', light: 0x8fc4ff }, superb: { name: 'Very rare', light: 0xc79bff }, epic: { name: 'Extremely rare', light: 0xffd45f } };
export const TIERS = Object.keys(RARITIES) as Rarity[];
export type Luck = 0 | 2 | 5;
/** tough: how much more work it is than an oak. eases: how much more time it leaves. hides: how much more often it holds something. */
export const WOODS: Record<Wood, { name: string; tough: number; eases: number; hides: number; log: ItemId; finds: Record<Rarity, { item: ItemId; name: string }> }> = {
  birch: { name: 'birch wood', tough: 0.7, eases: 1.2, hides: 0.7, log: id('log_birch'), finds: { uncommon: { item: id('bark_curl'), name: 'Curl of birch bark' }, rare: { item: id('owl_feather'), name: 'Owl feather' }, superb: { item: id('blue_egg'), name: 'Speckled blue egg' }, epic: { item: id('golden_leaf'), name: 'Golden birch leaf' } } },
  oak: { name: 'oak wood', tough: 1, eases: 1, hides: 1, log: id('log_oak'), finds: { uncommon: { item: id('big_acorn'), name: 'Big acorn' }, rare: { item: id('curly_wood'), name: 'Curly oak wood' }, superb: { item: id('glow_mushroom'), name: 'Glowing mushroom' }, epic: { item: id('silver_acorn'), name: 'Silver acorn' } } },
  redwood: { name: 'redwood', tough: 1.4, eases: 0.85, hides: 1.8, log: id('log_redwood'), finds: { uncommon: { item: id('red_cone'), name: 'Redwood cone' }, rare: { item: id('red_resin'), name: 'Drop of red resin' }, superb: { item: id('ember_feather'), name: 'Ember feather' }, epic: { item: id('glowing_heartwood'), name: 'Glowing heartwood' } } },
};

/** With a plain axe, no luck and no skill. Rare and extremely rare are as in the mine. Then how much better a good axe, luck and perfect hits make each. All three multiply, and they count most for the rarest. */
const ODDS: Record<Rarity, number> = { uncommon: 1 / 15, rare: 1 / 300, superb: 1 / 2500, epic: 1 / 15000 };
const BETTER: Record<Rarity, { tool: Record<ToolName, number>; luck: Record<Luck, number>; perfect: number }> = {
  uncommon: { tool: { stone: 1, amber: 1.2, silver: 1.5 }, luck: { 0: 1, 2: 1.2, 5: 1.5 }, perfect: 2 },
  rare: { tool: { stone: 1, amber: 1.4, silver: 2 }, luck: { 0: 1, 2: 1.5, 5: 2.5 }, perfect: 3 },
  superb: { tool: { stone: 1, amber: 1.7, silver: 3 }, luck: { 0: 1, 2: 1.8, 5: 3.2 }, perfect: 3.5 },
  epic: { tool: { stone: 1, amber: 2, silver: 4 }, luck: { 0: 1, 2: 2, 5: 4 }, perfect: 4 },
};
/** perfect: how well the tree was cut, from 0 to 1. more: what else made this tree luckier. */
export function oddsOf(wood: Wood, tool: ToolName, luck: Luck, perfect: number, more = 0): Record<Rarity, number> {
  const of = (r: Rarity) => Math.min(0.6, ODDS[r] * WOODS[wood].hides * BETTER[r].tool[tool] * BETTER[r].luck[luck] * (1 + (BETTER[r].perfect - 1) * perfect) * (1 + more));
  return { uncommon: of('uncommon'), rare: of('rare'), superb: of('superb'), epic: of('epic') };
}
export function roll(odds: Record<Rarity, number>, chance = Math.random()): Rarity | null { for (const r of ['epic', 'superb', 'rare', 'uncommon'] as const) { if (chance < odds[r]) return r; chance -= odds[r]; } return null; }

const tube: typeof softTube = (...how) => softTube(...how).deleteAttribute('aLocal');
type Look = { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry };
/** An axe head whose edge is on the +x side, where a swing goes. */
function axe(light: number, dark: number, size: number) {
  const s = new THREE.Shape(), k = size;
  s.moveTo(-0.1 * k, 0.055 * k); s.lineTo(0.07 * k, 0.06 * k); s.quadraticCurveTo(0.17 * k, 0.09 * k, 0.24 * k, 0.17 * k); s.quadraticCurveTo(0.33 * k, 0, 0.24 * k, -0.19 * k); s.quadraticCurveTo(0.15 * k, -0.08 * k, 0.07 * k, -0.06 * k); s.lineTo(-0.1 * k, -0.055 * k);
  const e = new THREE.Shape(); e.moveTo(0.235 * k, 0.17 * k); e.quadraticCurveTo(0.33 * k, 0, 0.235 * k, -0.19 * k); e.quadraticCurveTo(0.285 * k, 0, 0.235 * k, 0.17 * k);
  const flat = (shape: THREE.Shape, deep: number) => new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 6 }).translate(0, AXE.head, -deep / 2);
  return join([
    part(put(new THREE.CylinderGeometry(0.03, 0.036, AXE.head + 0.12, 9), [0, (AXE.head + 0.12) / 2, 0]), woods[2]), part(put(new THREE.CylinderGeometry(0.043, 0.043, 0.16, 9), [0, 0.12, 0]), teals[1]),
    part(flat(s, 0.075), dark), bare(part(flat(e, 0.08), light)),
  ]);
}
/** A piece of trunk lying on its side. */
function log(bark: number, wood: number, ring: number) {
  const r = 0.13, long = 0.44, disc = (size: number, x: number, color: number) => bare(part(put(new THREE.CylinderGeometry(size, size, 0.012, 14), [x, r, 0], [0, 0, Math.PI / 2]), color));
  return join([part(put(new THREE.CylinderGeometry(r, r, long, 14), [0, r, 0], [0, 0, Math.PI / 2]), bark), ...[-1, 1].flatMap(s => [disc(r * 0.86, s * (long / 2 + 0.002), wood), disc(r * 0.5, s * (long / 2 + 0.006), ring), disc(r * 0.34, s * (long / 2 + 0.01), wood)])]);
}
const GOLD: Tones = [0xb8743c, 0xf2b63d, 0xfff3c0], SILVER: Tones = [0x8d97c4, 0xd3dcf4, 0xffffff];
const feather = (tones: Tones, bar: number, quill: number) => join([soft(put(petal({ long: 0.62, wide: 0.17, thick: 0.02, bend: 0.12, tip: 1.2, belly: 0.55, rows: 10, sides: 8 }), [0, 0.05, 0]), tones, c => { if (Math.sin(c.p.y * 34 + Math.abs(c.p.x) * 14) > 0.35) toward(c, new THREE.Color(bar), 0.75); }), part(tube([[0, 0, 0.012], [0, 0.3, 0.03], [0, 0.62, 0.05]], t => 0.011 * (1 - t * 0.7), 6, 5), quill)]);
const acorn = (nut: Tones, cap: Tones, stem: number) => join([soft(put(turned([[0, 0], [0.06, 0.03], [0.13, 0.12], [0.145, 0.24], [0, 0.26]]), [0, 0.02, 0]), nut), soft(put(turned([[0, 0], [0.17, 0.01], [0.175, 0.06], [0.12, 0.13], [0.03, 0.16], [0, 0.165]]), [0, 0.24, 0]), cap), part(tube([[0, 0.38, 0], [0.01, 0.44, 0], [0.04, 0.48, 0]], () => 0.018, 4, 6), stem)]);
const FINDS: Record<string, () => Look> = {
  bark_curl: () => ({ solid: join([0, 1, 2].map(i => part(put(new THREE.CylinderGeometry(0.15 - i * 0.045, 0.15 - i * 0.045, 0.4 - i * 0.03, 16, 1, false), [0.02 * i, 0.2, 0], [0.25, 0, 0.5]), [0xf3ede2, 0xdba468, 0xf0d2a0][i]!))) }),
  big_acorn: () => ({ solid: acorn([0x8a5240, 0xc98a4a, 0xffe0a0], [0x5f3943, 0x8a5240, 0xb0714a], 0x5f3943) }),
  red_cone: () => ({ solid: join([0, 1, 2, 3, 4, 5].map(i => part(put(new THREE.ConeGeometry(0.16 * Math.sin((i + 1.4) / 7.4 * Math.PI) + 0.02, 0.12, 8), [0, 0.07 + i * 0.065, 0], [Math.PI, i * 0.4, 0]), i % 2 ? 0xb0604c : 0x8a3f38))) }),
  owl_feather: () => ({ solid: feather([0x9a6a4a, 0xe8c49a, 0xfff6e2], 0x8a5240, 0xfff3dc) }),
  ember_feather: () => ({ glow: feather([0xc8322f, 0xff7a3c, 0xffe08a], 0xffc04a, 0xfff3c0) }),
  blue_egg: () => ({ glow: soft(put(turned([[0, 0], [0.1, 0.03], [0.165, 0.14], [0.15, 0.27], [0.08, 0.38], [0, 0.41]]), [0, 0.02, 0]), [0x3f8fc8, 0x7fd0ee, 0xe6fbff], c => { if (Math.sin(c.p.x * 61 + c.p.y * 23) * Math.sin(c.p.y * 57 + c.p.z * 41) > 0.45) toward(c, new THREE.Color(0x5a4a86), 0.8); }) }),
  glow_mushroom: () => ({ solid: soft(put(turned([[0, 0], [0.06, 0.01], [0.045, 0.14], [0.05, 0.24], [0, 0.25]]), [0, 0, 0]), [0xb9a9d6, 0xf3e9ff, 0xffffff]), glow: soft(put(turned([[0, 0.02], [0.17, 0], [0.18, 0.05], [0.11, 0.14], [0, 0.18]]), [0, 0.21, 0]), [0x6a4ad0, 0xa98bff, 0xf0e4ff]) }),
  golden_leaf: () => ({ glow: join([soft(put(petal({ long: 0.44, wide: 0.34, thick: 0.03, bend: 0.1, tip: 1.6, belly: 0.32, rows: 10, sides: 8 }), [0, 0.12, 0]), GOLD), part(tube([[0, 0, 0], [0.015, 0.1, 0.01], [0, 0.3, 0.035], [0, 0.5, 0.05]], t => 0.014 * (1 - t * 0.7), 8, 5), golds[2])]) }),
  curly_wood: () => ({ solid: join([part(put(new THREE.CylinderGeometry(0.21, 0.22, 0.13, 9), [0, 0.22, 0], [Math.PI / 2, 0, 0]), 0x5f3943), ...[0.18, 0.145, 0.11, 0.075, 0.04].map((r, i) => bare(part(put(new THREE.CylinderGeometry(r, r, 0.14 + i * 0.006, 16), [0.012 * i, 0.22 + 0.01 * i, 0], [Math.PI / 2, 0, 0]), i % 2 ? 0xb0714a : 0xf0c890)))]) }),
  silver_acorn: () => ({ glow: acorn(SILVER, [0x5c6cc0, 0x8d9ad6, 0xd3dcf4], 0x8d9ad6) }),
  red_resin: () => ({ glow: join([soft(put(turned([[0, 0], [0.09, 0.02], [0.15, 0.1], [0.14, 0.2], [0.07, 0.33], [0.015, 0.44], [0, 0.45]]), [0, 0.02, 0]), [0x9a1f3a, 0xe8503f, 0xffc0a0]), bare(part(put(new THREE.SphereGeometry(0.026, 8, 6), [-0.05, 0.2, 0.125]), 0xffffff))]) }),
  glowing_heartwood: () => ({ solid: part(put(new THREE.CylinderGeometry(0.17, 0.19, 0.4, 7, 1, true, 0.9, 4.5), [0, 0.22, 0]), 0x6e2f35), glow: soft(put(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 7), [0, 0.24, 0.02]), [0xe0561f, 0xff8f4c, 0xffe9b0]) }),
};
/** Call once, before anyone holds one. */
export function makeTools() {
  const shapes = ITEM_SHAPES as Record<string, () => Look>;
  for (const [name, light, dark, size] of [['stone', 0xe2d8c4, 0x8d8497, 1], ['amber', 0xffe08a, 0xe08a2a, 1.08], ['silver', 0xfff4ea, 0xd393b4, 1.16]] as const) { shapes[TOOLS[name].axe] = () => ({ solid: axe(light, dark, size) }); }
  shapes.log_birch = () => ({ solid: log(0xe9e2d6, 0xf0d2a0, 0xdba468) }); shapes.log_oak = () => ({ solid: log(0x785240, 0xdba468, 0xb0714a) }); shapes.log_redwood = () => ({ solid: log(0x8a3f38, 0xf0a47c, 0xc8644c) });
  Object.assign(shapes, FINDS);
}
