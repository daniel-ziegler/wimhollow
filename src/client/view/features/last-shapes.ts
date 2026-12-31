// What only the last fight with the Seamantis has: the ring of paper dolls.
import * as THREE from 'three';
import { join, part, put } from '../shapes';

const PAPER = 0xe9dcf2, HEM = 0xb23a5c, HOLE = 0x4a3560, SHEET = 0.09;
/** One doll cut out of pale paper, with holes for eyes and a cross-stitch for a heart, looking along +z. Its arms are `dollArms`, because they get shorter as the ring closes. */
export const doll = () => join([
  part(new THREE.CylinderGeometry(0.13, 0.42, 0.78, 20).scale(1, 1, 0.22), PAPER, 0, 0.45), part(new THREE.CylinderGeometry(0.4, 0.45, 0.1, 20).scale(1, 1, 0.26), HEM, 0, 0.1),
  part(new THREE.SphereGeometry(0.27, 18, 14).scale(1, 1, 0.32), PAPER, 0, 1.08),
  ...[-1, 1].flatMap(s => [part(new THREE.SphereGeometry(0.045, 10, 8).scale(1, 1.3, 0.4), HOLE, s * 0.1, 1.09, 0.085), put(part(new THREE.BoxGeometry(0.2, 0.035, 0.02), HEM), [0, 0.55, 0.075], [0, 0, s * Math.PI / 4])]),
]);
/** From one doll halfway to each neighbor. One tile wide in all, to be stretched. */
export const dollArms = () => part(new THREE.BoxGeometry(1, 0.12, SHEET), PAPER, 0, 0.74);
