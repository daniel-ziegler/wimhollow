// What cutting wood needs in people's hands and bags: three axes, three kinds of wood, and what shakes loose from a tree.
import * as THREE from 'three';
import { DAWN } from '../view/gear/dawnsilver';
import { COLORS } from '../view/palette';
import { bare, join, part, put } from '../view/shapes';
import { petal, soft, toward, tube as softTube, turned, type Tones } from '../view/soft';

/** How far the head of an axe is from the hand, and its edge from the handle, in tiles. */
export const AXE = { head: 0.8, edge: 0.28 };
const { woods, golds, teals } = COLORS;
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
/** Four heart-shaped leaves on a stem, facing +z, light along the middle of each. */
function clover() {
  const heart = new THREE.Shape(), k = 0.21, at = 0.36;
  heart.moveTo(0, 0.1 * k); heart.bezierCurveTo(0.42 * k, 0.4 * k, 0.72 * k, 1.16 * k, 0.32 * k, 1.16 * k); heart.quadraticCurveTo(0.08 * k, 1.14 * k, 0, 0.86 * k); heart.quadraticCurveTo(-0.08 * k, 1.14 * k, -0.32 * k, 1.16 * k); heart.bezierCurveTo(-0.72 * k, 1.16 * k, -0.42 * k, 0.4 * k, 0, 0.1 * k);
  const leaf = () => new THREE.ExtrudeGeometry(heart, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 2, curveSegments: 8 });
  return join([
    part(tube([[0.05, 0, -0.03], [0.03, 0.12, -0.03], [0, 0.24, -0.03], [0, at, -0.02]], t => 0.022 - 0.008 * t, 8, 6), 0x2f8a5a),
    ...Array.from({ length: 4 }, (_, i) => soft(put(leaf(), [0, at, 0], [0.16, 0, (i + 0.5) * Math.PI / 2]), [0x2f8a5a, 0x4fbf6c, 0xb4f0a0])),
    ...Array.from({ length: 4 }, (_, i) => bare(part(put(new THREE.CapsuleGeometry(0.009, 0.1, 3, 6), [-Math.sin((i + 0.5) * Math.PI / 2) * 0.09, at + Math.cos((i + 0.5) * Math.PI / 2) * 0.09, 0.034], [0, 0, (i + 0.5) * Math.PI / 2]), 0xd8f8bc))),
  ]);
}
export const WOOD_ITEMS = {
  clover: () => ({ solid: clover() }),
  axe_stone: () => ({ solid: axe(0xe2d8c4, 0x8d8497, 1) }), axe_amber: () => ({ solid: axe(0xffe08a, 0xe08a2a, 1.08) }), axe_silver: () => ({ solid: axe(0xffffff, DAWN.light, 1.16) }),
  birch_wood: () => ({ solid: log(0x906548, 0xf0d2a0, 0xdba468) }), oak_wood: () => ({ solid: log(0x6b4a86, 0xd9b3e6, 0xa678c0) }), redwood: () => ({ solid: join([log(0xfbf7ee, 0xf7e3bd, 0xe0b47c), ...[-0.13, 0.02, 0.14].map((x, i) => bare(part(put(new THREE.CylinderGeometry(0.133, 0.133, 0.026, 8, 1, true, i * 0.5 - 0.2, 1.1), [x, 0.13, 0], [0, 0, Math.PI / 2]), 0x4a3f52)))]) }),
  bark_curl: () => {
    // A strip of bark rolled up like a scroll: brown outside, warm inside.
    const roll = (off: number, color: number) => { const at: number[] = [], n = 30, spot = (i: number, y: number) => { const a = i / n * 10.5, r = 0.05 + 0.011 * a + off; return [Math.sin(a) * r, y, Math.cos(a) * r] as const; };
      for (let i = 0; i < n; i++) { const [a, b, c, d] = [spot(i, 0), spot(i + 1, 0), spot(i + 1, 0.42), spot(i, 0.42)]; at.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c); }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); return bare(part(g, color)); };
    return { solid: join([roll(0, 0xe0a870), roll(0.012, 0x906548), ...[0.08, 0.2, 0.31].map((y, i) => bare(part(new THREE.CylinderGeometry(0.182, 0.182, 0.016, 8, 1, true, i * 1.3, 0.9).translate(0, y, 0), 0x5e3f34)))]) };
  },
  big_acorn: () => ({ solid: acorn([0x7a4f9a, 0xb58ad0, 0xf2d8ff], [0x43305f, 0x6b4a86, 0x9470b0], 0x43305f) }),
  red_cone: () => ({ solid: join([...Array.from({ length: 10 }, (_, i) => part(put(new THREE.ConeGeometry(0.035 + 0.065 * Math.sin((i + 1) / 11 * Math.PI), 0.085, 9), [0.05 * Math.sin(i / 9 * 2), 0.05 + i * 0.047, 0], [Math.PI, i * 0.35, 0]), i % 2 ? 0xe6cf62 : 0xb99b3e)), part(tube([[0.045, 0.5, 0], [0.05, 0.58, 0], [0.1, 0.64, 0]], () => 0.014, 5, 6), 0x7a5a40)]) }),
  owl_feather: () => ({ solid: feather([0x9a6a4a, 0xe8c49a, 0xfff6e2], 0x8a5240, 0xfff3dc) }),
  ember_feather: () => ({ glow: feather([0x9fb4e6, 0xe9f1ff, 0xffffff], 0x8fa8e0, 0xffffff) }),
  blue_egg: () => ({ glow: soft(put(turned([[0, 0], [0.1, 0.03], [0.165, 0.14], [0.15, 0.27], [0.08, 0.38], [0, 0.41]]), [0, 0.02, 0]), [0x3f8fc8, 0x7fd0ee, 0xe6fbff], c => { if (Math.sin(c.p.x * 61 + c.p.y * 23) * Math.sin(c.p.y * 57 + c.p.z * 41) > 0.45) toward(c, new THREE.Color(0x5a4a86), 0.8); }) }),
  glow_mushroom: () => ({ solid: soft(put(turned([[0, 0], [0.06, 0.01], [0.045, 0.14], [0.05, 0.24], [0, 0.25]]), [0, 0, 0]), [0xb9a9d6, 0xf3e9ff, 0xffffff]), glow: soft(put(turned([[0, 0.02], [0.17, 0], [0.18, 0.05], [0.11, 0.14], [0, 0.18]]), [0, 0.21, 0]), [0x6a4ad0, 0xa98bff, 0xf0e4ff]) }),
  golden_leaf: () => ({ glow: join([soft(put(petal({ long: 0.44, wide: 0.34, thick: 0.03, bend: 0.1, tip: 1.6, belly: 0.32, rows: 10, sides: 8 }), [0, 0.12, 0]), GOLD), part(tube([[0, 0, 0], [0.015, 0.1, 0.01], [0, 0.3, 0.035], [0, 0.5, 0.05]], t => 0.014 * (1 - t * 0.7), 8, 5), golds[2])]) }),
  curly_wood: () => ({ solid: join([part(put(new THREE.CylinderGeometry(0.21, 0.22, 0.13, 9), [0, 0.22, 0], [Math.PI / 2, 0, 0]), 0x43305f), ...[0.18, 0.145, 0.11, 0.075, 0.04].map((r, i) => bare(part(put(new THREE.CylinderGeometry(r, r, 0.14 + i * 0.006, 16), [0.012 * i, 0.22 + 0.01 * i, 0], [Math.PI / 2, 0, 0]), i % 2 ? 0xa678c0 : 0xe6c8f0)))]) }),
  silver_acorn: () => ({ glow: acorn(SILVER, [0x5c6cc0, 0x8d9ad6, 0xd3dcf4], 0x8d9ad6) }),
  red_resin: () => ({ glow: join([soft(put(turned([[0, 0], [0.09, 0.02], [0.15, 0.1], [0.14, 0.2], [0.07, 0.33], [0.015, 0.44], [0, 0.45]]), [0, 0.02, 0]), [0xd99a3a, 0xffe08a, 0xfffbe0]), bare(part(put(new THREE.SphereGeometry(0.026, 8, 6), [-0.05, 0.2, 0.125]), 0xffffff))]) }),
  glowing_heartwood: () => ({ solid: part(put(new THREE.CylinderGeometry(0.17, 0.19, 0.4, 7, 1, true, 0.9, 4.5), [0, 0.22, 0]), 0xfbf7ee), glow: soft(put(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 7), [0, 0.24, 0.02]), [0xe0561f, 0xff8f4c, 0xffe9b0]) }),
} satisfies Record<string, () => Look>;
