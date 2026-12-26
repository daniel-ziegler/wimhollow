// The shapes of hood that a player can choose from. Each one is a ball around the head, drawn out into a tip, two of them or none, and open in front.
// Everything is in the figure's own units, seen from the middle of the head: x to the right, y up and z ahead.
import * as THREE from 'three';

type Three = readonly [number, number, number];
/** One tip. `way`: where on the ball it grows. `path`: where it leads from there. `sharp`: how thin it is, 2 for a wide one. */
interface Tip { way: Three; path: readonly Three[]; sharp: number; /** How much thinner the tip gets toward its end. */ thin?: number }
/** `loose`: how much a corner swings along while walking, from 0 to 1. */
interface Hood { name: string; size: Three; tips: readonly Tip[]; loose?: (x: number, y: number, z: number) => number }

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same tip on both sides. */
const pair = ({ way, path, sharp }: Tip): Tip[] => [-1, 1].map(s => ({ way: [way[0] * s, way[1], way[2]], path: path.map(([x, y, z]) => [x * s, y, z] as const), sharp }));

export const HOODS = {
  pointed: { name: 'Pointed', size: [8.4, 8.2, 7.8], tips: [], loose: (_x, y, z) => smooth(5, 17, y * 0.55 - z * 0.83) ** 1.3 },
  round: { name: 'Round', size: [8.7, 8.7, 8.6], tips: [] },
  points: { name: 'Two points', size: [8.5, 8, 8], tips: pair({ way: [0.66, 0.72, -0.2], path: [[2.6, 5, -0.8], [6, 10.5, -2.4]], sharp: 8 }) },
  wide: { name: 'Wide', size: [11.2, 7.5, 8.4], tips: [] },
  long: { name: 'Long tip', size: [8.4, 8.2, 7.8], tips: [{ way: [0, 0.6, -0.8], path: [[0, 2.4, -5], [0, 0, -9.5], [0, -6.5, -12], [0, -14, -11.4]], sharp: 3 }] },
  tall: { name: 'Tall', size: [8.4, 8, 7.9], tips: [{ way: [0, 0.96, -0.28], path: [[0, 5.5, -0.8], [0.6, 11, -2.6], [2.4, 14.5, -5.6]], sharp: 3 }] },
  curl: { name: 'Curl', size: [8.4, 8.2, 7.9], tips: [{ way: [0, 0.7, -0.7], path: [[0, 0.6, -4.5], [0, 2, -10], [0, 6.5, -13.5], [0, 11.5, -11.5], [0, 11.6, -7], [0, 8, -6.6]], sharp: 2.8, thin: 0.72 }] },
  ears: { name: 'Little ears', size: [8.6, 8.2, 8], tips: [] },
} as const satisfies Record<string, Hood>;
export type HoodId = keyof typeof HOODS;
export const HOOD_IDS = Object.keys(HOODS) as HoodId[];

/** How much of a hood swings along. Without a rule of its own, that is whatever reaches far out from the head. */
export const looseOf = (id: HoodId) => (HOODS[id] as Hood).loose ?? ((x: number, y: number, z: number) => smooth(11, 21, Math.hypot(x, y, z)));

/** The cloth of a hood, without its rim. */
export function hoodShape(id: HoodId): THREE.BufferGeometry[] {
  const { size, tips } = HOODS[id] as Hood, ball = new THREE.SphereGeometry(1, 56, id === 'curl' ? 84 : 42);
  const v = new THREE.Vector3(), aside = new THREE.Vector3(), turn = new THREE.Quaternion();
  if (tips.length === 1) ball.applyQuaternion(turn.setFromUnitVectors(v.set(0, 1, 0), aside.set(...tips[0]!.way).normalize())); // most corners are where the tip grows
  const p = ball.getAttribute('position');
  const drawn = tips.map(({ way, path, sharp, thin = 0.45 }) => ({ thin, way: new THREE.Vector3(...way).normalize(), path: new THREE.CatmullRomCurve3([new THREE.Vector3(), ...path.map(at => new THREE.Vector3(...at))]), sharp }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (id === 'pointed') { // drawn out to a point behind
      const k = Math.max(0, -v.z * 0.8 + v.y * 0.5) ** 2.6;
      v.set(v.x * (1 - k * 0.32), v.y + k * 0.3, v.z - k * 1.05);
    }
    const shares = drawn.map(({ way, sharp }) => Math.max(0, v.dot(way)) ** sharp);
    v.multiply(aside.set(...size));
    drawn.forEach(({ way, path, thin }, n) => {
      const k = shares[n]!;
      if (k < 0.002) return;
      // Around the tip the cloth turns with its path, so that a curled one stays round.
      const along = v.dot(way) * (1 - k * 0.5), to = path.getTangent(k).lerp(way, 1 - k).normalize();
      aside.copy(v).addScaledVector(way, -v.dot(way)).multiplyScalar(1 - k * thin).applyQuaternion(turn.setFromUnitVectors(way, to));
      v.copy(aside).addScaledVector(way, along).add(path.getPoint(k));
    });
    p.setXYZ(i, v.x, v.y, Math.min(v.z, 4.6));
  }
  if (id !== 'ears') return [ball];
  return [ball, ...[-1, 1].map(s => new THREE.SphereGeometry(1, 28, 20).scale(3.5, 3.7, 2.1).rotateZ(-s * 0.55).translate(s * 5.7, 7, -0.8))];
}
