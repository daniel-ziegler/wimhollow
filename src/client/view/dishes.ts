// What people cook, in the softer look. Three of a kind come on a platter or in a bowl by themselves, so that they look like more of the same. Mixes are pies, soups and stews.
import * as THREE from 'three';
import { DISH_IDS, FINE_SALAD, shining, type DishId, type Ingredient } from '../../rules/dishes';
import type { ShiningId } from '../../rules/gear-items';
import { CROP_ITEMS } from './crops';
import { glowcaps } from './gathered';
import { cloudCheese, edelweiss, grumbleHoney, pilferedSausage, scrambledEgg } from './gear/materials';
import { GARDEN_ITEMS } from './planter-kinds';
import type { Shape } from './items';
import { bare, join, part, put } from './shapes';
import { hoop, petal, soft, times, TONES, tube, turned, veined, type Three, type Tones } from './soft';

const TAU = Math.PI * 2, O: Three = [0, 0, 0];
type Parts = { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] };
/** Puts pieces and whole things together on one plate. */
const serve = (...all: (THREE.BufferGeometry | Parts)[]): Shape => {
  const solid = all.flatMap(a => (a instanceof THREE.BufferGeometry ? [a] : a.solid)), glow = all.flatMap(a => (a instanceof THREE.BufferGeometry ? [] : a.glow));
  return { solid: join(solid), ...(glow.length && { glow: join(glow) }) };
};
const FRUIT = { ...CROP_ITEMS, glowcap: glowcaps, edelweiss, starlit_fruit: GARDEN_ITEMS.starlit_fruit, grumble_honey: grumbleHoney, pilfered_sausage: pilferedSausage, scrambled_egg: scrambledEgg, cloud_cheese: cloudCheese };
const fruit = (id: Ingredient, at: Three, turn: Three, size: number): Parts => {
  const { solid, glow }: Shape = FRUIT[id]();
  return { solid: solid ? [put(solid, at, turn, size)] : [], glow: glow ? [put(glow, at, turn, size)] : [] };
};
/** Darker and warmer, as things get over a fire. */
const roasted = (parts: Parts): Parts => {
  for (const g of parts.solid) for (const name of ['aDeep', 'color', 'aPale']) { const c = g.getAttribute(name); if (c) for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.9, c.getY(i) * 0.72, c.getZ(i) * 0.55); }
  return parts;
};
const ball = (at: Three, size: Three | number, tones: Tones, turn: Three = O) => soft(put(new THREE.SphereGeometry(1, 14, 10), at, turn, size), tones);
/** The flat top of a soup or a filling. */
const pool = (wide: number, y: number, tones: Tones) => soft(new THREE.CylinderGeometry(wide, wide * 0.97, 0.02, 32).translate(0, y, 0), tones);
const sprig = (at: Three, turn: Three, long = 0.2, tones: Tones = TONES.leaf) => soft(put(petal({ long, wide: long * 0.55, thick: 0.014, bend: 0.4, cup: 0.15, rows: 7, sides: 8 }), at, turn), tones, veined);

const CREAM: Tones = [0xb79c93, 0xf6e6cf, 0xfffaf0], CLAY: Tones = [0x7d3f3c, 0xc87555, 0xeba67c], CRUST: Tones = [0x9c5c30, 0xe3a654, 0xffd894], POT: Tones = [0x2e2a4c, 0x5b5684, 0x9690bf];
const MILK: Tones = [0xd8c7d6, 0xfff3ea, 0xffffff], AMBER: Tones = [0xc9682a, 0xf8a63e, 0xffdc8a], RED: Tones = [0x8f1d3c, 0xd8384a, 0xff8570], PLUM: Tones = [0x5c1f6a, 0xa94cb4, 0xe3a0e6], GOURD: Tones = [0xb85a34, 0xf2964a, 0xffc987];

/** A wooden platter with a raised rim and rings in its grain. */
const platter = (wide = 0.4) => soft(turned([[0, 0], [wide * 0.62, 0], [wide * 0.94, 0.035], [wide, 0.065], [wide * 0.95, 0.075], [wide * 0.85, 0.05], [0, 0.045]], 26, 40), TONES.wood, c => { const r = Math.hypot(c.p.x * 1.1, c.p.z); times(c, r < wide * 0.84 ? 0.95 + 0.06 * Math.sin(r * 85) : 1.02); });
/** A bowl. Its inside is `wide` at the top, 0.2 high. */
const bowl = (tones: Tones, band?: Tones, wide = 0.31) => [
  soft(turned([[0, 0], [0.13, 0], [0.14, 0.03], [wide * 0.82, 0.1], [wide, 0.21], [wide + 0.012, 0.235], [wide - 0.02, 0.235], [wide - 0.05, 0.17], [wide * 0.6, 0.08], [0, 0.06]], 28, 36), tones, c => { if (c.p.y > 0.055 && Math.hypot(c.p.x, c.p.z) < wide * 0.6 + (c.p.y - 0.08) * 0.8) times(c, 0.82); }),
  ...(band ? [soft(put(hoop(wide - 0.022, 0.014), [0, 0.18, 0], [Math.PI / 2, 0, 0]), band)] : []),
];
/** The bottom crust of a pie with its wavy rim. */
const crust = () => { const n = 14; return [soft(turned([[0, 0], [0.26, 0], [0.34, 0.12], [0.33, 0.13], [0, 0.12]], 16, 36), CLAY), ...Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return ball([Math.sin(a) * 0.325, 0.145, Math.cos(a) * 0.325], [0.08, 0.042, 0.055], CRUST, [0, a, 0]); })]; };
/** Strips of crust over a pie, there and across. */
const lattice = (at: readonly number[]) => at.flatMap(x => [soft(put(new THREE.CapsuleGeometry(0.028, 0.48, 4, 10), [x, 0.17, 0], [Math.PI / 2, 0, 0]), CRUST), soft(put(new THREE.CapsuleGeometry(0.028, 0.48, 4, 10), [0, 0.185, x], [0, 0, Math.PI / 2]), CRUST)]);
const shell = (tones: Tones, ribs: number) => soft(turned([[0, 0], [0.17, 0], [0.3, 0.09], [0.33, 0.2], [0.28, 0.3], [0.25, 0.3], [0.27, 0.2], [0.2, 0.17], [0, 0.17]], 28, 48), tones, c => { const rib = Math.cos(Math.atan2(c.p.z, c.p.x) * ribs); times(c, 0.9 + 0.1 * rib, 0.8 + 0.18 * rib, 0.78 + 0.18 * rib); });
/** A jar full of jam or syrup, with a cloth tied over it. */
const jar = (tones: Tones, cloth: Tones) => [
  soft(turned([[0, 0], [0.19, 0], [0.235, 0.05], [0.24, 0.27], [0.19, 0.34], [0.19, 0.37], [0, 0.37]], 24, 36), tones), ball([0, 0.375, 0], [0.225, 0.075, 0.225], cloth),
  ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return ball([Math.sin(a) * 0.215, 0.335, Math.cos(a) * 0.215], [0.066, 0.04, 0.045], cloth, [0.5, a, 0]); }), soft(put(hoop(0.205, 0.014), [0, 0.365, 0], [Math.PI / 2, 0, 0]), TONES.gold),
];
/** Slices or cakes that lie on top of each other in a ring. */
const ring = (many: number, each: (a: number, i: number) => (THREE.BufferGeometry | Parts)[]) => Array.from({ length: many }, (_, i) => each(i / many * TAU, i)).flat();
/** A round slice or a small cake that leans on the one before it. */
const cake = (a: number, far: number, y: number, size: number, edge: Tones, top: Tones) => { const at: Three = [Math.sin(a) * far, y, Math.cos(a) * far], lean: Three = [0.22, a, 0]; return [soft(put(new THREE.CylinderGeometry(size, size * 0.94, 0.06, 22), at, lean), edge), soft(put(new THREE.CylinderGeometry(size * 0.84, size * 0.84, 0.066, 22), at, lean), top)]; };

const ROSE: Tones = [0x7a1c4e, 0xc93a7c, 0xf490b4], HONEY: Tones = [0xa9702c, 0xe9b659, 0xffe7a2], NIGHT: Tones = [0x2c2458, 0x54479c, 0x9a90de], SKY: Tones = [0x26407e, 0x4a78c8, 0x9cc4f4], TEA: Tones = [0xa8a04a, 0xdfd98a, 0xf8f5c8], CARROT: Tones = [0xb8562c, 0xf58f45, 0xffcb8c], BUTTER: Tones = [0xd8a63a, 0xffe07a, 0xfff6c4], MOON: Tones = [0x9490b8, 0xdedbf0, 0xffffff];

export const DISH_SHAPES: Record<DishId, () => Shape> = {
  star_salad: () => serve(...bowl(TONES.teal, TONES.gold),
    ...Array.from({ length: 9 }, (_, i) => sprig([Math.sin(i / 9 * TAU) * 0.13, 0.16, Math.cos(i / 9 * TAU) * 0.13], [0.95, i / 9 * TAU, 0], 0.25, i % 2 ? TONES.leaf : [0x3c7a4a, 0x95c95f, 0xd2ea8c])),
    fruit('starberry', [0.01, 0.12, 0.12], [-0.35, 0.2, 0.1], 0.5), fruit('starberry', [-0.17, 0.12, 0.04], [-0.1, -0.7, 0.35], 0.48), fruit('starberry', [0.17, 0.12, 0.03], [-0.1, 0.8, -0.3], 0.48), fruit('starberry', [0.05, 0.18, -0.13], [-0.3, 0.3, -0.2], 0.48), fruit('starberry', [-0.12, 0.2, -0.09], [0, 0, 0.5], 0.46)),
  dewberry_compote: () => serve(...bowl(CREAM, PLUM), pool(0.27, 0.185, PLUM), fruit('dewberry', [-0.1, 0.1, 0.08], [0.3, 0.4, 0.3], 0.72), fruit('dewberry', [0.12, 0.1, 0.05], [0.2, 2, -0.3], 0.72), fruit('dewberry', [0, 0.12, -0.11], [0, 4, 0], 0.72), sprig([0.02, 0.3, 0.02], [0.7, 2.6, 0], 0.17)),
  cloudberry_crumble: () => serve(soft(turned([[0, 0], [0.27, 0], [0.32, 0.03], [0.35, 0.15], [0.33, 0.17], [0.3, 0.14], [0, 0.12]], 20, 36), TONES.teal),
    ...Array.from({ length: 34 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 34) * 0.285, a = i * 2.39996; return ball([Math.sin(a) * r, 0.145 + 0.05 * (1 - r / 0.3), Math.cos(a) * r], 0.04 + 0.014 * (i * 7 % 3), i % 4 ? CRUST : TONES.gold); }),
    fruit('cloudberry', [-0.1, 0.13, 0.09], [0.2, 0, 0.2], 0.6), fruit('cloudberry', [0.12, 0.13, 0.05], [0.2, 1, -0.2], 0.6), fruit('cloudberry', [-0.01, 0.15, -0.12], [0, 2, 0], 0.6)),
  roasted_squash: () => serve(platter(0.44), ...[0.5, 2.1, 3.4, 5.2].map(a => sprig([Math.sin(a) * 0.17, 0.05, Math.cos(a) * 0.17], [1.25, a, 0], 0.24)),
    roasted(fruit('bellsquash', [-0.17, 0.07, 0.07], [0.25, 0.4, 0.16], 0.8)), roasted(fruit('bellsquash', [0.17, 0.07, 0.06], [0.2, 1.4, -0.16], 0.8)), roasted(fruit('bellsquash', [0, 0.08, -0.15], [-0.05, 2.4, 0], 0.92))),
  morel_skewers: () => serve(platter(0.44), ...[-0.1, 0.11].flatMap((z, k) => [
    soft(tube([[-0.46, 0.13, z + 0.02], [0, 0.135, z], [0.46, 0.13, z - 0.02]], () => 0.013, 6, 6), TONES.bark),
    ...[-0.27, -0.02, 0.23].map(x => fruit('moonmorel', [x, 0.135, z], [0.15 + k * 0.5, 0, -Math.PI / 2], 0.46)),
  ]), sprig([-0.3, 0.06, 0.24], [1.2, 0.9, 0], 0.2)),
  glowcap_broth: () => serve(...bowl(POT, TONES.gold), { solid: [], glow: [pool(0.27, 0.185, [0x2f8fae, 0x6fdce0, 0xc8fff0])] }, fruit('glowcap', [-0.02, 0.13, -0.02], [0, 0.3, 0], 0.5), sprig([0.13, 0.2, 0.12], [1.2, 0.9, 0], 0.13)),
  meadow_tart: () => serve(...crust(), pool(0.29, 0.14, RED), ...Array.from({ length: 6 }, (_, i) => fruit('starberry', [Math.sin(i / 6 * TAU) * 0.18, 0.15, Math.cos(i / 6 * TAU) * 0.18], [1.05, i / 6 * TAU + Math.PI, 0], 0.36)), fruit('dewberry', [0, 0.08, 0], O, 0.62)),
  three_berry_pie: () => serve(...crust(), pool(0.29, 0.14, PLUM),
    ...[-0.17, 0, 0.17].flatMap((x, i) => { const long = i === 1 ? 0.6 : 0.5; return [soft(put(new THREE.CapsuleGeometry(0.028, long, 4, 10), [x, 0.17, 0], [Math.PI / 2, 0, 0]), CRUST), soft(put(new THREE.CapsuleGeometry(0.028, long, 4, 10), [0, 0.195, x], [0, 0, Math.PI / 2]), CRUST)]; }),
    fruit('starberry', [-0.085, 0.2, 0.12], [0.6, -0.4, 0.2], 0.42), fruit('dewberry', [0.09, 0.14, 0.08], [0, 1, 0], 0.55), fruit('cloudberry', [0, 0.16, -0.09], O, 0.6), sprig([-0.08, 0.2, -0.08], [1, -2, 0], 0.15)),
  // A whole nut in its shell on top, with an edelweiss beside it.
  nutshell_pie: () => serve(...crust(), pool(0.29, 0.14, HONEY), ...lattice([-0.17, 0.17]),
    roasted(fruit('acorn_squash', [-0.05, 0.13, -0.03], [0.15, 0.3, 0.12], 0.5)), fruit('edelweiss', [0.13, 0.2, 0.13], [0.5, 0.3, -0.15], 0.5), roasted(fruit('bellsquash', [0.17, 0.13, -0.11], [0.1, 1, -0.2], 0.42)), sprig([-0.2, 0.19, 0.12], [1, -0.7, 0], 0.17)),
  // A nest of crust, with something in it that glitters.
  magpie_pie: () => serve(...crust(), pool(0.29, 0.14, CARROT),
    ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, r = 0.21 + 0.022 * Math.sin(i * 2.3); return soft(put(new THREE.CapsuleGeometry(0.021, 0.15, 4, 8), [Math.sin(a) * r, 0.175 + 0.028 * (i % 3), Math.cos(a) * r], [Math.PI / 2, a + Math.PI / 2 + 0.3 * Math.sin(i * 1.7), 0]), i % 4 ? CRUST : HONEY); }),
    fruit('lantern_gourd', [-0.02, 0.16, -0.02], [0.05, 0.4, 0.1], 0.46), fruit('moonmorel', [0.13, 0.15, 0.06], [0.2, 0, -0.35], 0.42), ball([-0.12, 0.2, 0.1], 0.045, TONES.gold), ball([0.02, 0.19, 0.15], 0.036, SKY), soft(put(petal({ long: 0.27, wide: 0.075, thick: 0.014, bend: 0.25, rows: 8, sides: 8 }), [-0.13, 0.2, -0.07], [0.3, -0.4, 0.35]), [0x245a66, 0x3f9d9a, 0x9be0d2])),
  // Five long points of crust with gold in the middle.
  shooting_star_pie: () => { const { solid, glow } = GARDEN_ITEMS.starlit_fruit(), fruits = (['dewberry', 'cloudberry', 'dewberry', 'cloudberry', 'dewberry'] as const).map((id, i) => { const a = (i + 0.5) / 5 * TAU; return fruit(id, [Math.sin(a) * 0.23, 0.13, Math.cos(a) * 0.23], [0, i, 0], 0.27); });
    return serve(...crust(), pool(0.29, 0.14, PLUM), ...Array.from({ length: 5 }, (_, i) => soft(put(petal({ long: 0.31, wide: 0.15, thick: 0.05, bend: 0.05, tip: 1.7, belly: 0.2, rows: 6, sides: 8 }), [0, 0.18, 0], [Math.PI / 2, 0, i / 5 * TAU]), CRUST)),
      { solid: [put(solid, [0, 0.2, 0], [0.35, 0, 0], 0.4)], glow: [put(glow!, [0, 0.2, 0], [0.35, 0, 0], 0.4)] }, ...fruits); },
  // Folded crêpes in a fan, with a moon of cream and the starlit fruit in it.
  harvest_moon_crepes: () => { const { solid, glow } = GARDEN_ITEMS.starlit_fruit(), moon = Array.from({ length: 13 }, (_, i) => { const k = i / 12, a = 0.9 + k * 4.5, r = 0.02 + 0.04 * Math.sin(k * Math.PI); return ball([Math.sin(a) * 0.2, 0.185 + r * 0.3, Math.cos(a) * 0.2], [r, r * 0.7, r], BUTTER); });
    return serve(platter(0.46), ...ring(6, a => [0, 1, 2].map(k => soft(put(petal({ long: 0.4 - k * 0.035, wide: 0.3 - k * 0.025, thick: 0.02, bend: 0.1, tip: 0.42, belly: 0.72, rows: 20, sides: 14 }), [0, 0.075 + k * 0.024, 0], [Math.PI / 2 - 0.06, 0, a + k * 0.09]), CRUST, c => { const spot = Math.sin(c.p.x * 34 + a * 3) * Math.sin(c.p.z * 31 + a), far = Math.hypot(c.p.x, c.p.z); if (spot > 0.35) times(c, 0.9, 0.78, 0.6); else if (far > 0.35 - k * 0.035) times(c, 0.95, 0.86, 0.72); }))),
      ...moon, { solid: [put(solid, [0, 0.16, 0], [0.25, 0, 0], 0.5)], glow: [put(glow!, [0, 0.16, 0], [0.25, 0, 0], 0.5)] }, ...[0.5, 2.6, 4.7].map(a => fruit('buckwheat', [Math.sin(a) * 0.35, 0.06, Math.cos(a) * 0.35], [1.1, a, 0], 0.3)).slice(0, 2)); },
  // Two carrots in a pool of honey, with the pot beside them.
  honey_carrots: () => serve(platter(0.46), { solid: [], glow: [soft(new THREE.CylinderGeometry(0.34, 0.34, 0.016, 36).translate(0, 0.06, 0), HONEY)] }, ...[0.02, 0.21].map((z, i) => roasted(fruit('unicorn_carrot', [0.22, 0.13, z], [0, i * 0.16 - 0.08, Math.PI / 2], 0.6))), fruit('grumble_honey', [0.03, 0.06, -0.2], [0, 0.4, 0], 0.72), sprig([-0.31, 0.07, 0.12], [1.25, 0.8, 0], 0.17), ball([-0.06, 0.21, 0.06], 0.028, AMBER), ball([0.08, 0.2, 0.24], 0.024, AMBER)),
  // Squash and slices of sausage in a black iron pan.
  picnic_skillet: () => serve(soft(turned([[0, 0], [0.31, 0], [0.38, 0.09], [0.365, 0.1], [0.3, 0.035], [0, 0.03]], 22, 40), POT), soft(tube([[0.35, 0.08, 0], [0.48, 0.11, 0], [0.66, 0.13, 0]], t => 0.03 + 0.012 * t, 12, 10), TONES.wood),
    roasted(fruit('acorn_squash', [-0.16, 0.05, -0.08], [0.15, 0.5, 0.1], 0.5)), roasted(fruit('acorn_squash', [0.13, 0.05, -0.15], [0.1, 1.6, -0.1], 0.46)), fruit('pilfered_sausage', [0.02, 0.02, 0.13], [-0.55, 0.1, 0.1], 0.86), ...([[-0.21, 0.17], [0.23, 0.08]] as const).map(([x, z]) => sprig([x, 0.07, z], [1.2, x * 4, 0], 0.17)), ball([0.24, 0.06, 0.19], 0.035, HONEY)),
  // Folded over its filling, with a whirl on top.
  whirly_omelet: () => serve(platter(0.46), ball([0, 0.11, 0], [0.32, 0.09, 0.21], BUTTER), ball([0, 0.16, -0.05], [0.31, 0.1, 0.17], BUTTER), ...[-0.2, -0.07, 0.07, 0.2].map((x, i) => ball([x, 0.1, 0.19], [0.055, 0.035, 0.05], i % 2 ? HONEY : TONES.leaf)),
    soft(tube(Array.from({ length: 24 }, (_, i): Three => { const t = i / 23, a = t * TAU * 2.2, r = 0.13 * (1 - t) + 0.012; return [Math.sin(a) * r, 0.255 + 0.05 * t, -0.04 + Math.cos(a) * r]; }), t => 0.026 - 0.01 * t, 70, 8), AMBER), roasted(fruit('button_squash', [-0.31, 0.05, 0.12], [0.1, 0.5, 0.1], 0.36)), roasted(fruit('button_squash', [0.31, 0.05, 0.1], [0.1, 2, -0.1], 0.36)), sprig([0.12, 0.24, 0.07], [1.1, 0.8, 0], 0.16)),
  // A pot of melted cheese that puffs up like a cloud, and heartbeets to dip.
  cloud_fondue: () => serve(...bowl(ROSE, TONES.gold, 0.33), pool(0.29, 0.185, BUTTER), ...([[0, 0.2, 0.02, 0.13], [-0.13, 0.195, 0.05, 0.09], [0.13, 0.195, 0.07, 0.09], [0.02, 0.195, 0.16, 0.085], [-0.05, 0.195, -0.13, 0.09]] as const).map(([x, y, z, r]) => ball([x, y, z], [r, r * 0.75, r], [0xe0a03c, 0xffe28a, 0xfff8d8])),
    fruit('heartbeet', [-0.19, 0.17, -0.1], [0.1, 0.3, 0.45], 0.36), fruit('heartbeet', [0.18, 0.17, -0.12], [0.1, 1.5, -0.4], 0.36), soft(tube([[0.05, 0.25, 0.02], [0.2, 0.42, -0.02], [0.36, 0.56, -0.05]], () => 0.013, 8, 7), TONES.wood)),
  // Round biscuits with a paw of dough on them, beside a carrot.
  hog_biscuits: () => serve(platter(0.44), ...ring(5, a => cake(a, 0.2, 0.1, 0.14, CRUST, HONEY)), ...cake(0.8, 0.02, 0.18, 0.15, CRUST, HONEY), ball([0, 0.225, 0.02], [0.055, 0.016, 0.045], CARROT), ...[-0.06, 0, 0.06].map(x => ball([x, 0.225, -0.055 - 0.012 * (x ? 0 : 1)], [0.02, 0.014, 0.024], CARROT)), roasted(fruit('unicorn_carrot', [0.3, 0.09, 0.27], [0, 0.5, Math.PI / 2], 0.42))),
  stuffed_squash: () => serve(platter(0.42), put(shell(GOURD, 8), [0, 0.05, 0]), ball([0, 0.29, 0], [0.24, 0.09, 0.24], CRUST), fruit('moonmorel', [-0.07, 0.26, -0.02], [0.1, 0, 0.2], 0.62), fruit('dewberry', [0.12, 0.25, 0.05], [0, 1, -0.2], 0.6), fruit('dewberry', [0, 0.24, 0.15], [0.2, 3, 0], 0.5), sprig([0.02, 0.32, -0.13], [0.6, 2.8, 0], 0.2), ...[0.6, 2.7, 4.6].map(a => sprig([Math.sin(a) * 0.22, 0.06, Math.cos(a) * 0.22], [1.25, a, 0], 0.18))),
  lantern_soup: () => serve(shell(GOURD, 8), { solid: [], glow: [pool(0.255, 0.255, [0xe08a2e, 0xffd35e, 0xfff3b0])] }, fruit('glowcap', [0, 0.17, 0], [0, 0.4, 0], 0.55), sprig([-0.13, 0.27, 0.12], [1.1, -0.9, 0], 0.15)),
  wartlock_stew: () => serve(...[0.5, 2.6, 4.7].map(a => ball([Math.sin(a) * 0.17, 0.03, Math.cos(a) * 0.17], [0.045, 0.06, 0.045], POT)),
    put(join([soft(turned([[0, 0], [0.2, 0.02], [0.31, 0.14], [0.27, 0.27], [0.31, 0.3], [0.29, 0.325], [0.24, 0.3], [0, 0.27]], 28, 36), POT)]), [0, 0.03, 0]), pool(0.25, 0.3, [0x3f6a35, 0x8fb84a, 0xd6e68a]),
    ...([[-0.14, 0.1, 0.05], [0.13, 0.13, 0.038], [0.02, 0.19, 0.03], [0.17, -0.02, 0.028]] as const).map(([x, z, r]) => ball([x, 0.32, z], r, [0x6d9440, 0xb5d766, 0xeef7b0])), fruit('moonmorel', [-0.05, 0.22, -0.07], [0.1, 0, 0.25], 0.6), fruit('glowcap', [0.1, 0.27, -0.07], [0, 1, 0], 0.32)),
  silk_soup: () => serve(...bowl([0x6a3a6c, 0xb77fb4, 0xe6bfe0], TONES.cream), pool(0.27, 0.185, GOURD),
    soft(tube(Array.from({ length: 22 }, (_, i): Three => { const t = i / 21, a = t * TAU * 2.4, r = 0.04 + 0.19 * t; return [Math.sin(a) * r, 0.198, Math.cos(a) * r]; }), t => 0.015 - 0.007 * t, 60, 6), MILK), fruit('starberry', [0, 0.21, 0.03], [1.2, 0.4, 0], 0.4), sprig([0.03, 0.2, -0.04], [1.2, 2.4, 0], 0.15)),
  cloud_pudding: () => serve(soft(turned([[0, 0], [0.24, 0], [0.36, 0.03], [0.38, 0.05], [0.33, 0.055], [0, 0.03]], 18, 40), TONES.teal), pool(0.29, 0.05, AMBER),
    ...([[0, 0.13, 0, 0.17], [-0.14, 0.11, 0.09, 0.12], [0.15, 0.11, 0.07, 0.12], [0.03, 0.11, 0.16, 0.11], [-0.05, 0.12, -0.14, 0.13], [0.13, 0.12, -0.1, 0.11], [0, 0.25, 0, 0.12]] as const).map(([x, y, z, r]) => ball([x, y, z], [r, r * 0.86, r], MILK)),
    fruit('cloudberry', [0, 0.28, 0], O, 0.55), ball([-0.17, 0.19, 0.12], 0.03, TONES.gold), ball([0.16, 0.2, 0.12], 0.025, TONES.gold), ball([0.02, 0.21, 0.2], 0.022, TONES.gold)),
  // Three of a kind.
  glazed_carrots: () => serve(platter(0.46), soft(new THREE.CylinderGeometry(0.33, 0.33, 0.012, 32).translate(0, 0.06, 0), HONEY),
    ...[-0.17, 0, 0.17].map((z, i) => roasted(fruit('unicorn_carrot', [0.25, 0.13, z], [0, (i - 1) * 0.14, Math.PI / 2], 0.62))), sprig([-0.3, 0.07, 0.2], [1.25, 0.8, 0], 0.18), ball([0.05, 0.2, 0.02], 0.028, BUTTER), ball([-0.12, 0.2, 0.17], 0.022, BUTTER)),
  buttered_squash: () => serve(platter(0.44), ...ring(3, a => [roasted(fruit('button_squash', [Math.sin(a) * 0.19, 0.04, Math.cos(a) * 0.19], [0.2, a, 0], 0.52)), soft(put(new THREE.BoxGeometry(0.1, 0.05, 0.1), [Math.sin(a) * 0.21, 0.38, Math.cos(a) * 0.21], [0.2, a + 0.5, 0]), BUTTER)]), ...[1, 3.1, 5.2].map(a => sprig([Math.sin(a) * 0.24, 0.06, Math.cos(a) * 0.24], [1.25, a, 0], 0.17))),
  truffle_rounds: () => serve(platter(0.44), ...ring(7, (a, i) => cake(a, 0.23, 0.1 + (i % 2) * 0.012, 0.125, HONEY, MOON)), ...cake(0.4, 0.02, 0.17, 0.13, HONEY, MOON), fruit('moon_truffle', [0, 0.19, 0], O, 0.3), sprig([0.16, 0.18, 0.17], [1.1, 0.8, 0], 0.16)),
  baked_acorn_squash: () => serve(soft(turned([[0, 0], [0.27, 0], [0.36, 0.05], [0.4, 0.14], [0.375, 0.15], [0.33, 0.08], [0, 0.06]], 20, 40), CLAY), ...ring(3, a => [roasted(fruit('acorn_squash', [Math.sin(a) * 0.17, 0.06, Math.cos(a) * 0.17], [0.15, a, 0], 0.56)), ball([Math.sin(a) * 0.2, 0.42, Math.cos(a) * 0.2], [0.07, 0.03, 0.07], HONEY)]), ...[1, 3.1, 5.2].map(a => sprig([Math.sin(a) * 0.27, 0.09, Math.cos(a) * 0.27], [1.1, a, 0], 0.18))),
  elderberry_syrup: () => serve(...jar(NIGHT, CREAM), fruit('elderberry', [0.2, 0, 0.2], [0.25, 0.6, -0.5], 0.42), sprig([-0.16, 0.03, 0.24], [1.3, -0.7, 0], 0.2)),
  gourd_puree: () => serve(...bowl(TONES.teal, TONES.gold), pool(0.27, 0.185, AMBER), ball([0, 0.19, 0], [0.21, 0.05, 0.21], AMBER), ball([0, 0.235, 0], [0.13, 0.045, 0.13], AMBER), ball([0, 0.275, 0], [0.06, 0.045, 0.06], AMBER),
    soft(tube(Array.from({ length: 16 }, (_, i): Three => { const a = i / 15 * TAU * 1.4, r = 0.21 - 0.12 * i / 15; return [Math.sin(a) * r, 0.225 + 0.045 * i / 15, Math.cos(a) * r]; }), t => 0.014 - 0.006 * t, 40, 6), MILK), fruit('lantern_gourd', [0.13, 0.22, -0.1], [0.1, 0.5, -0.25], 0.3)),
  bilberry_bowl: () => serve(...bowl(CREAM, SKY), pool(0.27, 0.185, MILK), fruit('bilberry', [-0.09, 0.15, 0.06], [0.2, 0.3, 0.1], 0.5), fruit('bilberry', [0.11, 0.15, 0.05], [0.2, 2.2, -0.1], 0.46), fruit('bilberry', [0.01, 0.17, -0.11], [0, 4, 0], 0.46)),
  heartbeet_soup: () => serve(...bowl(POT, ROSE), pool(0.27, 0.185, ROSE), ball([0.05, 0.196, 0.08], [0.1, 0.018, 0.08], MILK), ball([-0.02, 0.2, 0.12], [0.045, 0.014, 0.04], MILK), fruit('heartbeet', [-0.09, 0.12, -0.07], [0.1, 0.3, 0.25], 0.46)),
  gilded_porridge: () => serve(...bowl(CLAY, TONES.gold), ball([0, 0.18, 0], [0.265, 0.06, 0.265], HONEY), ...ring(18, (_, i) => { const r = 0.21 * Math.sqrt((i + 0.5) / 18), a = i * 2.39996; return [ball([Math.sin(a) * r, 0.235 - r * r * 0.7, Math.cos(a) * r], 0.022 + 0.006 * (i % 3), i % 3 ? BUTTER : CRUST)]; }), fruit('buckwheat', [-0.03, 0.2, -0.04], [0.25, 0.4, 0.2], 0.42)),
  edelweiss_tea: () => serve(soft(turned([[0, 0], [0.3, 0], [0.37, 0.04], [0.35, 0.05], [0.2, 0.025], [0, 0.025]], 18, 40), MILK), ...bowl(MILK, TONES.gold, 0.26).map(g => put(g, [0, 0.03, 0], O, 1)), pool(0.225, 0.215, TEA), soft(tube(Array.from({ length: 12 }, (_, i): Three => { const a = i / 11 * Math.PI; return [0.23 + Math.sin(a) * 0.13, 0.22 - 0.13 * i / 11, 0]; }), () => 0.02, 20, 8), MILK), fruit('edelweiss', [-0.03, 0.2, 0.02], [0.3, 0.2, 0], 0.4)),
  // Mixes from the meadow where people begin.
  berry_jam: () => serve(...jar(PLUM, RED), fruit('dewberry', [0.24, 0, 0.17], [0, 1, 0], 0.5), fruit('starberry', [-0.2, 0.02, 0.24], [-0.2, 0.3, 0.5], 0.4)),
  carrot_soup: () => serve(...bowl(CREAM, CARROT), pool(0.27, 0.185, CARROT), fruit('unicorn_carrot', [-0.02, 0.24, -0.06], [0.35, 0, -0.7], 0.42), fruit('dewberry', [0.13, 0.13, 0.08], [0, 1, 0], 0.5), sprig([-0.13, 0.2, 0.13], [1.2, -0.8, 0], 0.14)),
  star_stew: () => serve(...bowl(TONES.teal, RED), pool(0.27, 0.185, RED), fruit('starberry', [-0.12, 0.14, 0.07], [-0.4, -0.4, 0.3], 0.42), fruit('starberry', [0.1, 0.14, 0.1], [-0.4, 0.5, -0.2], 0.42), fruit('unicorn_carrot', [0.03, 0.27, -0.1], [0.2, 0, -0.6], 0.38)),
  cloud_jam: () => serve(...jar(PLUM, AMBER), fruit('dewberry', [0.23, 0, 0.18], [0, 1, 0], 0.5), fruit('cloudberry', [-0.2, 0, 0.21], O, 0.55)),
  midnight_jam: () => serve(...jar(NIGHT, SKY), fruit('elderberry', [0.22, 0, 0.17], [0.25, 0.6, -0.5], 0.38), fruit('bilberry', [-0.2, 0, 0.23], [0, 0.4, 0], 0.4)),
  stubborn_stew: () => serve(...bowl(POT, TONES.gold), pool(0.27, 0.185, ROSE), fruit('heartbeet', [-0.12, 0.12, 0.03], [0.1, 0.3, 0.3], 0.42), fruit('heartbeet', [0.12, 0.12, -0.08], [0.1, 1.5, -0.25], 0.42), fruit('moon_truffle', [0.06, 0.16, 0.12], O, 0.3)),
  wayfinder_soup: () => serve(shell(CARROT, 9), { solid: [], glow: [pool(0.255, 0.255, [0xc9682a, 0xf8b04e, 0xffe6a0])] }, fruit('lantern_gourd', [-0.08, 0.22, 0], [0.1, 0.4, 0.2], 0.38), fruit('unicorn_carrot', [0.13, 0.33, 0], [0.2, 0, -0.45], 0.36)),
  foragers_hash: () => serve(platter(0.44), ...ring(16, (_, i) => { const r = 0.28 * Math.sqrt((i + 0.5) / 16), a = i * 2.39996; return [soft(put(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14), [Math.sin(a) * r, 0.13 - r * 0.15, Math.cos(a) * r], [0.6 * Math.cos(i), a, 0.5 * Math.sin(i * 2)]), i % 4 === 3 ? HONEY : CARROT)]; }), fruit('moonmorel', [-0.1, 0.14, 0.04], [0.1, 0, 0.35], 0.5), fruit('moonmorel', [0.12, 0.13, -0.05], [0.1, 1, -0.4], 0.46), sprig([0.1, 0.16, 0.18], [1.1, 0.6, 0], 0.18)),
  squash_roast: () => serve(platter(0.46), roasted(fruit('acorn_squash', [-0.2, 0.05, 0.06], [0.1, 0.4, 0.1], 0.52)), roasted(fruit('acorn_squash', [0.05, 0.05, 0.2], [0.15, 1.4, 0], 0.48)), roasted(fruit('bellsquash', [0.12, 0.06, -0.12], [0, 1, -0.1], 0.9)), ...[0.9, 2.6, 4.4, 5.6].map(a => sprig([Math.sin(a) * 0.27, 0.06, Math.cos(a) * 0.27], [1.25, a, 0], 0.2))),
  tiptoe_fritters: () => serve(platter(0.44), ...ring(5, a => cake(a, 0.2, 0.11, 0.155, CRUST, BUTTER)), ...cake(0.8, 0.02, 0.19, 0.16, CRUST, BUTTER), ball([0, 0.25, 0], [0.1, 0.045, 0.1], MILK), fruit('cloudberry', [0, 0.26, 0], O, 0.42), sprig([0.13, 0.22, 0.1], [1, 0.9, 0], 0.13)),
};
/** The same salad, chopped well: small gold stars stand around it. */
export const fineSalad = () => starred(DISH_SHAPES.star_salad());
/** A boosted dish has the same stars. */
export const SHINING_SHAPES = Object.fromEntries(([...DISH_IDS, FINE_SALAD] as const).map(id => [shining(id), () => starred(DISH_SHAPES[id === FINE_SALAD ? 'star_salad' : id]())])) as Record<ShiningId, () => Shape>;
function starred({ solid, glow }: Shape): Shape {
  const star = (x: number, y: number, z: number, size: number) => bare(part(new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.45 : 1; return new THREE.Vector2(Math.sin(a) * r * size, Math.cos(a) * r * size); })), { depth: 0.012, bevelEnabled: false }).translate(x, y, z), 0xffe38f));
  return { ...(solid && { solid }), glow: join([...(glow ? [glow] : []), star(-0.3, 0.46, 0.05, 0.075), star(0.29, 0.5, 0, 0.09), star(0.12, 0.62, -0.05, 0.055), star(-0.13, 0.58, -0.05, 0.045), star(0.37, 0.3, 0.12, 0.05)]) };
}
