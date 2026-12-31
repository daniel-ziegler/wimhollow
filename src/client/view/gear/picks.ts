// The five pickaxes, and the silver and crystals that people dig out with them. A better one is a little bigger.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { bare, boulder, crystal, join, part, put } from '../shapes';
import { faceted, soft, tube, type Tones } from '../soft';
import { DAWN, NIGHT, ROSE } from './dawnsilver';
import { NIGHTGLASS } from '../../makings/nightglass';

const { woods, golds, teals } = COLORS;

/** How far the head is from the hand, and its points from the handle, in tiles. */
export const HEAD = 0.76, POINT = 0.36;
const AT = HEAD + 0.16;

/** One curved half of the head, with four sides that run to a point. */
function horn(side: number, light: number, dark: number, size: number) {
  const rows = [[0, 0, 0.075, 0.06], [0.14, 0.012, 0.066, 0.052], [0.26, -0.025, 0.045, 0.038], [POINT + 0.02, -0.1, 0.004, 0.004]] as const, top: number[] = [], under: number[] = [];
  const corners = rows.map(([x, y, tall, deep]) => [[x, y + tall, 0], [x, y, deep], [x, y - tall, 0], [x, y, -deep]].map(([a, b, c]) => new THREE.Vector3(a! * side * size, b! * size, c! * size)));
  for (let i = 0; i + 1 < corners.length; i++) for (let k = 0; k < 4; k++) {
    const a = corners[i]![k]!, b = corners[i]![(k + 1) % 4]!, c = corners[i + 1]![(k + 1) % 4]!, d = corners[i + 1]![k]!, out = k === 0 || k === 3 ? top : under;
    for (const v of side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) out.push(v.x, v.y + AT, v.z);
  }
  return [top, under].map((at, i) => part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), i ? dark : light));
}
function pick(light: number, dark: number, band: number, size: number) {
  return join([
    part(put(new THREE.CylinderGeometry(0.036, 0.03, AT + 0.08, 9), [0, (AT + 0.08) / 2, 0]), woods[2]),
    part(put(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 9), [0, 0.16, 0]), teals[1]), part(put(new THREE.CylinderGeometry(0.046, 0.04, 0.05, 9), [0, 0.02, 0]), woods[0]),
    ...horn(1, light, dark, size), ...horn(-1, light, dark, size),
    part(put(new THREE.BoxGeometry(0.13 * size, 0.17 * size, 0.14 * size), [0, AT, 0]), band),
    bare(part(put(new THREE.BoxGeometry(0.135 * size, 0.03, 0.145 * size), [0, AT + 0.03, 0]), golds[2])),
  ]);
}
/** A lump of silver as it comes out of the rock, with a few smooth fingers. */
export function dawnsilver() {
  const tones = [DAWN.shade, DAWN.body, DAWN.edge] as const, side = (shape: THREE.BufferGeometry) => soft(faceted(shape), tones);
  return { solid: join([
    side(boulder(0.15, 9, 1).applyMatrix4(new THREE.Matrix4().makeScale(1.2, 0.75, 0.95)).translate(0, 0.11, 0)),
    ...([[-0.06, 0.3, 0.3, 0.052], [0.05, 0.38, -0.12, 0.06], [0.13, 0.25, -0.55, 0.045]] as const).map(([x, tall, lean, wide], i) => side(put(put(crystal(wide, tall), [0, 0, 0], [0, i, lean]), [x, 0.12, 0.02 * i]))),
  ]) };
}
/** A cluster of clear crystals on a bit of rock, as it comes out of the ground. */
const cluster = (rock: number, { deep, main, pale }: { deep: number; main: number; pale: number }, fingers: readonly (readonly [x: number, tall: number, lean: number, wide: number])[]) => ({
  solid: part(boulder(0.13, 5, 1).applyMatrix4(new THREE.Matrix4().makeScale(1.35, 0.6, 1)).translate(0, 0.07, 0), rock),
  glow: join(fingers.map(([x, tall, lean, wide], i) => soft(faceted(put(put(crystal(wide, tall), [0, 0, 0], [0, i, lean]), [x, 0.09, 0.03 * (i % 2)])), [deep, main, pale]))),
});
export const roseQuartz = () => cluster(0xc49dab, ROSE, [[0, 0.42, 0.04, 0.075], [-0.09, 0.29, 0.45, 0.06], [0.1, 0.31, -0.42, 0.062], [0.03, 0.2, -0.95, 0.045]]);
export const nightglass = () => cluster(0x4d5064, NIGHT, [[-0.02, 0.5, -0.08, 0.062], [0.08, 0.38, -0.36, 0.052], [-0.1, 0.33, 0.4, 0.05], [0.13, 0.2, -0.9, 0.04]]);
/** A wooden spool, wound full of golden thread, whose end shines and curls away. */
export const goldenThread = () => {
  const tones: Tones = [0xb87018, 0xfcc038, 0xffe88c], plate = (y: number) => soft(put(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 24), [0, y, 0]), [woods[0], woods[1], woods[2]]);
  return {
    solid: join([plate(0.06), plate(0.44), soft(put(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 12), [0, 0.25, 0]), [woods[0], woods[1], woods[2]]),
      ...Array.from({ length: 6 }, (_, i) => soft(put(new THREE.TorusGeometry(0.085 + 0.018 * Math.sin((i + 0.5) / 6 * Math.PI), 0.034, 9, 26), [0, 0.11 + i * 0.056, 0], [Math.PI / 2, 0, 0]), tones))]),
    glow: soft(tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24, a = Math.PI * (0.1 + 0.55 * t); return [0.1 + 0.27 * t, 0.36 - 0.33 * t + 0.09 * Math.sin(t * Math.PI * 2), 0.12 * Math.sin(a)] as const; }), t => 0.022 * Math.min(1, 0.4 + 4 * (1 - t)), 40, 8), [0xe09020, 0xfff0a0, 0xffffff]),
  };
};
/** A ring of golden wood with rose quartz bound to it, to put on a weapon. */
export const roseBinding = () => ({
  solid: join([
    soft(put(new THREE.TorusGeometry(0.2, 0.042, 10, 28), [0, 0.26, 0]), [0xa8702a, 0xf2b63d, 0xfff3c0]),
    ...[2.2, 4.08].map(a => part(put(new THREE.TorusGeometry(0.05, 0.02, 7, 12), [Math.cos(a) * 0.2, 0.26 + Math.sin(a) * 0.2, 0], [Math.PI / 2, a, 0]), teals[1])),
  ]),
  glow: join([[0, 0.3, 0, 0.07], [-0.09, 0.2, 0.5, 0.05], [0.09, 0.2, -0.5, 0.05]].map(([x, tall, lean, wide], i) => soft(faceted(put(put(crystal(wide!, tall!), [0, 0, 0], [0, i, lean!]), [x!, 0.38, 0.03])), [ROSE.deep, ROSE.main, ROSE.pale]))),
});
export const rosePick = () => ({ solid: pick(ROSE.main, ROSE.deep, 0x8a5240, 1.24) });
export const nightPick = () => ({ solid: pick(NIGHT.main, NIGHT.deep, NIGHTGLASS.GRIP, 1.32) });
export const stonePick = () => ({ solid: pick(0xc9bda6, 0x8d8497, woods[1], 1) });
export const amberPick = () => ({ solid: pick(0xffcf62, 0xe08a2a, woods[1], 1.08) });
export const silverPick = () => ({ solid: pick(DAWN.light, DAWN.shade, 0x6d4f86, 1.18) });
