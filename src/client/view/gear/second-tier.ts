// The weapons of the second tier. All of them but the Birch Bow are made of one metal, see dawnsilver.ts, on dark shafts with pale thread and moonstones, so that they look like one family. None of them shows an element: that comes from a pendant. They stand along y like the others.
import * as THREE from 'three';
import type { Shape } from '../items';
import { COLORS } from '../palette';
import { half } from '../thorn-sword';
import { DAWN } from './dawnsilver';
import { ball, bare, flank, join, lathe, O, piece, rod, TAU, wound, type Flat } from './pieces';
import type { Three } from '../soft';

const { shade, body, light, edge } = DAWN, WOOD = 0x46506b, CREAM = 0xe9eef4, MOON = 0xc6d3f2;
/** A round moonstone with short rays of silver, which looks both ways. */
const star = (at: Three, size: number, rays = 5, turn = 0) => [
  piece(ball(), MOON, at, O, [size, size, size * 0.6]),
  ...Array.from({ length: rays }, (_, i) => { const a = turn + (rays > 1 ? (i / (rays - 1) - 0.5) * 2.7 : 0), far = size * 1.62; return piece(new THREE.ConeGeometry(size * 0.3, size * (i % 2 ? 0.75 : 1.05), 6), i % 2 ? light : edge, [at[0] + Math.sin(a) * far, at[1] + Math.cos(a) * far, at[2]], [0, 0, -a], [1, 1, 0.6]); }),
];
const knob = (y: number, size: number) => [piece(ball(), body, [0, y, 0], O, [size, size * 0.7, size]), piece(ball(), edge, [0, y - size * 0.6, 0], O, size * 0.5)];
/** The bright line down the middle of a blade, on both sides. */
const ridge = (from: number, to: number, wide: number, deep: number, x = 0) => [1, -1].map(f => bare(piece(new THREE.BoxGeometry(wide, to - from, 0.012), edge, [x, (from + to) / 2, f * deep])));

/** Silver Sword: a light, straight blade like the feather of a wing, smooth on one side and parted on the other. */
export function moonsliver(): Shape {
  const smooth = [[0.045, 0.3], [0.095, 0.42], [0.1, 0.7], [0.07, 0.94], [0, 1.17]] as const, parted = [[0.045, 0.3], [0.1, 0.4], [0.13, 0.58], [0.075, 0.6], [0.115, 0.78], [0.065, 0.8], [0.09, 0.94], [0.045, 0.96], [0, 1.17]] as const;
  return { solid: join([
    piece(half(-1, parted, 0.04), light), piece(half(1, smooth, 0.04), body), ...ridge(0.34, 0.98, 0.022, 0.036),
    ...star([0, 0.29, 0], 0.058, 5),
    ...[1, -1].map(s => rod([[0, 0.27, 0], [s * 0.1, 0.25, 0], [s * 0.17, 0.3, 0]], t => 0.036 * (1 - t * 0.6), shade, 8)),
    rod([[0, -0.02, 0], [0, 0.26, 0]], 0.043, WOOD, 6), ...wound(0.05, 5, 0.047, CREAM), ...knob(-0.04, 0.056),
  ]) };
}

/** Silver Greatsword: a long blade that grows wide toward its end, with a moonstone over the guard. Held like the Wooden Greatsword. */
export function frostfang(): Shape {
  const left = [[0.09, 0.62], [0.12, 0.8], [0.115, 1.15], [0.17, 1.5], [0.25, 1.72], [0.12, 1.86], [0, 2.0]] as const, right = [[0.09, 0.62], [0.12, 0.8], [0.115, 1.15], [0.17, 1.5], [0.25, 1.72], [0.12, 1.86], [0, 2.0]] as const;
  return { solid: join([
    piece(half(-1, left, 0.062), light), piece(half(1, right, 0.062), body), ...ridge(0.84, 1.62, 0.034, 0.056),
    ...star([0, 0.62, 0], 0.1, 7),
    ...[1, -1].map(s => rod([[0, 0.58, 0], [s * 0.16, 0.55, 0], [s * 0.29, 0.62, 0], [s * 0.33, 0.72, 0]], t => 0.052 * (1 - t * 0.65), shade, 12)),
    rod([[0, 0, 0], [0, 0.57, 0]], 0.05, WOOD, 8), ...wound(0.08, 4, 0.055, CREAM), ...wound(0.3, 6, 0.055, CREAM), ...knob(0, 0.076),
  ]) };
}

/** Silver Hammer: a bell on its side for a head, whose mouth strikes, with a moonstone inside it. */
export function bellringer(): Shape {
  const y = 1.0, lies = [0, 0, Math.PI / 2] as const;
  const ring = (x: number, wide: number, thick: number, color: number) => piece(new THREE.TorusGeometry(wide, thick, 7, 26), color, [x, y, 0], [0, Math.PI / 2, 0]);
  return { solid: join([
    rod([[0, -0.16, 0], [0, 0.3, 0], [0, 0.85, 0]], t => 0.052 + 0.008 * t, WOOD, 12), piece(ball(), body, [0, -0.17, 0], O, [0.074, 0.055, 0.074]),
    ...wound(0.07, 6, 0.058, CREAM), ...wound(0.66, 3, 0.064, edge, 0.036),
    lathe([[0, 0.27], [0.1, 0.262], [0.19, 0.2], [0.225, 0.08], [0.25, -0.1], [0.3, -0.24], [0.375, -0.33], [0.36, -0.36], [0.27, -0.3], [0, -0.28]], body, [-0.05, y, 0], lies, 1, 26),
    ring(0.27, 0.365, 0.028, edge), ring(0.07, 0.264, 0.026, light), ring(-0.12, 0.234, 0.02, light),
    ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return bare(piece(new THREE.ConeGeometry(0.03, 0.13, 6), edge, [0.13, y + Math.cos(a) * 0.29, Math.sin(a) * 0.29], [0, 0, -Math.PI / 2])); }),
    piece(ball(), MOON, [0.26, y, 0], O, [0.1, 0.17, 0.17]),
    piece(new THREE.ConeGeometry(0.1, 0.2, 8), shade, [-0.4, y, 0], [0, 0, Math.PI / 2]), piece(ball(), edge, [-0.5, y, 0], O, 0.045),
    // Small enough for one hand, around where it is held.
  ]).translate(0, -0.16, 0).scale(0.76, 0.76, 0.76).translate(0, 0.16, 0) };
}

/** Birch Bow, the one weapon of this tier without metal: two broad limbs split from a white birch. The bark with its dark marks is still on their backs, and the honey-colored wood shows toward the string. A coral cloth is wound around the grip between birch leaves. The string is tied where the Wooden Bow's is. */
export function birchBow(string = true): Shape {
  const y = 0.16, { woods, golds, corals } = COLORS, BARK = 0xfff6e2, MARK = 0x5f3943, HONEY = woods[3], PALE = 0xf7e3bd;
  const limb = (s: 1 | -1) => {
    const way: Flat = [[0.035, y + s * 0.05], [0.075, y + s * 0.2], [0.045, y + s * 0.37], [-0.075, y + s * 0.51], [-0.17, y + s * 0.59], [-0.2, y + s * 0.69], [-0.13, y + s * 0.8]], line = new THREE.CatmullRomCurve3(way.map(([a, b]) => new THREE.Vector3(a, b, 0)));
    const wide = (t: number) => 0.092 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.62)) ** 0.8 + 0.014, thick = (t: number) => 0.042 * (1 - t * 0.5);
    // Short dark marks across the bark, on both faces.
    const marks = ([[0.17, 0.62, 0.05], [0.29, 0.4, 0.034], [0.4, 0.62, 0.056], [0.52, 0.38, 0.032], [0.63, 0.58, 0.044], [0.76, 0.5, 0.03]] as const).flatMap(([t, out, long]) => {
      const p = line.getPointAt(t), go = line.getTangentAt(t), side = [go.y * s, -go.x * s] as const, off = wide(t) * out, deep = thick(t) * (1 - out);
      return [1, -1].map(face => bare(piece(new THREE.CapsuleGeometry(0.0085, long, 3, 6), MARK, [p.x + side[0] * off, p.y + side[1] * off, face * (deep + 0.004)], [0, 0, Math.atan2(-side[0], side[1])])));
    });
    return [piece(flank(way, wide, thick, s), BARK), piece(flank(way, t => wide(t) * 0.42, thick, s > 0 ? -1 : 1), HONEY), ...marks,
      // Where the end was cut, and the thread that holds the string.
      piece(ball(), PALE, [-0.13, y + s * 0.8, 0], O, [0.032, 0.032, 0.03]), piece(new THREE.TorusGeometry(0.036, 0.014, 6, 14), corals[2], [-0.168, y + s * 0.585, 0], [1.571, s * -0.7, 0]),
      // Two leaves beside the grip.
      ...([[0.105, 0.135, -0.95, 0.075, golds[1]], [0.09, 0.175, -0.3, 0.062, golds[2]]] as const).map(([x, up, a, long, color]) => piece(ball(), color, [x, y + s * up, 0.045], [0, 0, s > 0 ? a : Math.PI - a], [long * 0.55, long, 0.018]))];
  };
  return { solid: join([
    ...limb(1), ...limb(-1), rod([[0.03, y - 0.11, 0], [0.045, y, 0], [0.03, y + 0.11, 0]], 0.05, HONEY, 6), ...Array.from({ length: 6 }, (_, i) => piece(new THREE.TorusGeometry(0.053, 0.017, 6, 14), corals[i % 2 ? 1 : 2], [0.036, y - 0.07 + i * 0.028, 0], [1.571, 0, 0])),
    ...(string ? [rod([[-0.17, y + 0.58, 0], [-0.17, y - 0.58, 0]], 0.009, CREAM, 2, 5)] : []),
  ]) };
}

/** Silver Wand, for one hand: a hoop of silver, open at the top like a young moon, around a drop of moonstone. Silver leaves open below it, and a silver shoot climbs up the short shaft. It ends right below the hand, so that nothing of it goes through whoever swings it. */
export function cloudStaff(): Shape {
  const y = 0.88, open = 0.62, hoop = Array.from({ length: 13 }, (_, i) => { const a = open + (TAU - 2 * open) * i / 12; return [Math.sin(a) * 0.235, y + Math.cos(a) * 0.262, 0] as const; });
  const leaf = (at: Three, turn: Three, size: number, color: number) => piece(ball(), color, at, turn, [size * 0.42, size, size * 0.16]);
  const climbs = Array.from({ length: 15 }, (_, i) => { const t = i / 14, a = t * TAU * 1.4; return [Math.sin(a) * 0.053, 0.3 + t * 0.27, Math.cos(a) * 0.053] as const; });
  return { solid: join([
    rod([[0, -0.02, 0], [0, 0.3, 0], [0, 0.62, 0]], t => 0.042 - 0.004 * t, WOOD, 12), ...wound(0.08, 5, 0.046, CREAM),
    piece(new THREE.ConeGeometry(0.046, 0.1, 8), light, [0, -0.075, 0], [Math.PI, 0, 0]), piece(ball(), body, [0, -0.02, 0], O, [0.056, 0.038, 0.056]),
    rod(climbs, t => 0.016 * (1 - t * 0.4), light, 28, 6), ...[4, 9].map((k, i) => leaf([climbs[k]![0] * 2.1, climbs[k]![1] + 0.03, climbs[k]![2] * 2.1], [0, 0, i % 2 ? 0.8 : -0.8], 0.068, i % 2 ? edge : light)),
    piece(ball(), body, [0, 0.625, 0], O, [0.062, 0.047, 0.062]),
    // The hoop is thick below and ends in two points.
    rod(hoop, t => 0.012 + 0.03 * Math.sin(Math.PI * t), light, 40, 8),
    ...[1, -1].flatMap(s => [leaf([s * 0.148, 0.63, 0], [0, 0, -s * 1.05], 0.148, body), leaf([s * 0.105, 0.57, 0], [0, 0, -s * 1.75], 0.095, shade), bare(piece(new THREE.BoxGeometry(0.011, 0.21, 0.011), edge, [s * 0.148, 0.63, 0.023], [0, 0, -s * 1.05]))]),
    // The drop hangs free in the hoop.
    piece(ball(), MOON, [0, y - 0.026, 0], O, [0.115, 0.115, 0.097]), piece(new THREE.ConeGeometry(0.095, 0.167, 12), MOON, [0, y + 0.105, 0], O, [1, 1, 0.85]),
    bare(piece(ball(), 0xe2eafc, [0, y - 0.035, 0.04], O, [0.075, 0.08, 0.066])), bare(piece(ball(), 0xffffff, [-0.026, y - 0.004, 0.08], O, [0.027, 0.037, 0.031])),
  ]) };
}

/** Silver Staff: two horns of metal around a moonstone, and two silver leaves below. Its magic bolt grows on the moonstone. Two small prongs are at the back end. */
export function stormStaff(): Shape {
  const y = 1.12, horn = (s: 1 | -1) => { const way: Flat = [[s * 0.02, y - 0.26], [s * 0.2, y - 0.16], [s * 0.27, y + 0.06], [s * 0.2, y + 0.28], [s * 0.07, y + 0.42]], wide = (t: number) => 0.058 * (1 - t) ** 0.6 + 0.006, deep = (t: number) => 0.046 * (1 - t * 0.8); return [piece(flank(way, wide, deep, -1), s > 0 ? light : body), piece(flank(way, wide, deep, 1), s > 0 ? body : light)]; };
  const ray = (s: 1 | -1) => piece(flank([[s * 0.05, y - 0.34], [s * 0.16, y - 0.27], [s * 0.25, y - 0.12]], (t: number) => 0.04 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) + 0.003, (t: number) => 0.022 * (1 - t * 0.8), s), s > 0 ? body : light);
  return { solid: join([
    rod([[0, -0.36, 0], [-0.012, 0.2, 0], [0.012, 0.55, 0], [0, 0.88, 0]], 0.044, WOOD, 16), piece(ball(), shade, [0, -0.36, 0], O, [0.07, 0.056, 0.07]),
    // The sharp point that it jabs with.
    piece(new THREE.OctahedronGeometry(1), light, [0, -0.62, 0], O, [0.062, 0.32, 0.036]), piece(new THREE.OctahedronGeometry(1), body, [0, -0.46, 0], O, [0.1, 0.075, 0.05]),
    ...wound(0.14, 4, 0.047, CREAM), ...wound(0.5, 5, 0.046, CREAM), piece(ball(), shade, [0, y - 0.25, 0], O, [0.075, 0.06, 0.075]),
    ...horn(1), ...horn(-1), ray(1), ray(-1),
    piece(new THREE.OctahedronGeometry(1), MOON, [0, y + 0.07, 0], O, [0.115, 0.2, 0.115]), bare(piece(new THREE.OctahedronGeometry(1), 0xf8faff, [0, y + 0.07, 0.05], O, [0.055, 0.12, 0.075])),
  ]) };
}

/** Silver Spear: one long ray between two short ones. It is held at 0.16, a third of the way up. */
export function edelweissSpear(): Shape {
  const y = 1.2, blade = (t: number) => 0.088 * Math.sin(Math.PI * Math.min(1, 0.28 + t * 0.72)) ** 0.8 + 0.004, thick = (t: number) => 0.036 * Math.max(0.05, 1 - t ** 3), way: Flat = [[0, y], [0, y + 0.3], [0, 1.92]];
  return { solid: join([
    rod([[0, -0.62, 0], [0, 0.4, 0], [0, 1.2, 0]], 0.036, WOOD, 10), piece(new THREE.ConeGeometry(0.05, 0.16, 8), body, [0, -0.69, 0], [Math.PI, 0, 0]),
    ...wound(0.05, 7, 0.041, CREAM), ...wound(0.96, 4, 0.041, light),
    piece(flank(way, blade, thick, -1), body), piece(flank(way, blade, thick, 1), light), ...ridge(y + 0.1, 1.7, 0.02, 0.034),
    ...([1, -1] as const).flatMap(s => { const ray: Flat = [[s * 0.03, y - 0.02], [s * 0.15, y + 0.07], [s * 0.21, y + 0.28]], wide = (t: number) => 0.046 * (1 - t) ** 0.7 + 0.003, deep = (t: number) => 0.03 * (1 - t * 0.9); return [piece(flank(ray, wide, deep, -1), s > 0 ? light : body), piece(flank(ray, wide, deep, 1), s > 0 ? body : light)]; }),
    piece(ball(), MOON, [0, y, 0], O, [0.075, 0.075, 0.055]), piece(ball(), shade, [0, y - 0.09, 0], O, [0.058, 0.05, 0.058]),
  ]) };
}

/** How far up a shield's middle is. */
export const SHIELD_MIDDLE = 0.27;
/** The ground rim of a round blade: it thins out to nothing, and comes to `tips` shallow points. Half of each point catches the light, and `side` picks which half this is. */
function ground(inner: number, outer: number, point: number, thick: number, tips: number, side: 1 | -1): THREE.BufferGeometry {
  const at: number[] = [], steps = 6, round = (a: number, far: number, z: number) => [Math.sin(a) * far, Math.cos(a) * far, z] as const;
  for (let tip = 0; tip < tips; tip++) for (let i = 0; i < steps; i++) for (const face of [1, -1]) {
    const [a, b] = [i, i + 1].map(n => ({ way: (tip + side * n / steps / 2) / tips * TAU, far: outer + point * (1 - n / steps) ** 1.7 })) as [{ way: number; far: number }, { way: number; far: number }];
    const corners = [round(a.way, inner, thick * face), round(a.way, a.far, 0), round(b.way, b.far, 0), round(b.way, inner, thick * face)];
    for (const k of side * face > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) at.push(...corners[k]!);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** Silver Shield: a round, shallow disc that flies as well as it covers, with a rim ground sharp like a blade, and a moonstone in a star of silver in its middle. It faces +z, like the Acorn Shield. */
export function silverShield(): Shape {
  const y = SHIELD_MIDDLE, faces = [Math.PI / 2, 0, 0] as const;
  const ring = (wide: number, thick: number, deep: number, color: number) => piece(new THREE.TorusGeometry(wide, thick, 8, 36), color, [0, y, deep]);
  const solid = join([
    // Its curved face, darker toward the rim, and a wooden back.
    lathe([[0, 0.095], [0.1, 0.088], [0.17, 0.066], [0.18, 0.02], [0, 0.02]], light, [0, y, 0], faces, 1, 32),
    lathe([[0.165, 0.068], [0.24, 0.034], [0.285, 0], [0.24, -0.012], [0.165, 0.01]], body, [0, y, 0], faces, 1, 32),
    lathe([[0, -0.012], [0.235, -0.012], [0.24, 0.012], [0, 0.03]], WOOD, [0, y, 0], faces, 1, 28),
    piece(ground(0.25, 0.312, 0.034, 0.036, 8, 1), edge, [0, y, 0]), piece(ground(0.25, 0.312, 0.034, 0.036, 8, -1), light, [0, y, 0]), ring(0.252, 0.009, 0.034, shade), ring(0.172, 0.013, 0.066, shade),
    ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU, far = i % 2 ? 0.105 : 0.125; return piece(new THREE.ConeGeometry(0.026, i % 2 ? 0.08 : 0.13, 6), edge, [Math.sin(a) * far, y + Math.cos(a) * far, 0.084], [0, 0, -a], [1, 1, 0.5]); }),
    // Bright studs between the rings show how fast it spins.
    ...Array.from({ length: 4 }, (_, i) => { const a = (i + 0.5) / 4 * TAU; return piece(ball(), CREAM, [Math.sin(a) * 0.213, y + Math.cos(a) * 0.213, 0.05], O, [0.024, 0.024, 0.016]); }),
    piece(ball(), MOON, [0, y, 0.1], O, [0.062, 0.062, 0.042]),
    // The grip behind it.
    rod([[0, y - 0.09, -0.01], [0, y - 0.05, -0.06], [0, y + 0.05, -0.06], [0, y + 0.09, -0.01]], 0.017, CREAM, 8),
  ]);
  return { solid: solid.translate(0, -y, 0).scale(1.06, 1.06, 1.06).translate(0, y, 0) };
}
