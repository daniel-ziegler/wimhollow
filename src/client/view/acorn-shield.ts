// The Acorn Shield on an arm. Its shape is drawn in gear/worn.ts.
import * as THREE from 'three';
import { acornShield } from './gear/worn';
import { join, part } from './shapes';

/** The two leather straps on its back, around the sleeve of whoever wears it, in the figure's own units and in its place on the arm: x points away from the body and y down the arm. */
export const straps = () => join([-2.1, 1.7].map(y => part(new THREE.TorusGeometry(3.25, 0.55, 8, 28).rotateX(Math.PI / 2).translate(0, y, 0), 0x6b3d33)));
/** The shield around its own middle, facing +z, and larger than it lies on the ground, so that it covers somebody. */
export const shieldOnArm = () => acornShield().solid!.translate(0, -0.27, 0).scale(1.28, 1.28, 1.28);
