// Small furniture for outside: the lantern, the flower box and the crate.
import * as THREE from 'three';
import { join, put } from './shapes';
import { board, hoop, petal, rings, soft, strip, times, TONES, toward, tube, turned, veined, type Three, type Tones } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const IRON: Tones = TONES.iron, OUT: Tones = [0x5d5878, 0x8d8aa6, 0xc4c3d4];

/** What burns in a lantern: its glass, the flame's outside and inside, the middle of the glass, and what shines up on the roof. */
const FIRES = {
  gold: { glass: [0xe08a2c, 0xffc35c, 0xffe08c], outer: [0xffe9a0, 0xfff0b0, 0xfff6cc], inner: [0xffffee, 0xffffff, 0xffffff], middle: 0xfff2b8, roof: 0xf29a55 },
  blue: { glass: [0x4f8fdc, 0x7dbcf6, 0xa9d8ff], outer: [0xaedcff, 0xc3e7ff, 0xd8f0ff], inner: [0xe2f4ff, 0xeef9ff, 0xf6fcff], middle: 0xc4e6ff, roof: 0x7cb4f0 },
} as const satisfies Record<string, { glass: Tones; outer: Tones; inner: Tones; middle: number; roof: number }>;

/** A lantern to carry, with a ring on top and a bit of vine around it. It faces +z, where its flame shows best. */
export function handLantern(lit: boolean, fire: keyof typeof FIRES = 'gold'): { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry } {
  const burns = FIRES[fire], warm = new THREE.Color(burns.roof), white = new THREE.Color(burns.middle);
  const glass = soft(turned([[0, -0.38], [0.2, -0.38], [0.262, -0.28], [0.282, -0.1], [0.265, 0.08], [0.21, 0.21], [0, 0.22]], 12, 24), lit ? burns.glass : OUT, c => { if (lit) toward(c, white, 0.6 * Math.max(0, 1 - Math.hypot(c.p.x, c.p.y + 0.13) / 0.32)); });
  const drop = (wide: number, tall: number, low: number, z: number, tones: Tones) => soft(rings(10, 12, (t, a) => { const r = wide * Math.sin(Math.PI * t ** 0.62) ** 0.85; return V(Math.cos(a) * r + 0.02 * Math.sin(t * 5) * t, low + tall * t, z + Math.sin(a) * r * 0.25); }), tones);
  const flame = [drop(0.095, 0.36, -0.3, 0.288, burns.outer), drop(0.052, 0.2, -0.28, 0.315, burns.inner)];
  for (const shape of flame) (shape.getAttribute('aOut').array as Float32Array).fill(0);
  const leaf = ([[0.3, 0.24, 0.16, 1.9, 0.25], [0.2, 0.3, 0.21, 0.55, 0.22], [0.35, 0.13, 0.13, 2.6, 0.19]] as const).map(([x, y, z, a, long]) => soft(put(petal({ long, wide: long * 0.56, thick: 0.015, bend: -0.4, cup: 0.18, tip: 1.7, sides: 8 }), [x, y, z], [0.25, 0.5, -a]), TONES.leaf, veined));
  const frame = [
    soft(turned([[0, -0.52], [0.3, -0.52], [0.335, -0.49], [0.325, -0.45], [0.27, -0.42], [0.25, -0.375], [0, -0.37]], 12, 24), IRON),
    soft(turned([[0, 0.2], [0.25, 0.2], [0.36, 0.185], [0.385, 0.205], [0.36, 0.24], [0.25, 0.3], [0.17, 0.4], [0.095, 0.45], [0.075, 0.49], [0, 0.5]], 16, 26), IRON, c => { if (lit) toward(c, warm, 0.35 * Math.max(0, Math.min(1, (0.235 - c.p.y) / 0.045))); }),
    ...[0.5, 2.07, 3.64, 5.21].map(a => soft(tube([[0.245, -0.4], [0.297, -0.26], [0.312, -0.09], [0.297, 0.08], [0.24, 0.22]].map(([r, y]): Three => [Math.sin(a) * r!, y!, Math.cos(a) * r!]), () => 0.021), IRON)),
    ...([[0.262, -0.385], [0.245, 0.19]] as const).map(([r, y]) => soft(hoop(r, 0.02).rotateX(Math.PI / 2).translate(0, y, 0), TONES.gold)),
    soft(turned([[0, 0.47], [0.05, 0.48], [0.062, 0.52], [0.045, 0.555], [0, 0.565]], 6, 12), TONES.gold), soft(put(hoop(0.115, 0.022), [0, 0.66, 0], [0.12, 0.5, 0]), TONES.gold),
    ...leaf, soft(tube([[0, 0.43, 0.12], [0.12, 0.36, 0.21], [0.24, 0.27, 0.21], [0.34, 0.2, 0.17], [0.36, 0.1, 0.15]], t => 0.016 - 0.005 * t, 10, 5), TONES.leaf),
  ];
  const stand = (g: THREE.BufferGeometry) => put(g, [0, 0.52, 0]);
  return lit ? { solid: stand(join(frame)), glow: stand(join([glass, ...flame])) } : { solid: stand(join([...frame, glass])) };
}

/** A board in wood of its own shade, with a few lines of grain on the sides that show. It lies along x, and `turn` turns it in place. */
export function plank(wide: number, tall: number, deep: number, at: Three, shade: number, tones: Tones = TONES.wood, turn: Three = [0, 0, 0]) {
  const tone = 0.93 + 0.14 * (shade * 7.3 % 1), grain: Tones = [0x633a30, tones === TONES.wood ? 0xa9764e : 0x8a573f, tones === TONES.wood ? 0xc39866 : 0xa97a55];
  const line = (y: number, from: number, to: number, side: (along: number, across: number) => THREE.Vector3, out: THREE.Vector3, room: number) => strip(Array.from({ length: 7 }, (_, i) => {
    const s = i / 6, x = (from + (to - from) * s) * wide / 2, bow = y * room / 2 + 0.012 * Math.sin(s * 5 + shade * 20), thick = 0.0052 * Math.sin(Math.PI * s);
    return [side(x, bow - thick), side(x, bow + thick)] as const;
  }), out, grain);
  const front = (s: number) => [(x: number, y: number) => V(x, y, s * (deep / 2 + 0.002)), V(0, 0, s)] as const, top = [(x: number, z: number) => V(x, tall / 2 + 0.002, z), V(0, 1, 0)] as const, a = shade * 5 % 1;
  return put(join([soft(board(wide, tall, deep), tones, c => times(c, tone)),
    ...[1, -1].flatMap(s => [line(0.4 - a * 0.3, -0.85, 0.1 + a * 0.5, ...front(s), tall), line(-0.35 + a * 0.2, -0.3 + a * 0.4, 0.85, ...front(s), tall)]),
    line(0.45 - a * 0.4, -0.8, 0.3, ...top, deep), line(-0.4 + a * 0.3, -0.2, 0.85, ...top, deep)]), at, turn);
}
const ACROSS: Three = [0, Math.PI / 2, 0], UPRIGHT: Three = [0, 0, Math.PI / 2];

export function crate(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const y = -0.23 + i * 0.2;
    parts.push(plank(0.74, 0.185, 0.05, [0, y, 0.355], 0.1 + i * 0.3), plank(0.74, 0.185, 0.05, [0, y, -0.355], 0.2 + i * 0.3), plank(0.74, 0.185, 0.05, [0.355, y, 0], 0.15 + i * 0.23, TONES.wood, ACROSS), plank(0.74, 0.185, 0.05, [-0.355, y, 0], 0.4 + i * 0.2, TONES.wood, ACROSS));
  }
  const peg = () => turned([[0, 0], [0.024, 0], [0.021, 0.012], [0, 0.018]], 4, 8);
  for (const x of [-0.37, 0.37]) for (const z of [-0.37, 0.37]) {
    parts.push(plank(0.72, 0.13, 0.13, [x, -0.03, z], 0.5 + x, TONES.bark, UPRIGHT));
    for (const y of [-0.24, 0.18]) for (const g of [peg().rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z + Math.sign(z) * 0.063), peg().rotateZ(x > 0 ? -Math.PI / 2 : Math.PI / 2).translate(x + Math.sign(x) * 0.063, y, z)]) parts.push(soft(g, TONES.wood));
  }
  for (let i = 0; i < 4; i++) parts.push(plank(0.88, 0.06, 0.205, [0, 0.355, -0.327 + i * 0.218], 0.12 + i * 0.27));
  for (const x of [-0.27, 0.27]) parts.push(plank(0.9, 0.05, 0.11, [x, 0.4, 0], 0.5 + x, TONES.bark, ACROSS));
  return put(join(parts), [0, 0.35, 0], [0, 0, 0], 0.9);
}

type Bloom = 'daisy' | 'tulip' | 'hyacinth';
/** Where each one stands in the box, and how tall it is. */
const BLOOMS: readonly (readonly [x: number, z: number, tall: number, kind: Bloom])[] = [[-0.29, 0.1, 0.3, 'daisy'], [-0.06, 0.15, 0.18, 'tulip'], [0.2, 0.12, 0.3, 'daisy'], [0.33, -0.03, 0.44, 'tulip'], [-0.18, -0.08, 0.5, 'hyacinth'], [0.09, -0.1, 0.58, 'hyacinth'], [-0.36, -0.1, 0.42, 'tulip'], [0.02, 0.02, 0.4, 'daisy']];
const shaded = (c: Parameters<typeof times>[0]) => times(c, 0.86 + 0.16 * Math.min(1, c.l.y / 0.7));
/** A wooden box of daisies, tulips and hyacinths. */
export function flowerBox(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [soft(turned([[0, -0.2], [0.4, -0.2], [0.36, -0.15], [0.2, -0.115], [0, -0.11]], 6, 16).scale(1, 1, 0.62), [0x4a3038, 0x7d5647, 0x946a52])];
  for (let i = 0; i < 2; i++) {
    const y = -0.36 + i * 0.165;
    for (const z of [-0.27, 0.27]) parts.push(plank(0.86, 0.155, 0.05, [0, y, z], 0.1 + i * 0.4 + z));
    for (const x of [-0.42, 0.42]) parts.push(plank(0.52, 0.155, 0.05, [x, y, 0], 0.55 + i * 0.33 + x, TONES.wood, ACROSS));
  }
  for (const x of [-0.43, 0.43]) for (const z of [-0.28, 0.28]) parts.push(plank(0.4, 0.1, 0.1, [x, -0.27, z], 0.6 + x, TONES.bark, UPRIGHT));
  BLOOMS.forEach(([x, z, tall, kind], n) => {
    const top: Three = [x * 1.12, tall - 0.14, z + 0.03];
    parts.push(soft(tube([[x, -0.17, z], [x * 1.02, tall * 0.5 - 0.14, z], top], () => 0.015, 4, 5), TONES.leaf));
    for (let i = 0; i < 4; i++) parts.push(soft(put(petal({ long: 0.19 + 0.08 * ((n * 3 + i * 5) % 7) / 6, wide: 0.1, thick: 0.014, bend: -0.7, cup: 0.15, tip: 1.6, rows: 5, sides: 8 }), [x, -0.15, z], [0.75 + 0.3 * ((n + i * 3) % 5) / 4, i * 1.57 + n * 0.7, 0]), TONES.leaf, veined));
    if (kind === 'daisy') {
      for (let i = 0; i < 9; i++) parts.push(soft(put(petal({ long: 0.125, wide: 0.068, thick: 0.014, bend: -0.2, belly: 0.6, tip: 1, rows: 4 }).translate(0, 0.02, 0).rotateZ(i * 0.698), top, [-0.75, x * 0.8, 0]), [0xbdb3c0, 0xf6efe4, 0xfffdf4], shaded));
      parts.push(soft(put(turned([[0, -0.01], [0.042, 0], [0.036, 0.024], [0, 0.034]], 4, 10), top, [0.82, x * 0.8, 0]), TONES.gold));
    } else if (kind === 'tulip') {
      for (let i = 0; i < 6; i++) parts.push(soft(put(petal({ long: 0.17, wide: 0.135, thick: 0.016, bend: -0.25, cup: -0.5, tip: 1.1, belly: 0.5, rows: 5 }).translate(0, 0, 0.028).rotateX(0.32), [top[0], top[1] - 0.02, top[2]], [0, i * 1.047 + 0.2, 0]), TONES.coral, shaded));
    } else for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) {
      const wide = 0.075 * (1 - j * 0.085), a = i * 1.047 + j * 0.5, size = 0.034 * (1.05 - j * 0.07);
      parts.push(soft(new THREE.SphereGeometry(size, 6, 4).translate(top[0] + Math.sin(a) * wide, top[1] - 0.2 + j * 0.045, top[2] + Math.cos(a) * wide), [0x51489f, 0x8e7edb, 0xb5a6f0]));
    }
  });
  return put(join(parts), [0, 0.45, 0], [0, 0, 0], 0.84);
}
