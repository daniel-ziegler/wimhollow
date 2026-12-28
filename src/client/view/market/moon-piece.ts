// The moon piece that Ondalo gives, in the shape of the hollow in the moon door: a crescent of pale stone with a chipped tip. It stands up and faces +z.
import * as THREE from 'three';
import type { Shape } from '../items';
import { soft, type Tones } from '../soft';

const STONE: Tones = [0x8f8798, 0xd6cbb6, 0xf7ecd2], SILVER: Tones = [0x8fb6c4, 0xcdeef0, 0xf2ffff];
/** An arc from one tip to the other. It is `CRESCENT` of market/door.ts at a third of its size. */
function crescent(big: number, small: number, aside: number, tip: number) {
  const shape = new THREE.Shape(), x = Math.cos(tip) * big, y = Math.sin(tip) * big, back = Math.atan2(y, x - aside);
  shape.absarc(0, 0, big, tip, 2 * Math.PI - tip, false); shape.absarc(aside, 0, small, 2 * Math.PI - back, back, true); shape.closePath();
  return shape;
}
const solid = (shape: THREE.Shape, deep: number, bevel: number, z: number, tones: Tones) =>
  soft(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 }).translate(0, 0, z).rotateZ(-0.35).translate(0.03, 0.32, 0), tones);
export const moonPiece = (): Shape => ({ solid: solid(crescent(0.28, 0.2, 0.11, 0.6), 0.05, 0.022, -0.04, STONE), glow: solid(crescent(0.235, 0.215, 0.05, 1.0), 0.006, 0.004, 0.032, SILVER) });
