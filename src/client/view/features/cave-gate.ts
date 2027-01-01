// The gate of the small caves: two leaves of old wood under an arch of stones, with roots over them, and what shows behind it once it stands open. cave.ts draws and moves it, the mound around it is in cave-shapes.ts.
// x goes right on the screen, z toward the camera, from the middle of the room.
import * as THREE from 'three';
import { noise } from '../../../rules/forest';
import { bare, put } from '../shapes';
import { board, faceted, soft, tube, turned, type Three, type Tones } from '../soft';
import { BOULDER, rocky } from './cave-rock';
import { browHigh, DOOR, fern, flower, hewn, highOf, INNER_MOSS, line, lit, machine, PAVING, ROCK, root, shroom, stone, tint } from './cave-shapes';

type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Z = DOOR.z, W = DOOR.wide, TALL = DOOR.tall;
/** The hinges of its leaves are this far to each side, and how far a leaf turns, in radians. */
export const HINGE = { x: W, z: Z + 0.1, turns: 1.9 } as const;

const ROCKS = [[-1.75, 0.3, 0.05, 0.55, 0.5, 0.5, 1], [1.78, 0.34, 0.08, 0.6, 0.55, 0.5, 4], [-2.4, 0.2, -0.25, 0.42, 0.34, 0.42, 7], [2.5, 0.2, -0.3, 0.44, 0.36, 0.42, 9], [-1.55, 1.0, -0.2, 0.42, 0.34, 0.36, 12], [1.6, 1.1, -0.22, 0.4, 0.36, 0.34, 15], [3.2, 0.2, -1.0, 0.4, 0.34, 0.4, 24], [-3.0, 0.25, -0.95, 0.5, 0.42, 0.46, 27], [-2.35, 1.25, -1.15, 0.62, 0.42, 0.5, 61], [2.5, 1.0, -1.1, 0.6, 0.46, 0.5, 64], [-2.95, 0.55, -2.1, 0.6, 0.5, 0.6, 67], [3.15, 0.45, -2.2, 0.55, 0.5, 0.55, 70], [1.75, highOf(1.75, -1.0) - 0.05, -2.95, 0.55, 0.34, 0.45, 73]] as const;
/** Moss grows on it as on the boulders, see cave-rock.ts. */
const mossy = (shape: Shape, share = 0.26): Shape => { shape.userData.rock[2] = share; return shape; };
const rocks = () => ROCKS.map(([x, y, z, w, h, d, s]) => mossy(stone([x, y, Z + z], [w, h, d], s, BOULDER, 0)));
const step = (x: number, z: number, w: number, seed: number) => mossy(hewn([x, 0.03, Z + z], [w, 0.12, 0.42], seed, BOULDER, [0, 0.12 * (seed % 2 ? 1 : -1), 0], 0), 0.15);
const PINK: Tones = [0xc8648c, 0xf094b4, 0xffd0dc], WHITE: Tones = [0xb7b2d2, 0xf4f0f6, 0xffffff];
const mushrooms = (spots: readonly (readonly [number, number, number])[]) => { const solid: Shape[] = [], glow: Shape[] = []; for (const [x, z, size] of spots) { const { stem, cap } = shroom(x, 0, Z + z, size); solid.push(stem); glow.push(cap); } return { solid, glow }; };

const WOOD: readonly Tones[] = [[0x6f3f3f, 0xb0714a, 0xdba468], [0x6a3b3d, 0xa56745, 0xd39a60], [0x74433f, 0xba7a50, 0xe2ae72]], GOLD: Tones = [0x9a5f38, 0xe0a540, 0xffdf86];
/** One leaf, built around its hinge. s: -1 for the left one, 1 for the right one. */
export function leaf(s: number): { solid: Shape[]; glow: Shape[] } {
  const solid: Shape[] = [], glow: Shape[] = [];
  const many = 3, wide = (W - 0.015) / many;
  for (let i = 0; i < many; i++) {
    const a = 0.015 + i * wide + 0.008, b = a + wide - 0.016, top = (q: number) => TALL + Math.sqrt(Math.max(0, W * W - q * q)) - 0.03, shape = new THREE.Shape();
    shape.moveTo(s * a, 0.1); for (let k = 0; k <= 6; k++) { const q = a + (b - a) * k / 6; shape.lineTo(s * q, Math.max(TALL * 0.8, top(q))); } shape.lineTo(s * b, 0.1); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.17 - 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.025, bevelSegments: 2 }); g.translate(-s * W, 0, -0.17 / 2 + 0.025);
    solid.push(soft(g, WOOD[(i + (s > 0 ? 1 : 0)) % 3]!));
  }
  // Straps of old bronze that end in a curl, and their studs. Both sides have them, for when the leaves stand open.
  for (const face of [1, -1]) for (const h of [0.36, 1.56]) {
    const f = face * (0.17 / 2 + 0.02), long = h > 1 ? 0.5 : 0.66;
    solid.push(soft(tube([[-s * 0.0, h, f], [-s * long * 0.6, h, f], [-s * long, h + 0.05, f], [-s * (long + 0.02), h + 0.16, f], [-s * (long - 0.1), h + 0.17, f], [-s * (long - 0.1), h + 0.09, f]], t => 0.055 * (1 - 0.45 * t), 22, 8), GOLD));
  }
  // Half of the round window, of old panes that each shine a little differently, with thin bars between them.
  const y = 1.1, r = 0.31, PANES = s > 0 ? [0xa8f0f4, 0x6fd0e6, 0x8be2ee, 0x4fb2d8] : [0xd2fbf8, 0x7edaea, 0x58bcdc, 0x93e6f0];
  for (const face of [1, -1]) {
    const f = face * (0.17 / 2 + 0.012);
    PANES.forEach((color, k) => {
      const from = Math.PI * k / 4 + (k ? 0.14 * (k % 2 ? 1 : -1) : 0), to = Math.PI * (k + 1) / 4 + (k < 3 ? 0.14 * (k % 2 ? -1 : 1) : 0), at: number[] = [];
      const rim = (q: number) => { const e = from + (to - from) * q / 4; return [-s * W + s * (0.012 + Math.sin(e) * r), y + Math.cos(e) * r, f] as const; };
      for (let q = 0; q < 4; q++) { const [one, two] = s * face > 0 ? [rim(q + 1), rim(q)] : [rim(q), rim(q + 1)]; at.push(-s * W + s * 0.012, y, f, ...one, ...two); }
      const pane = new THREE.BufferGeometry(); pane.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); pane.computeVertexNormals();
      glow.push(bare(soft(pane, [color, color, color])));
      if (k) solid.push(soft(tube([[-s * W, y, f], [-s * W + s * Math.sin(from) * r * 0.5, y + Math.cos(from) * r * 0.5, f], [-s * W + s * Math.sin(from) * r, y + Math.cos(from) * r, f]], () => 0.017, 3, 6), GOLD));
    });
    solid.push(soft(tube(Array.from({ length: 11 }, (_, i): Three => { const a = Math.PI * i / 10; return [-s * W + s * (0.03 + Math.sin(a) * r), y + Math.cos(a) * r, face * (0.17 / 2 + 0.03)]; }), () => 0.05, 24, 8), GOLD));
  }
  // A slat on the right leaf covers the seam between the two.
  if (s > 0) solid.push(put(soft(board(0.07, TALL + W - 0.16, 0.05, 0.02), WOOD[1]!), [-W, 0.1 + (TALL + W - 0.16) / 2, 0.17 / 2 + 0.035]));
  return { solid, glow };
}
/** All that stands around the gate and never moves. */
export function frame(): { solid: Shape[]; glow: Shape[] } {
  const m = mushrooms([[-1.75, 1.0, 1.0], [-2.0, 1.2, 0.65], [1.75, 1.1, 0.95], [1.98, 1.24, 0.6]]), z = Z, sign = line(Array.from({ length: 14 }, (_, i) => { const a = i * 0.62, r = 0.03 + i * 0.0105; return [Math.sin(a) * r, 2.36 + Math.cos(a) * r] as const; }), 0.05, (x, y) => V(x, y, Z + 0.44));
  const arch = [...[-1, 1].flatMap(s => [0.42, 0.36, 0.4].map((h, i) => hewn([s * (W + 0.22 + 0.03 * (i % 2)), [0.2, 0.61, 1.01][i]!, z + 0.04 + 0.02 * i], [0.46, h, 0.6], i * 3 + s + 20, BOULDER, [0, s * 0.08, 0], 0))), ...Array.from({ length: 7 }, (_, i) => { const a = (i + 0.5) / 7 * Math.PI - Math.PI / 2, r = W + 0.23, key = i === 3; return hewn([Math.sin(a) * r, TALL + Math.cos(a) * r + (key ? 0.07 : 0), z + (key ? 0.09 : 0.03)], [0.44, key ? 0.64 : 0.48, key ? 0.66 : 0.58], i + 40, BOULDER, [0, 0, -a], 0); })].map(s => mossy(s, 0.22));
  const roots = [root([[0.45, browHigh(0.45, z - 1.3) - 0.35, z - 1.3], [0.7, browHigh(0.7, z - 0.8) - 0.14, z - 0.8], [1.15, 2.3, z - 0.05], [1.6, 1.7, z + 0.1], [1.72, 1.0, z + 0.3], [2.0, 0.5, z + 0.5], [2.45, -0.08, z + 0.7]], 0.17), root([[0.15, browHigh(0.15, z - 1.2) - 0.35, z - 1.2], [-0.3, browHigh(-0.3, z - 0.7) - 0.14, z - 0.7], [-1.0, 2.4, z - 0.02], [-1.55, 1.8, z + 0.1], [-1.72, 1.0, z + 0.3], [-2.1, 0.4, z + 0.5], [-2.5, -0.08, z + 0.6]], 0.15)];
  return { solid: [...rocks(), ...arch, ...roots, step(0, 0.75, 1.5, 63), step(0.1, 1.22, 1.2, 66), hewn([0, 0.03, z + 0.18], [W * 2 + 0.06, 0.18, 0.66], 95, BOULDER, [0, 0, 0], 0, undefined, 0), ...fern(-2.5, 0, z + 0.75, 0.5, 0.3), ...fern(2.7, 0, z + 0.5, 0.5, 1), ...fern(-3.55, 0, z - 0.7, 0.6, 2), ...flower(-1.12, 2.22, z + 0.22, PINK, 0.13), ...flower(-1.36, 1.98, z + 0.28, WHITE, 0.1), ...flower(1.3, 2.12, z + 0.2, WHITE, 0.12), ...m.solid], glow: [...m.glow, sign] };
}

/** What shows through the open gate: the way into the room itself, with the old machine at its end. All of it stands there in full, and the crystal's light falls on it. */
export function porch(): { solid: Shape[]; glow: Shape[] } {
  const solid: Shape[] = [], glow: Shape[] = [], MOSSY = INNER_MOSS, light = { x: 0, y: 1.1, z: Z - 1.35 };
  // Rock on both sides, which comes closer, then opens to the room. Its lumps are as big as a head.
  const deep = 3.0, rows = 34, sides = 46, at: number[] = [], index: number[] = [];
  const wide = (d: number) => 0.98 - 0.36 * Math.exp(-(((d - 0.95) / 0.42) ** 2)) + 0.75 * THREE.MathUtils.smoothstep(d, 1.3, 2.1);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
    const d = deep * i / rows, a = Math.PI * (j / sides) * 1.04 - Math.PI * 0.02, w = wide(d), c = -Math.cos(a), lump = 0.34 * (noise(d * 2.6 + (c > 0 ? 7 : 0), a * 2.4, 981) - 0.5) + 0.12 * (noise(d * 7, a * 6, 982) - 0.5);
    const k = i === 0 ? 1 : 1 - lump * Math.min(1, d * 3), up = Math.max(0, Math.sin(a)) ** 0.55;
    at.push(c * Math.min(1, Math.abs(1 / Math.max(0.6, Math.abs(c)))) * w * k, up * 1.95 * k, Z + 0.02 - d);
    if (i < rows && j < sides) { const q = i * (sides + 1) + j; index.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  const n = g.getAttribute('normal'); if (n.getX(12 * (sides + 1) + 4) < 0) { g.setIndex(index.reverse()); g.computeVertexNormals(); }
  solid.push(rocky(bare(soft(g, ROCK, c => { const m = noise(c.p.z * 2.4, c.p.y * 2.4 + c.p.x, 983); if (m > 0.6) tint(c, MOSSY, Math.min(1, (m - 0.6) * 8) * 0.8); })), 5, 0.6));
  const back = new THREE.PlaneGeometry(4, 2.4, 12, 8).translate(0, 1.2, Z - deep); solid.push(bare(soft(back, ROCK)));
  const earth = new THREE.PlaneGeometry(3.4, deep, 18, 18).rotateX(-Math.PI / 2).translate(0, 0.03, Z - deep / 2); solid.push(bare(soft(earth, [0x2c2442, 0x43385c, 0x574a70])));
  // Worn slabs lead in, a little crooked, each its own height.
  for (const [i, [x, d, w, l, turn]] of ([[-0.36, 0.27, 0.86, 0.36, 0.05], [0.45, 0.24, 0.68, 0.34, -0.08], [0.1, 0.66, 0.92, 0.36, 0.1], [-0.3, 1.05, 0.7, 0.34, -0.09], [0.48, 1.08, 0.6, 0.3, 0.12], [-0.6, 0.68, 0.4, 0.3, 0.2]] as const).entries()) solid.push(hewn([x, 0.05 + 0.012 * (i % 3), Z - d], [w, 0.13, l], 300 + i * 3, PAVING, [0.02 * (i % 2 ? 1 : -1), turn, 0], 0.12, MOSSY, 0.05, 0.5));
  // Fallen rock along the sides, some of it in front of what lies behind.
  for (const [x, y, d, w, h, dd, s] of [[-0.86, 0.12, 0.42, 0.24, 0.26, 0.24, 311], [-0.72, 0.1, 0.86, 0.26, 0.36, 0.26, 314], [-0.98, 0.42, 0.72, 0.24, 0.3, 0.28, 317], [0.86, 0.12, 0.56, 0.26, 0.3, 0.26, 320], [0.72, 0.08, 1.0, 0.24, 0.3, 0.24, 323], [0.98, 0.46, 0.84, 0.24, 0.32, 0.3, 326], [0.62, 0.05, 0.36, 0.12, 0.1, 0.11, 329], [-0.52, 0.05, 0.7, 0.1, 0.09, 0.1, 332]] as const) solid.push(stone([x, y, Z - d], [w, h, dd], s, ROCK, 0.55, [0, s, 0], 26, MOSSY, 0.62));
  // Crystals that grow out of the rock, and mushrooms at their feet.
  const crystals: Shape[] = [], spike = (x: number, y: number, d: number, s: number, lean: number, turn: number, tip = 0) => crystals.push(put(soft(faceted(turned([[0, 0], [0.5, 0.02], [0.62, 1.7], [0.6, 1.72], [0, 2.6]], 8, 6)), [0x3f55b8, 0x7f9cf0, 0xdcecff]), [x, y, Z - d], [tip, turn, lean], s));
  spike(0.7, 0.2, 0.82, 0.24, 0.12, 0.4, -0.15); spike(0.54, 0.12, 0.72, 0.15, 0.4, 0.1, 0); spike(0.86, 0.3, 0.68, 0.16, -0.2, 0.9, -0.1);
  spike(-0.7, 0.22, 0.98, 0.21, -0.14, 0.2, -0.15); spike(-0.55, 0.12, 0.92, 0.13, -0.45, 0.6, 0);
  for (const [x, d, s] of [[-0.66, 0.4, 0.62], [-0.52, 0.32, 0.4], [-0.78, 0.24, 0.36], [0.72, 0.4, 0.42]] as const) { const { stem, cap } = shroom(x, 0.05, Z - d, s); solid.push(stem); glow.push(cap); }
  // Roots that hang in behind the stones of the arch.
  for (const [x, long, d, r, sway] of [[-0.62, 0.62, 0.2, 0.045, 0.1], [-0.4, 0.42, 0.3, 0.03, -0.06], [0.52, 0.7, 0.24, 0.05, -0.1], [0.7, 0.42, 0.16, 0.032, 0.05]] as const) solid.push(soft(tube([[x * 0.9, 2.1, Z - d], [x + sway, 1.75 - long * 0.2, Z - d + 0.06], [x - sway * 0.5, 1.75 - long * 0.6, Z - d], [x + sway, 1.75 - long, Z - d + 0.08]], t => r * (1 - 0.75 * t), 12, 7), [0x5a4050, 0x8a6474, 0xb48e98]));
  // The machine's foot, where the light comes from.
  // It stands a little nearer than inside, where people can see it from the door.
  const m = machine(false), NEAR = 0.52; const works = [...m.solid.slice(0, 5).map(g => g.translate(0, 0, NEAR)), ...m.moving.cogs.map(({ shape, at: [x, y, z] }) => shape.translate(x, y, z + NEAR))];
  // It gets dark toward the door, where the light from inside no longer reaches.
  const dim = (s: Shape) => { const p = s.getAttribute('position'); for (const name of ['aDeep', 'color', 'aPale']) { const t = s.getAttribute(name); for (let i = 0; i < p.count; i++) { const f = 0.55 + 0.45 * THREE.MathUtils.smoothstep(Z - p.getZ(i), 0.1, 0.95); t.setXYZ(i, Math.max(name === 'aDeep' ? 0.002 : 0, t.getX(i) * f), t.getY(i) * f, t.getZ(i) * f); } } return s; };
  return { solid: [...solid.map(s => dim(lit(s, light, 2.0, 0.72))), ...works.map(s => lit(s, light, 1.5, 0.3)), ...crystals], glow };
}
