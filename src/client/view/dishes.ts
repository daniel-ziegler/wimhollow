// What people cook, in the softer look. Three of a kind come on a platter or in a bowl by themselves, so that they look like more of the same. Mixes are pies, soups and stews.
import * as THREE from 'three';
import { DISH_IDS, FINE_SALAD, shining, type DishId } from '../../rules/dishes';
import type { ShiningId } from '../../rules/gear-items';
import { CROP_ITEMS } from './crops';
import { glowcaps } from './gathered';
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
const FRUIT = { ...CROP_ITEMS, glowcap: glowcaps };
const fruit = (id: 'starberry' | 'dewberry' | 'cloudberry' | 'bellsquash' | 'moonmorel' | 'glowcap', at: Three, turn: Three, size: number): Parts => {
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
const MILK: Tones = [0xd8c7d6, 0xfff3ea, 0xffffff], AMBER: Tones = [0xc9682a, 0xf8a63e, 0xffdc8a], RED: Tones = [0x8f1d3c, 0xd8384a, 0xff8570], PLUM: Tones = [0x3c2d7a, 0x6d5cc0, 0xa99bea], GOURD: Tones = [0xb85a34, 0xf2964a, 0xffc987];

/** A wooden platter with a raised rim and rings in its grain. */
const platter = (wide = 0.4) => soft(turned([[0, 0], [wide * 0.62, 0], [wide * 0.94, 0.035], [wide, 0.065], [wide * 0.95, 0.075], [wide * 0.85, 0.05], [0, 0.045]], 26, 40), TONES.wood, c => { const r = Math.hypot(c.p.x * 1.1, c.p.z); times(c, r < wide * 0.84 ? 0.95 + 0.06 * Math.sin(r * 85) : 1.02); });
/** A bowl. Its inside is `wide` at the top, 0.2 high. */
const bowl = (tones: Tones, band?: Tones, wide = 0.31) => [
  soft(turned([[0, 0], [0.13, 0], [0.14, 0.03], [wide * 0.82, 0.1], [wide, 0.21], [wide + 0.012, 0.235], [wide - 0.02, 0.235], [wide - 0.05, 0.17], [wide * 0.6, 0.08], [0, 0.06]], 28, 36), tones, c => { if (c.p.y > 0.055 && Math.hypot(c.p.x, c.p.z) < wide * 0.6 + (c.p.y - 0.08) * 0.8) times(c, 0.82); }),
  ...(band ? [soft(put(hoop(wide - 0.022, 0.014), [0, 0.18, 0], [Math.PI / 2, 0, 0]), band)] : []),
];
/** The bottom crust of a pie with its wavy rim. */
const crust = () => { const n = 14; return [soft(turned([[0, 0], [0.26, 0], [0.34, 0.12], [0.33, 0.13], [0, 0.12]], 16, 36), CLAY), ...Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return ball([Math.sin(a) * 0.325, 0.145, Math.cos(a) * 0.325], [0.08, 0.042, 0.055], CRUST, [0, a, 0]); })]; };
const shell = (tones: Tones, ribs: number) => soft(turned([[0, 0], [0.17, 0], [0.3, 0.09], [0.33, 0.2], [0.28, 0.3], [0.25, 0.3], [0.27, 0.2], [0.2, 0.17], [0, 0.17]], 28, 48), tones, c => { const rib = Math.cos(Math.atan2(c.p.z, c.p.x) * ribs); times(c, 0.9 + 0.1 * rib, 0.8 + 0.18 * rib, 0.78 + 0.18 * rib); });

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
  // Five long points of crust with gold in the middle.
  shooting_star_pie: () => { const { solid, glow } = GARDEN_ITEMS.starlit_fruit(), fruits = (['dewberry', 'cloudberry', 'dewberry', 'cloudberry', 'dewberry'] as const).map((id, i) => { const a = (i + 0.5) / 5 * TAU; return fruit(id, [Math.sin(a) * 0.23, 0.13, Math.cos(a) * 0.23], [0, i, 0], 0.27); });
    return serve(...crust(), pool(0.29, 0.14, PLUM), ...Array.from({ length: 5 }, (_, i) => soft(put(petal({ long: 0.31, wide: 0.15, thick: 0.05, bend: 0.05, tip: 1.7, belly: 0.2, rows: 6, sides: 8 }), [0, 0.18, 0], [Math.PI / 2, 0, i / 5 * TAU]), CRUST)),
      { solid: [put(solid, [0, 0.2, 0], [0.35, 0, 0], 0.4)], glow: [put(glow!, [0, 0.2, 0], [0.35, 0, 0], 0.4)] }, ...fruits); },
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
};
/** The same salad, chopped well: small gold stars stand around it. */
export const fineSalad = () => starred(DISH_SHAPES.star_salad());
/** A boosted dish has the same stars. */
export const SHINING_SHAPES = Object.fromEntries(([...DISH_IDS, FINE_SALAD] as const).map(id => [shining(id), () => starred(DISH_SHAPES[id === FINE_SALAD ? 'star_salad' : id]())])) as Record<ShiningId, () => Shape>;
function starred({ solid, glow }: Shape): Shape {
  const star = (x: number, y: number, z: number, size: number) => bare(part(new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.45 : 1; return new THREE.Vector2(Math.sin(a) * r * size, Math.cos(a) * r * size); })), { depth: 0.012, bevelEnabled: false }).translate(x, y, z), 0xffe38f));
  return { ...(solid && { solid }), glow: join([...(glow ? [glow] : []), star(-0.3, 0.46, 0.05, 0.075), star(0.29, 0.5, 0, 0.09), star(0.12, 0.62, -0.05, 0.055), star(-0.13, 0.58, -0.05, 0.045), star(0.37, 0.3, 0.12, 0.05)]) };
}
