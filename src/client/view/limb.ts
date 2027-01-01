// An arm or a leg of two pieces, bent so that it reaches from one place to another. Where its middle goes and how each piece is rolled is worked out from where
// both ends are, and for some places those answers turn over at once: a knee jumps to the other side, a shin spins around itself. So both go on from how they were last.
import * as THREE from 'three';

export interface Limb { a: THREE.Object3D; b: THREE.Object3D; /** How long each piece is. */ long: readonly [number, number]; /** How far its middle goes out, where 1 is as far as both pieces need. */ out?: number; /** How long the shapes of the pieces are, if not 1. */ size?: number }
interface Held { side: THREE.Vector3; ways: [THREE.Vector3, THREE.Vector3]; turns: [THREE.Quaternion, THREE.Quaternion] }
const UP = new THREE.Vector3(0, 1, 0), held = new WeakMap<THREE.Object3D, Held>(), plain = new THREE.Quaternion(), on = new THREE.Quaternion();
/** How soon a knee is where it should be, and how soon a piece is rolled as it should be, as parts of the way in a second. */
const KNEE = 22, ROLL = 9;

const across = new THREE.Vector3();
/** Bends it, with its middle out toward `pole`. Both pieces lie along +y. Gives back where its middle is. */
export function bend({ a, b, long: [p, q], out: most = 1, size = 1 }: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3, seconds: number): THREE.Vector3 {
  const way = to.clone().sub(from), far = Math.max(0.05, Math.min(p + q - 0.008, way.length())), along = (p * p - q * q + far * far) / (2 * far), out = most * Math.sqrt(Math.max(0.0001, p * p - along * along));
  way.normalize();
  const wish = pole.clone().addScaledVector(way, -pole.dot(way)), clear = Math.min(1, wish.length() / pole.length() / 0.4) ** 2; wish.normalize(); // the more the limb points along the pole itself, the less that says
  let was = held.get(a); const first = !was;
  if (!was) held.set(a, was = { side: wish.clone(), ways: [new THREE.Vector3(), new THREE.Vector3()], turns: [new THREE.Quaternion(), new THREE.Quaternion()] });
  const side = was.side.addScaledVector(way, -was.side.dot(way));
  if (side.lengthSq() < 1e-4) side.copy(wish);
  // Around the limb when it has to go to the other side. Straight across, it would be there from one picture to the next.
  else { side.normalize(); const angle = Math.atan2(across.crossVectors(side, wish).dot(way), side.dot(wish)); side.applyAxisAngle(way, angle * (1 - Math.exp(-seconds * KNEE * clear))); }
  side.addScaledVector(way, -side.dot(way)); if (side.lengthSq() < 1e-4) side.copy(wish); side.normalize();
  const knee = from.clone().addScaledVector(way, along).addScaledVector(side, out);
  ([[a, from, knee], [b, knee, to]] as const).forEach(([g, s, e], i) => {
    const w = e.clone().sub(s), l = w.length(), lay = was.ways[i]!, turn = was.turns[i]!; w.divideScalar(l);
    plain.setFromUnitVectors(UP, w);
    if (first) turn.copy(plain); else turn.premultiply(on.setFromUnitVectors(lay, w)).slerp(plain, 1 - Math.exp(-seconds * ROLL)).normalize();
    lay.copy(w); g.position.copy(s); g.quaternion.copy(turn); g.scale.set(1, l / size, 1);
  });
  return knee;
}
