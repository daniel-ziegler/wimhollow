// What lies on the beaches: driftwood, starfish and shells.
import * as THREE from 'three';
import { BEACHES, type Coast, type Driftwood } from '../../../rules/coast';
import { chance } from '../../../rules/forest';
import { fill, inkLine, marks, shadow, SOLID } from '../ink';
import { fine, join, part } from '../shapes';

const WOOD = 0xb9a48e, STARS = [0xe8784f, 0xd9677c, 0xefa35c], SHELLS = [0xf0c4b4, 0xf3dcc4, 0xc9a6cf];
const limb = (from: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number) => {
  const way = to.clone().sub(from), g = new THREE.CylinderGeometry(thin, thick, way.length(), 9, 3).translate(0, way.length() / 2, 0);
  return part(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(from.x, from.y, from.z), WOOD);
};
function log({ x, z, dx, dz, long }: Driftwood) {
  const at = (k: number, y: number, aside = 0) => new THREE.Vector3(x + dx * long * k - dz * aside, y, z + dz * long * k + dx * aside);
  return [limb(at(-0.5, 0.16), at(-0.05, 0.2), 0.29, 0.26), limb(at(-0.06, 0.2), at(0.5, 0.26), 0.26, 0.17), limb(at(0.2, 0.25), at(0.34, 0.75, -0.25), 0.1, 0.05), limb(at(-0.12, 0.25), at(-0.02, 0.6, 0.22), 0.08, 0.04)];
}
function star(x: number, z: number, size: number, turn: number, color: number) {
  const outline = new THREE.Shape();
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, r = size * (0.36 + 0.64 * Math.abs(Math.cos(a * 2.5)) ** 2.6); if (i) outline.lineTo(Math.cos(a) * r, Math.sin(a) * r); else outline.moveTo(r, 0); }
  return part(new THREE.ExtrudeGeometry(outline, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.02, z), color);
}
const shell = (x: number, z: number, size: number, turn: number, color: number) => part(new THREE.SphereGeometry(size, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.8).rotateY(turn).translate(x, 0, z), color);

export function onTheSand(coast: Coast, logs: readonly Driftwood[]) {
  const group = new THREE.Group(), line = inkLine(marks(SOLID));
  BEACHES.forEach((beach, n) => {
    const parts = log(logs[n]!);
    for (let i = 0, found = 0; i < 60 && found < 7; i++) {
      const x = beach.x + (chance(i, n, 961) - 0.5) * 2 * beach.wide, z = beach.z + (chance(i, n, 962) - 0.5) * 2 * beach.wide, edge = coast.land(x, z), own = chance(i, n, 963);
      if (coast.sand(x, z) < 1 || edge < 1.1 || edge > 5 || Math.hypot(x - logs[n]!.x, z - logs[n]!.z) < 2.2 || (n === 1 && Math.abs(x - 277) < 4)) continue;
      parts.push(found++ < 2 ? star(x, z, 0.2 + 0.1 * own, own * 6, STARS[(found + n) % 3]!) : shell(x, z, 0.08 + 0.05 * own, own * 6, SHELLS[found % 3]!));
    }
    const shape = fine(join(parts), 0.6);
    for (const paint of [fill, line, shadow]) { const mesh = new THREE.Mesh(shape, paint); mesh.matrixAutoUpdate = false; group.add(mesh); }
  });
  return group;
}
