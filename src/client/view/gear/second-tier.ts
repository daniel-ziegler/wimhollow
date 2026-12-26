// The weapons of the second tier, made of what the mountain gives: moon glass, ice and a sky bell. They stand along y like the others, and each is held where the older one that it follows is.
import * as THREE from 'three';
import { COLORS } from '../palette';
import type { Shape } from '../items';
import { crystal } from '../shapes';
import { half } from '../thorn-sword';
import { ball, bare, flank, golds, join, lathe, O, outline, piece, rod, slab, TAU, woods, wound, type Flat } from './pieces';

const { stones } = COLORS, MOON = 0xf2f6ff, MOONSHADE = 0xa9bdf0, NIGHT = 0x4d5796, FROST = 0xe2f6ff, ICE = 0x86c6ee, DEEP = 0x4a8fd0, SKY = 0x9fd4f4, SKYSHADE = 0x5c9fd8, WOOL = 0xf6f3ff, CREAM = 0xfff0d4;

/** A blade of moon glass, bent like the moon, on a crescent of gold. */
export function moonsliver(): Shape {
  const way: Flat = [[0, 0.3], [-0.075, 0.52], [-0.07, 0.76], [0.02, 0.98], [0.17, 1.15]], swell = (t: number) => Math.min(1, 0.6 + t * 2) * Math.max(0, 1 - t ** 3), thick = (t: number) => 0.036 * Math.max(0.05, 1 - t ** 4);
  const moon = Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 3.5; return [Math.sin(a) * 0.2, 0.42 - Math.cos(a) * 0.2] as const; }), inner = Array.from({ length: 11 }, (_, i) => { const a = (0.5 - i / 10) * 3.1; return [Math.sin(a) * 0.168, 0.455 - Math.cos(a) * 0.16] as const; });
  return { solid: join([
    piece(flank(way, t => 0.082 * swell(t), thick, -1), MOONSHADE), piece(flank(way, t => 0.092 * swell(t), thick, 1), MOON),
    piece(slab(outline([...moon, ...inner]), 0.07, 0.008), golds[1]),
    ...[1, -1].map(f => piece(ball(), MOON, [0, 0.26, f * 0.045], O, [0.042, 0.042, 0.026])),
    rod([[0, -0.02, 0], [0.012, 0.1, 0], [0, 0.28, 0]], 0.045, NIGHT, 8), ...wound(0.06, 5, 0.049, CREAM),
    piece(ball(), golds[1], [0, -0.03, 0], O, [0.058, 0.03, 0.058]), piece(ball(), MOON, [0, -0.075, 0], O, 0.052),
  ]) };
}

/** One long icicle with broken edges, frozen onto a branch, with ice for a guard and wool around the grip. Held like the Greatsword. */
export function frostfang(): Shape {
  const left = [[0.1, 0.62], [0.2, 0.74], [0.13, 0.94], [0.19, 1.06], [0.125, 1.3], [0.165, 1.4], [0.09, 1.66], [0, 1.98]] as const, right = [[0.1, 0.62], [0.17, 0.84], [0.12, 1.02], [0.18, 1.2], [0.115, 1.42], [0.14, 1.54], [0.07, 1.76], [0, 1.98]] as const;
  const shard = (x: number, y: number, z: number, wide: number, tall: number, lean: number, color: number) => piece(crystal(wide, tall), color, [x, y, z], [0, 0.4, lean]);
  return { solid: join([
    piece(half(-1, left, 0.062), ICE), piece(half(1, right, 0.062), FROST),
    // Lighter cracks inside the ice.
    ...[[0.05, 1.0, 0.24, -0.3], [-0.05, 1.24, 0.2, 0.3], [0.035, 1.5, 0.16, -0.2]].flatMap(([x, y, l, a]) => [1, -1].map(f => bare(piece(new THREE.BoxGeometry(0.016, l!, 0.012), x! > 0 ? ICE : FROST, [x!, y!, f * 0.05], [0, 0, a!])))),
    shard(0.05, 0.6, 0, 0.07, 0.4, -1.25, FROST), shard(-0.05, 0.6, 0, 0.07, 0.42, 1.2, ICE), shard(0.04, 0.62, 0.04, 0.055, 0.28, -0.75, ICE), shard(-0.04, 0.62, 0.04, 0.055, 0.3, 0.7, FROST), shard(0, 0.56, 0.05, 0.06, 0.2, 0, DEEP), shard(0, 0.56, -0.05, 0.06, 0.2, 0, DEEP),
    rod([[0, 0, 0], [0.014, 0.2, 0], [-0.012, 0.42, 0], [0, 0.6, 0]], 0.05, woods[0], 12), ...wound(0.08, 4, 0.056, WOOL), ...wound(0.3, 6, 0.056, WOOL),
    piece(crystal(0.075, 0.2), ICE, [0, 0.02, 0], [Math.PI, 0, 0]), piece(ball(), golds[1], [0, 0.02, 0], O, [0.07, 0.035, 0.07]),
  ]) };
}

/** A sky bell on its side for a head, tied to a branch with gold, and a cloud on its crown. */
export function bellringer(): Shape {
  const y = 1.0, lies = [0, 0, Math.PI / 2] as const, at = [-0.05, y, 0] as const;
  const ring = (x: number, wide: number, thick: number) => piece(new THREE.TorusGeometry(wide, thick, 7, 26), golds[1], [x, y, 0], [0, Math.PI / 2, 0]);
  return { solid: join([
    rod([[0.015, -0.16, 0], [-0.015, 0.14, 0], [0.015, 0.5, 0], [0, 0.85, 0]], t => 0.055 + 0.008 * t, woods[1], 16), piece(ball(), golds[1], [0.015, -0.17, 0], O, [0.076, 0.055, 0.076]),
    ...wound(0.07, 6, 0.06, SKY), ...wound(0.66, 3, 0.066, golds[2], 0.036),
    // The crown is behind and the mouth in front, which is the side that strikes.
    lathe([[0, 0.27], [0.1, 0.262], [0.19, 0.2], [0.225, 0.08], [0.25, -0.1], [0.3, -0.24], [0.375, -0.33], [0.36, -0.36], [0.27, -0.3], [0, -0.28]], SKY, at, lies, 1, 26),
    ring(0.27, 0.365, 0.026), ring(0.08, 0.262, 0.018), ring(-0.12, 0.232, 0.018),
    ...[0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU + 0.4; return bare(piece(ball(8, 6), i % 2 ? CREAM : golds[2], [-0.02, y + Math.cos(a) * 0.245, Math.sin(a) * 0.245], O, 0.024)); }),
    piece(ball(), golds[2], [0.29, y - 0.03, 0], O, 0.1), piece(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), SKYSHADE, [0.2, y - 0.02, 0], lies),
    ...([[-0.33, 0, 0.09], [-0.31, 0.08, 0.065], [-0.31, -0.085, 0.06]] as const).map(([x, up, r]) => piece(ball(), WOOL, [x, y + up, 0], O, r)), piece(ball(), stones[4], [0, y + 0.235, 0], O, [0.06, 0.03, 0.06]),
  ]) };
}
