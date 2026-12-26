// The Mushroom Hollow's trees: a crooked trunk that spreads into its roots, holding round plates of broad, pointed leaves.
import * as THREE from 'three';
import { TREE_LOOKS } from '../../../rules/hollow';
import { seeded } from '../../../rules/map';
import { Builder, LEAF, toned, withSeen, WOOD, type Blob } from './shapes';
import { STYLE } from './style';
import { NEW } from './new';
import { growHollowWood, limb, type Limb } from './hollow-wood';

type Point = readonly [right: number, up: number, near: number];
interface Family { trunk: readonly Point[]; /** A second stem. */ fork?: readonly Point[]; plates: readonly (readonly [right: number, up: number, near: number, wide: number])[] }
/** As you see them: to the right, up, and toward you. */
const FAMILIES: readonly Family[] = [
  { trunk: [[0, -0.15, 0], [0.03, 0.55, 0], [0.2, 1.3, 0], [-0.2, 2.3, 0.05], [0.25, 3.3, 0], [-0.12, 4.2, 0], [0.12, 5.1, 0], [0.1, 5.9, 0]], plates: [[1.35, 1.95, 0.2, 0.95], [-1.35, 2.8, 0, 1.15], [1.2, 3.9, -0.1, 1.05], [-0.9, 4.9, 0.1, 0.9], [0.15, 6, 0, 0.8]] },
  { trunk: [[0, -0.15, 0], [0, 0.6, 0], [-0.15, 1.7, 0], [0.1, 3, 0], [0.42, 4.3, 0], [0.4, 5.6, 0], [0.62, 6.9, 0]], plates: [[-1.05, 2.9, 0.1, 0.8], [1.4, 3.75, 0.1, 0.85], [-0.75, 4.75, 0, 0.95], [1.5, 5.65, -0.1, 0.85], [0.62, 7, 0, 1]] },
  { trunk: [[0, -0.15, 0], [-0.05, 0.5, 0], [-0.55, 1.2, 0], [-0.85, 2, 0], [-0.3, 2.75, 0], [0.35, 3.35, 0], [0.4, 3.9, 0]], plates: [[-1.9, 2.45, 0.25, 1.05], [1.35, 2.55, 0.3, 0.95], [0.35, 4, 0, 1.35]] },
  { trunk: [[0, -0.15, 0], [0.05, 0.55, 0], [0.65, 1.5, 0], [1.15, 2.7, 0], [1, 3.9, 0], [0.3, 4.75, 0], [-0.45, 5.1, 0]], plates: [[2.15, 3.1, 0.1, 0.95], [-0.35, 3.3, 0.2, 0.75], [1.55, 4.7, -0.1, 1], [-0.7, 5.2, 0, 1.25]] },
  { trunk: [[0, -0.15, 0], [0, 0.55, 0], [-0.1, 1.2, 0], [-0.6, 2.1, 0], [-1, 3.2, 0], [-0.85, 4.3, 0]], fork: [[-0.08, 1, 0], [0.3, 1.8, 0], [1, 2.6, 0], [1.15, 3.7, 0], [1.45, 5, 0], [1.35, 5.8, 0]], plates: [[-2.05, 3.1, 0.1, 0.8], [2.25, 3.85, 0.15, 0.9], [0.2, 3.2, 0.3, 0.7], [-0.85, 4.4, 0, 1.15], [1.35, 5.9, 0, 1.15]] },
  { trunk: [[0, -0.15, 0], [0.05, 0.55, 0], [0.35, 1.4, 0], [0.95, 2.3, 0], [1.05, 3.3, 0], [1.6, 4.2, 0], [2.3, 4.7, 0]], plates: [[-0.45, 2.5, 0.1, 0.8], [2.2, 3, 0.2, 0.9], [0.35, 4.1, -0.1, 1], [2.5, 4.8, 0, 1.2]] },
  { trunk: [[0, -0.15, 0], [0.02, 0.5, 0], [0.38, 1.1, 0.1], [0.1, 1.8, 0.3], [-0.38, 2.4, 0.05], [-0.05, 3, -0.25], [0.4, 3.6, 0], [0.1, 4.3, 0.25], [-0.3, 5, 0], [0, 5.7, 0]], plates: [[-1.5, 2.15, 0.2, 0.8], [1.45, 2.95, 0.1, 0.95], [-1.25, 3.85, 0, 1], [1.15, 4.75, 0, 0.8], [0, 5.8, 0, 1.05]] },
  { trunk: [[0, -0.15, 0], [0, 0.6, 0], [0.12, 1.6, 0], [-0.18, 2.7, 0], [-0.1, 3.8, 0], [0.15, 4.9, 0]], plates: [[-1.25, 2.55, 0.2, 0.7], [1.3, 3.15, 0.1, 0.75], [-1.3, 4.35, 0.1, 0.8], [0.15, 5, 0, 1.55]] },
];
/** Rings of leaves in a plate, from the outside in: how far out, how high, how long the leaves are, how light, and how many. */
const RINGS = [[0.84, 0.06, 0.86, 0.46, 12], [0.62, 0.18, 0.8, 0.56, 13], [0.38, 0.29, 0.7, 0.74, 15], [0.1, 0.37, 0.56, 0.97, 24]] as const;
/** How much violet is in the pink, for each look. */
const VIOLET = [1, 0.5, 0.15, 0.8, 1, 0.3, 0.45, 0.7, 0.2, 0.9, 0.7, 0, 0.35, 0.85, 1, 0.1];
const THICK = 0.3, ROOTS = 5;

/** A bending tube. With roots, its foot spreads into them, all in one piece. */
function stem(points: readonly THREE.Vector3[], wide: (t: number) => number, rows: number, sides: number, roots: readonly { turn: number; long: number; wide: number }[] = []) {
  const curve = new THREE.CatmullRomCurve3([...points]), frame = curve.computeFrenetFrames(rows), at: number[] = [], index: number[] = [], way = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, middle = curve.getPointAt(t);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      way.copy(frame.normals[i]!).multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[i]!, Math.sin(a));
      const low = Math.max(0, 1 - Math.max(0, middle.y) / 0.95), turn = Math.atan2(way.z, way.x);
      const root = Math.max(0, ...roots.map(r => { const off = turn - r.turn; return r.long * Math.exp(-((Math.atan2(Math.sin(off), Math.cos(off)) / r.wide) ** 2)); }));
      const r = wide(t) * (1 + 0.045 * Math.cos(a * 5 + t * 9) + (roots.length && low ** 1.3 * 0.35 + low ** 2.6 * root * 1.8));
      at.push(middle.x + way.x * r, middle.y + way.y * r, middle.z + way.z * r);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
    index.push(a, c, b, c, d, b);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index); shape.computeVertexNormals();
  return { shape, curve };
}

/** A color between two tones, so that a plate runs softly from light to dark. */
const between2 = (tones: readonly THREE.Color[], at: number) => { const k = Math.min(4.999, Math.max(0, at)), i = Math.floor(k); return tones[i]!.clone().lerp(tones[i + 1]!, k - i); };

export function growHollowTrees(sun: THREE.Vector3, away: THREE.Vector3): { shapes: THREE.BufferGeometry[]; crowns: Blob[][] } {
  const random = seeded(61), between = (a: number, b: number) => a + (b - a) * random(), wood = toned(STYLE.hollow.bark, sun);
  const right = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize(), near = new THREE.Vector3(-away.x, 0, -away.z).normalize();
  const pink = STYLE.hollow.pink.map(c => new THREE.Color(c)), violet = STYLE.hollow.violet.map(c => new THREE.Color(c)), crowns: Blob[][] = [];
  const shapes = Array.from({ length: TREE_LOOKS }, (_, look) => {
    const { trunk, fork, plates } = FAMILIES[look % FAMILIES.length]!, side = look < FAMILIES.length ? 1 : -1, high = between(0.92, 1.1), b = new Builder();
    const spot = ([r, u, n]: Point) => new THREE.Vector3(0, u < 0.6 ? u : 0.6 + (u - 0.6) * high, 0).addScaledVector(right, r * side).addScaledVector(near, n);
    const tones = pink.map((c, i) => c.clone().lerp(violet[i]!, VIOLET[look]!)), start = between(0, 6.28);
    const roots = Array.from({ length: ROOTS }, (_, i) => ({ turn: start + i * 1.257 + between(-0.22, 0.22), long: between(0.75, 1.25), wide: between(0.26, 0.34) }));
    const wideAt = (t: number) => THICK * (1 - 0.68 * t) * (1 + 0.05 * Math.sin(t * 34 + look));
    const main = stem(trunk.map(spot), wideAt, 34, 20, roots), stems = [main.curve], limbs: Limb[] = [];
    if (NEW) limbs.push(limb(main.curve, 40, t => wideAt(t) * (1.02 + 0.55 * Math.max(0, 1 - t * 7) ** 2) + 0.012 * Math.sin(t * 21 + look), 'trunk', 0.2), ...roots.map((r, i) => { const x = Math.cos(r.turn), z = Math.sin(r.turn), l = 0.62 + 0.42 * r.long, bent = 0.22 * Math.sin(i * 2.3 + look); return limb(new THREE.CatmullRomCurve3([main.curve.getPointAt(0.085).add(new THREE.Vector3(x * 0.05, 0, z * 0.05)), new THREE.Vector3(x * 0.29, 0.2, z * 0.29), new THREE.Vector3(x * l * 0.68 - z * bent * 0.4, 0.05, z * l * 0.68 + x * bent * 0.4), new THREE.Vector3(x * l - z * bent, -0.13, z * l + x * bent)]), 14, t => 0.16 - 0.1 * t, 'root', 0.24); }));
    else b.solid(main.shape, WOOD, wood, true);
    if (fork) { const second = stem(fork.map(spot), t => wideAt(t) * 0.72, 18, 10); if (NEW) limbs.push(limb(second.curve, 26, t => wideAt(t) * 0.74, 'branch', 0.26)); else b.solid(second.shape, WOOD, wood, true); stems.push(second.curve); }

    const leaves: { at: THREE.Vector3; turn: number; size: number; color: THREE.Color; far: number }[] = [], crown: Blob[] = [];
    for (const [r, u, n, wide] of plates) {
      const middle = spot([r, u, n]), size = wide * between(0.95, 1.08);
      const onTop = [trunk, fork ?? trunk].some(s => Math.hypot(s.at(-1)![0] - r, s.at(-1)![1] - u) < 0.45);
      if (!onTop) {
        // Each plate hangs on a branch that leaves the nearest stem a little lower down.
        let from = main.curve.getPointAt(0.5), t0 = 0.5, best = 1e9;
        for (const curve of stems) for (let k = 8; k <= 96; k += 2) {
          const e = curve.getPointAt(k / 100), far = Math.abs(middle.y - e.y - 0.75) * 1.4 + Math.hypot(e.x - middle.x, e.z - middle.z);
          if (far < best) { best = far; from = e; t0 = k / 100; }
        }
        const bend = from.clone().lerp(middle, 0.55); bend.y = from.y + (middle.y - from.y) * 0.38;
        if (NEW) limbs.push(limb(new THREE.CatmullRomCurve3([from, bend, middle]), 14, t => wideAt(t0) * (0.7 - 0.42 * t), 'branch', 0.3)); else b.solid(stem([from, bend, middle], t => wideAt(t0) * (0.72 - 0.42 * t), 7, 7).shape, WOOD, wood, true);
      }
      crown.push([middle.x, middle.y + 0.1, middle.z, size * 1.12]);
      for (const [out, lift, long, light, count] of RINGS) {
        const leavesHere = Math.max(3, Math.round(size * out * count)), first = random();
        for (let i = 0; i < leavesHere; i++) {
          const a = ((i + first) / leavesHere) * Math.PI * 2 + between(-0.13, 0.13), x = Math.cos(a), away2 = Math.sin(a), reach = size * out * between(0.95, 1.06);
          const at = middle.clone().addScaledVector(right, x * reach).addScaledVector(near, -away2 * reach); at.y += lift * size * 0.8 + 0.05;
          const sunny = right.clone().multiplyScalar(x).addScaledVector(near, -away2).setY(0.4).normalize().dot(sun), tone = 1 - (light * 0.75 + 0.22 * sunny + between(-0.09, 0.09));
          leaves.push({ at, turn: Math.atan2(away2 * 0.64 - 0.12, x) + Math.PI / 2, size: long * 0.98 * between(0.93, 1.08), color: NEW ? between2(tones, (tone - 0.1) * 6.4 - 0.75) : tones[Math.min(5, Math.max(0, Math.floor((tone - 0.1) * 6.6)))]!, far: at.dot(away) });
        }
      }
    }
    if (NEW) b.dusk(growHollowWood(limbs, crown.map(([x, y, z, r]) => [new THREE.Vector3(x, y, z), r] as const), look === 6 ? 0.045 : 0.065));
    crowns.push(crown);
    // Nearest first, so the leaves behind them can be skipped.
    leaves.sort((p, q) => p.far - q.far);
    for (const { at, turn, size, color } of leaves) b.card(at, LEAF, size, turn, color, 'platter');
    return withSeen(b, away);
  });
  return { shapes, crowns };
}
