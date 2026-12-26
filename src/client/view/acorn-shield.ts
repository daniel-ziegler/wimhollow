// The Acorn Shield, on an arm and lying on the ground.
import * as THREE from 'three';
import { join, part } from './shapes';

const ball = (x: number, y = x, z = x) => new THREE.SphereGeometry(1, 28, 18).scale(x, y, z);
/** The two leather straps on its back, around the sleeve of whoever wears it, in the figure's own units and in its place on the arm: x points away from the body and y down the arm. */
export const straps = () => join([-2.1, 1.7].map(y => part(new THREE.TorusGeometry(3.25, 0.55, 8, 28).rotateX(Math.PI / 2).translate(0, y, 0), 0x6b3d33)));
/** An acorn cut in half: a pale face with a brown rim and cap. It stands around its middle and faces +z. */
export const acornShield = () => join([
  part(ball(0.32, 0.38, 0.11), 0xdba468), part(new THREE.TorusGeometry(0.31, 0.05, 8, 28).scale(1, 1.2, 1), 0x8a5240, 0, 0, 0.02),
  part(ball(0.34, 0.17, 0.13), 0x8a5240, 0, 0.27, 0.01), part(ball(0.075), 0xb0714a, 0, 0.46, 0),
]);
