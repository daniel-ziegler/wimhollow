// The planter, the garden plot made of four of them, and the pail. All in the softer look, like other small furniture.
import * as THREE from 'three';
import { join, put } from './shapes';
import { board, hoop, soft, times, TONES, tube, turned, type Three, type Tones } from './soft';

const EARTH: Tones = [0x4a2f38, 0x8a5a48, 0xa8745a], WET: Tones = [0x2c1d2c, 0x573a3c, 0x74504a], STONE: Tones = [0x7d748f, 0xc9bda6, 0xe6d9ba];
/** How high the soil is, which is where plants stand. */
export const SOIL = 0.25;
const plank = (wide: number, deep: number, at: Three, tone = 1) => soft(put(board(wide, 0.13, deep), at), TONES.wood, c => times(c, tone));
/** The boards along one side of a tile, one above the other. It lies along x at the far side. */
const side = (from: number, to: number) => { const wide = to - from, x = (from + to) / 2; return [plank(wide, 0.075, [x, 0.085, -0.455], 0.9), plank(wide, 0.085, [x, 0.225, -0.455])]; };
const post = (x: number, z: number) => [soft(put(board(0.13, 0.37, 0.13, 0.03), [x, 0.185, z]), TONES.bark), soft(put(board(0.165, 0.05, 0.165, 0.022), [x, 0.375, z]), STONE)];
const turnedBy = (parts: THREE.BufferGeometry[], quarter: number) => parts.map(p => put(p, [0, 0, 0], [0, quarter * Math.PI / 2, 0]));

/** One by itself, open on top, without its soil. */
export const planterBox = () => join([0, 1, 2, 3].flatMap(i => turnedBy([...side(-0.42, 0.42), ...post(-0.44, -0.44)], i)));
/** The corner of a plot toward -x and -z. A `turn` of the thing makes the other three of it. */
export const plotCorner = () => join([...side(-0.42, 0.5), ...turnedBy(side(-0.5, 0.42), 1), ...post(-0.44, -0.44)]);
/** Turned earth, dry or wet. In a plot it reaches over to the next planter. */
export function earth(wet: boolean, whole: boolean): THREE.BufferGeometry {
  const wide = whole ? 0.86 : 1, rows = 10, shape = new THREE.PlaneGeometry(wide, wide, rows * 2, rows).rotateX(-Math.PI / 2), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); at.setY(i, SOIL - 0.015 + 0.022 * Math.cos(x * Math.PI * 6) + 0.007 * Math.sin(z * 23 + x * 9) * Math.cos(x * Math.PI) * Math.cos(z * Math.PI)); }
  shape.computeVertexNormals();
  const top = soft(shape, wet ? WET : EARTH, c => times(c, 0.9 + (c.p.y - SOIL + 0.03) * 3.2));
  (top.getAttribute('aOut').array as Float32Array).fill(0);
  return top;
}
/** With its soil, for the hand and the bag. */
export const planter = () => join([planterBox(), earth(false, true)]);
export const gardenPlot = () => join([[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]].flatMap(([x, z], turn) => [put(plotCorner(), [x!, 0, z!], [0, turn * Math.PI / 2, 0]), put(earth(false, false), [x!, 0, z!])]));

/** Half as wide as the inside of a pail is at this height. */
const within = (y: number) => 0.148 + (y - 0.035) * 0.145;
/** A wooden pail with two iron bands. water: how full it is, from 0 to 1. */
export function pail(water = 0): THREE.BufferGeometry {
  const top = 0.13 + 0.19 * water;
  const staves = 12, band = (y: number, wide: number) => soft(put(hoop(wide, 0.017), [0, y, 0], [Math.PI / 2, 0, 0]), TONES.iron);
  return join([
    soft(turned([[0, 0], [0.15, 0], [0.165, 0.015], [0.215, 0.34], [0.222, 0.36], [0.2, 0.365], [0.19, 0.33], [0.148, 0.035], [0, 0.034]], 34, 36), TONES.wood, c => { const deep = Math.hypot(c.p.x, c.p.z) < within(c.p.y) + 0.008 && c.p.y > 0.03 ? 0.28 + 0.75 * c.p.y : 1; times(c, deep); const a = Math.atan2(c.p.z, c.p.x) / (Math.PI * 2) * staves; times(c, Math.abs(a - Math.round(a)) < 0.12 ? 0.74 : 0.96 + 0.07 * (Math.abs(Math.floor(a + 0.5)) % 2)); }),
    band(0.09, 0.178), band(0.27, 0.206),
    ...(water > 0 ? [soft(new THREE.CylinderGeometry(within(top) + 0.004, within(top) - 0.002, 0.02, 28).translate(0, top - 0.01, 0), [0x1f7f9c, 0x45b4cc, 0x9fe2ee])] : []),
    soft(tube([[-0.225, 0.32, 0], [-0.21, 0.47, 0], [-0.12, 0.58, 0], [0, 0.615, 0], [0.12, 0.58, 0], [0.21, 0.47, 0], [0.225, 0.32, 0]], () => 0.014, 20, 8), TONES.iron),
    soft(put(new THREE.CapsuleGeometry(0.026, 0.1, 5, 10), [0, 0.612, 0], [0, 0, Math.PI / 2]), TONES.bark),
    ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.03, 10, 8), [s * 0.222, 0.32, 0]), TONES.iron)),
  ]);
}
