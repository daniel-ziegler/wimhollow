// What a rock hides now and then: one rare thing and one extremely rare thing for each ore. Only the page for trying to mine knows them so far.
import * as THREE from 'three';
import { ITEM_SHAPES } from '../view/items';
import { boulder, crystal, join, put } from '../view/shapes';
import { faceted, hoop, petal, soft, turned, type Tones } from '../view/soft';
import type { Luck } from './panel';
import type { PickName } from './picks';
import type { Ore } from './rock';

export type Rarity = 'rare' | 'epic';
export type Treasure = 'amber_bee' | 'amber_flower' | 'star_iron' | 'fallen_star' | 'moon_pearl' | 'moonbell';
export const TREASURES: Record<Ore, Record<Rarity, { item: Treasure; name: string; light: number }>> = {
  amber: { rare: { item: 'amber_bee', name: 'Bee in amber', light: 0xffdf86 }, epic: { item: 'amber_flower', name: 'Flower in amber', light: 0xffc2d8 } },
  iron_nugget: { rare: { item: 'star_iron', name: 'Star iron', light: 0x9fd4ff }, epic: { item: 'fallen_star', name: 'Fallen star', light: 0xffe98a } },
  dawnsilver: { rare: { item: 'moon_pearl', name: 'Moon pearl', light: 0xe6dcff }, epic: { item: 'moonbell', name: 'Moonbell', light: 0xbfe6ff } },
};

/** The share of rocks that hold one, with a plain pickaxe, no luck and no perfect blow. The extremely rare one is next to impossible then. */
const ODDS: Record<Rarity, number> = { rare: 1 / 300, epic: 1 / 15000 };
/** How many times as likely each gets: with a pickaxe, with luck, and if every blow was perfect. All three multiply, so it takes all of them together. A blow on a wrong spot halves it. */
const BETTER: Record<Rarity, { pick: Record<PickName, number>; luck: Record<Luck, number>; perfect: number }> = {
  rare: { pick: { stone: 1, amber: 1.4, iron: 2 }, luck: { 0: 1, 2: 1.5, 5: 2.5 }, perfect: 2.4 },
  epic: { pick: { stone: 1, amber: 2, iron: 4 }, luck: { 0: 1, 2: 2, 5: 4 }, perfect: 3.125 },
};
const CHIPPED = 0.5;
/** perfect: the share of the blows on this rock that were perfect. clean: whether none hit a wrong spot. */
export function oddsOf(pick: PickName, luck: Luck, perfect: number, clean: boolean): Record<Rarity, number> {
  const of = (r: Rarity) => ODDS[r] * BETTER[r].pick[pick] * BETTER[r].luck[luck] * (1 + (BETTER[r].perfect - 1) * perfect) * (clean ? 1 : CHIPPED);
  return { rare: of('rare'), epic: of('epic') };
}
export function roll(odds: Record<Rarity, number>, chance = Math.random()): Rarity | null { return chance < odds.epic ? 'epic' : chance < odds.epic + odds.rare ? 'rare' : null; }

interface Look { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const AMBER: Tones = [0xc8641c, 0xf59f2c, 0xffdf86], HONEY: Tones = [0xf0a030, 0xffc95c, 0xfff0b8], INK: Tones = [0x2b1d33, 0x4a3040, 0x6d4a50], NIGHT: Tones = [0x2b2f5c, 0x4d5596, 0x8d9ad6], SKY: Tones = [0x6fb8f2, 0xa9dcff, 0xf0fbff], GOLD: Tones = [0xf2a93a, 0xffd862, 0xfff6c8], SILVER: Tones = [0xb794bd, 0xf3c3c4, 0xfff0dc], PEARL: Tones = [0xbfb0ea, 0xe9dfff, 0xffffff], MOON: Tones = [0x7f9fdc, 0xb9dcff, 0xf4fcff], ROSE: Tones = [0xe88fae, 0xffc2d4, 0xfff2f4];
const ball = (x: number, y: number, z: number, wide: number, tall = wide, deep = wide) => put(new THREE.SphereGeometry(1, 16, 12), [x, y, z], [0, 0, 0], [wide, tall, deep]);
/** A lump of amber with a paler window in front, so that what is inside shows. */
const lump = () => [soft(ball(0, 0.27, -0.03, 0.24, 0.27, 0.15), AMBER), soft(ball(0, 0.27, 0.035, 0.185, 0.21, 0.115), HONEY)];
function star(points: number, wide: number, narrow: number, deep: number) {
  const s = new THREE.Shape(); for (let i = 0; i < points * 2; i++) { const a = i / points * Math.PI, r = i % 2 ? narrow : wide; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: deep * 0.7, bevelSize: 0.03, bevelSegments: 2 }).translate(0, 0, -deep / 2);
}
const LOOKS: Record<Treasure, () => Look> = {
  amber_bee: () => ({
    glow: join(lump()),
    solid: join([soft(ball(0.045, 0.26, 0.15, 0.075, 0.056, 0.045), INK), soft(ball(-0.05, 0.27, 0.15, 0.045, 0.043, 0.04), INK), soft(ball(0.03, 0.26, 0.172, 0.018, 0.053, 0.03), GOLD), soft(ball(0.075, 0.26, 0.166, 0.015, 0.045, 0.028), GOLD),
      ...[0.35, -0.3].map(lean => soft(put(petal({ long: 0.15, wide: 0.075, thick: 0.012, tip: 0.7 }), [0.01, 0.3, 0.165], [0, 0, lean]), [0xd8c7a0, 0xfff3d2, 0xffffff]))]),
  }),
  amber_flower: () => ({
    glow: join([...lump(), ...Array.from({ length: 6 }, (_, i) => soft(put(petal({ long: 0.13, wide: 0.085, thick: 0.02, tip: 0.8, cup: 0.02 }), [0, 0.27, 0.155], [0.12, 0, i / 6 * Math.PI * 2]), ROSE)), soft(ball(0, 0.27, 0.175, 0.036, 0.036, 0.025), GOLD)]),
  }),
  star_iron: () => ({
    solid: soft(faceted(boulder(0.22, 5, 1).applyMatrix4(new THREE.Matrix4().makeScale(1.1, 0.95, 0.9)).translate(0, 0.23, 0)), NIGHT),
    glow: join(([[-0.1, 0.3, 0.15, 0.55, 0.045, 0.17], [0.09, 0.21, 0.17, -0.5, 0.04, 0.14], [0.05, 0.39, 0.06, -0.15, 0.05, 0.19], [-0.07, 0.14, 0.17, 1.4, 0.03, 0.1]] as const).map(([x, y, z, lean, wide, tall]) => soft(faceted(put(crystal(wide, tall), [x, y, z], [0.5, 0, lean])), SKY))),
  }),
  fallen_star: () => ({ glow: join([soft(faceted(put(star(5, 0.29, 0.15, 0.09), [0, 0.3, 0], [0, 0, 0.12])), GOLD), soft(put(star(5, 0.13, 0.07, 0.05), [0, 0.3, 0.09], [0, 0, 0.12]), [0xfff0a8, 0xfffbe0, 0xffffff])]) }),
  moon_pearl: () => ({
    solid: soft(turned([[0, 0], [0.12, 0.01], [0.2, 0.07], [0.225, 0.15], [0.2, 0.155], [0, 0.12]]), SILVER),
    glow: soft(ball(0, 0.26, 0, 0.175), PEARL),
  }),
  moonbell: () => ({
    solid: join([soft(put(hoop(0.05, 0.018), [0, 0.52, 0]), SILVER), soft(ball(0, 0.045, 0.02, 0.05), SILVER)]),
    glow: join([soft(turned([[0, 0.47], [0.09, 0.455], [0.14, 0.38], [0.155, 0.25], [0.2, 0.12], [0.26, 0.07], [0.25, 0.05], [0, 0.07]]), MOON), soft(put(star(4, 0.075, 0.022, 0.012), [0, 0.27, 0.155], [-0.12, 0, 0]), GOLD)]),
  }),
};
/** Call once, together with the pickaxes. */
export function makeTreasures() { Object.assign(ITEM_SHAPES, LOOKS); }
