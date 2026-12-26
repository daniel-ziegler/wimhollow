// The hedge of wild roses along the path to the gardens in the forest: leafy bushes of uneven sizes, with thorny shoots and roses. What stands across the path ducks away when it opens, and an arch of roses grows there.
import * as THREE from 'three';
import { trailFrom, type Spot } from '../../../rules/features/grove';
import { GARDENS, reachOf } from '../../../rules/features/puzzle-board';
import { seeded, type Scenery } from '../../../rules/map';
import type { ThingState } from '../../../rules/things';
import { Builder, CORE, crown, LOW_LEAF, toned, WOOD, type Blob } from '../forest/shapes';
import type { Stamp } from '../forest/stamps';
import { stanceOf, trunkCovers } from '../forest/trunks';
import { shadow } from '../ink';
import { COLORS, LIGHT } from '../palette';
import { LOOK_FROM, RIGHT } from '../ruin/picture';
import type { Scene, ThingShape } from './scene';

const { pinks, golds } = COLORS;
/** Leaves from the sunniest to the darkest, a shoot from its light side to its dark one, its thorns, and the roses. */
const LEAVES = [0xa9c55f, 0x82ad58, 0x579552, 0x387a4c, 0x265f48, 0x1b4a40, 0x133a39], CANE = [0xb06a5c, 0x8a4c4c, 0x633a44], THORN = [0xf0c0a8, 0xd9998c, 0xa9666c], ROSES = [pinks[3], pinks[2], 0xf8c9d6, 0xfdf0ea];
const DUCK_MS = 850, EACH_MS = 90, ARCH_MS = 1200, ARCH_WAIT = 700;
const AWAY = LOOK_FROM.clone().negate(), SUN = new THREE.Vector3(...LIGHT.from).normalize(), UP = new THREE.Vector3(0, 1, 0), NEAR = new THREE.Vector3(-AWAY.x, 0, -AWAY.z).normalize();
type Three = readonly [across: number, up: number, near: number];
/** A spot as you see it: across the screen, up, and toward you along the ground. */
const seen = ([across, up, near]: Three) => new THREE.Vector3(0, up, 0).addScaledVector(RIGHT, across).addScaledVector(NEAR, near);

// ---- its shapes. The camera never turns, so the leaves already face it, and no shape may be turned ----
/** Draws one shape, and keeps what casts its shadow. */
class Grower {
  readonly leaves = new Builder();
  private readonly casts: THREE.BufferGeometry[] = [];
  readonly random: () => number;
  constructor(seed: number) { this.random = seeded(seed); }
  between(a: number, b: number) { return a + (b - a) * this.random(); }
  pick<T>(list: readonly T[]) { return list[Math.floor(this.random() * list.length)]!; }
  private card(at: THREE.Vector3, stamp: Stamp, size: number, color: number, lift: number) { this.leaves.card(at.clone().addScaledVector(AWAY, -lift), LOW_LEAF, size, this.between(0, 6.28), new THREE.Color(color), stamp); }
  private solid(shape: THREE.BufferGeometry, colors: readonly number[], round: boolean) { this.leaves.solid(shape, WOOD, toned(colors, SUN), round); this.casts.push(shape); }

  /** Rounded clumps of small leaves, as the forest's bushes have. */
  bush(blobs: readonly Blob[]) {
    crown(this.leaves, blobs, false, 72, 0.4, this.random, SUN, AWAY, undefined, LEAVES, LEAVES[5]);
    for (const [x, y, z, r] of blobs) this.casts.push(new THREE.IcosahedronGeometry(r * 1.05, 1).translate(x, y, z));
  }
  rose(at: THREE.Vector3, size: number, color: number) { this.card(at, 'rose', size, color, 0.46); this.card(at, 'dots', size * 0.34, golds[1], 0.49); }
  /** Roses in a loose group on the side of a clump that you see. */
  roses([x, y, z, r]: Blob, count: number) {
    const up = new THREE.Vector3().crossVectors(RIGHT, AWAY), a = this.between(-0.6, 0.6), b = this.between(-0.35, 0.6), color = this.pick(ROSES);
    for (let i = 0; i < count; i++) {
      const across = a + this.between(-0.42, 0.42), high = b + this.between(-0.35, 0.35), flat = Math.min(0.9, Math.hypot(across, high)) / Math.max(0.01, Math.hypot(across, high));
      this.rose(new THREE.Vector3(x, y, z).addScaledVector(RIGHT, across * flat * r).addScaledVector(up, high * flat * r).addScaledVector(AWAY, -Math.sqrt(1 - Math.min(0.81, (across * flat) ** 2 + (high * flat) ** 2)) * r), this.between(0.2, 0.36), i ? color : this.pick(ROSES));
    }
  }
  /** A bending shoot that ends in a point, with thorns of uneven sizes and a few leaves. */
  shoot(points: readonly THREE.Vector3[], wide: number, leaves: number, tip = 0.25) {
    const curve = new THREE.CatmullRomCurve3([...points], false, 'centripetal'), long = curve.getLength(), rows = Math.max(6, Math.round(long * 9)), sides = 5, tube = new THREE.TubeGeometry(curve, rows, 1, sides), at = tube.getAttribute('position'), middle = new THREE.Vector3(), out = new THREE.Vector3(), way = new THREE.Vector3();
    const thick = (t: number) => wide * (1 + (tip - 1) * t) * (1 + 0.14 * Math.sin(t * 19 + long * 7));
    for (let row = 0; row <= rows; row++) {
      curve.getPointAt(row / rows, middle);
      for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) { out.fromBufferAttribute(at, i).sub(middle).multiplyScalar(thick(row / rows)).add(middle); at.setXYZ(i, out.x, out.y, out.z); }
    }
    this.solid(tube, CANE, true);
    const count = Math.round(long * 5.5);
    for (let i = 0; i < count; i++) {
      const t = 0.14 + 0.82 * (i + 0.1 + this.random() * 0.8) / count, big = 0.06 + this.random() ** 1.6 * 0.13, a = i * 2.4 + this.between(-0.6, 0.6);
      curve.getPointAt(t, middle); curve.getTangentAt(t, way);
      out.copy(RIGHT).multiplyScalar(Math.cos(a)).addScaledVector(UP, 0.2 + Math.abs(Math.sin(a))).addScaledVector(NEAR, 0.25); out.addScaledVector(way, -out.dot(way)).normalize();
      middle.addScaledVector(out, thick(t) * 0.6);
      this.solid(new THREE.ConeGeometry(0.014 + big * 0.14, big, 5).translate(0, big / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out.addScaledVector(way, this.between(0.1, 0.8)).normalize())).translate(middle.x, middle.y, middle.z), THORN, false);
    }
    for (let i = 0; i < leaves; i++) this.card(curve.getPointAt(this.between(0.3, 0.97)), 'leaves', this.between(0.17, 0.32), LEAVES[1 + Math.floor(this.random() * 2)]!, 0.05);
    return curve;
  }
  /** Leaves and roses all along a line. */
  dress(curve: THREE.Curve<THREE.Vector3>, tufts: number, roses: number) {
    const near = (t: number, by: number) => curve.getPointAt(t).add(new THREE.Vector3(this.between(-by, by), this.between(-by, by), this.between(-by, by)));
    for (let i = 0; i < tufts; i++) {
      const t = (i + this.random()) / tufts, full = 0.55 + 0.45 * Math.sin(t * 13 + 1); // thicker in some places than in others
      for (let n = 0; n < 2 + full * 5; n++) this.card(near(t, 0.07 + full * 0.11), 'leaves', this.between(0.26, 0.42), LEAVES[(n > 2 ? 0 : 2) + Math.floor(this.random() * 2)]!, n * 0.05);
    }
    for (let i = 0; i < roses; i++) this.rose(near((i + this.random()) / roses, 0.13), this.between(0.2, 0.38), this.pick(ROSES));
  }
  /** Fallen petals. */
  petals(count: number, spread: number) {
    for (let i = 0; i < count; i++) { const a = this.between(0, 6.28), r = Math.sqrt(this.random()) * spread, color = new THREE.Color(this.pick(ROSES)); this.leaves.solid(new THREE.CircleGeometry(this.between(0.03, 0.055), 7).scale(1, 0.62, 1).rotateX(-1.57).rotateY(this.between(0, 6)).translate(Math.cos(a) * r, 0.02, Math.sin(a) * r), CORE, () => color); }
  }
  build(): Shape {
    const at = this.casts.flatMap(g => [...(g.index ? g.toNonIndexed() : g).getAttribute('position').array]);
    return { leaves: this.leaves.build(), dark: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)) };
  }
}
interface Shape { leaves: THREE.BufferGeometry; dark: THREE.BufferGeometry }

/** The clumps of leaves of each bush, across the screen, up, toward you, and how big. None is round and even: some are tall, some lean, some lie low. */
const BUSHES: readonly { blobs: readonly (readonly [...Three, number])[]; roses: readonly number[] }[] = [
  { blobs: [[0, 0.36, 0, 0.48], [0.44, 0.24, 0.12, 0.33], [-0.4, 0.2, -0.06, 0.32]], roses: [3] },
  { blobs: [[0, 0.34, 0, 0.42], [0.08, 0.84, -0.05, 0.36], [-0.36, 0.2, 0.18, 0.3]], roses: [0, 4] },
  { blobs: [[0, 0.2, 0, 0.36], [0.5, 0.18, -0.12, 0.3], [-0.5, 0.16, 0.14, 0.28], [0.1, 0.16, 0.4, 0.26]], roses: [0, 2] },
  { blobs: [[-0.22, 0.3, 0.08, 0.42], [0.2, 0.6, -0.08, 0.36], [0.56, 0.84, -0.14, 0.23]], roses: [2, 0, 1] },
  { blobs: [[-0.34, 0.5, 0.06, 0.38], [0.34, 0.3, -0.06, 0.4], [0.4, 0.66, -0.12, 0.22]], roses: [] },
  { blobs: [[0, 0.18, 0, 0.32], [0.26, 0.3, 0.08, 0.22]], roses: [1] },
  { blobs: [[0, 0.42, 0, 0.47], [-0.5, 0.28, 0.16, 0.36], [0.32, 0.8, -0.1, 0.3], [0.46, 0.18, 0.3, 0.27]], roses: [0, 3, 2] },
  { blobs: [[0.1, 0.4, 0, 0.43], [-0.34, 0.66, -0.1, 0.27], [-0.42, 0.2, 0.22, 0.31]], roses: [] },
];
/** Shoots, the same way. No two bend alike: some stand up, some whip about, trail along the ground, kink or hook over. The second line of one is a branch. */
const SHOOTS: readonly { lines: readonly (readonly Three[])[]; rose: boolean }[] = [
  { lines: [[[0, 0.3, 0], [0.07, 0.85, 0], [0.24, 1.3, 0], [0.48, 1.68, 0.05]]], rose: false },
  { lines: [[[0, 0.3, 0], [-0.2, 0.78, 0.05], [0.02, 1.12, 0], [-0.1, 1.42, 0], [-0.4, 1.56, 0]]], rose: true },
  { lines: [[[0, 0.45, 0.1], [-0.42, 0.8, 0.22], [-0.85, 0.62, 0.36], [-1.12, 0.3, 0.42], [-1.42, 0.38, 0.4]]], rose: false },
  { lines: [[[0, 0.3, 0], [0.3, 0.72, 0], [0.2, 1, 0.05], [0.56, 1.14, 0], [0.52, 1.42, 0]]], rose: false },
  { lines: [[[0, 0.3, 0], [0.04, 0.95, 0], [0.3, 1.28, 0], [0.62, 1.2, 0.05], [0.7, 0.98, 0.05]]], rose: true },
  { lines: [[[-0.1, 0.5, 0], [0.36, 0.86, 0.05], [0.9, 0.9, 0.1], [1.4, 1.12, 0.05]], [[0.6, 0.9, 0.06], [0.86, 1.14, 0], [0.88, 1.36, 0]]], rose: false },
  { lines: [[[0, 0.35, 0], [-0.1, 0.8, 0], [-0.4, 1.06, 0]]], rose: false },
  { lines: [[[0, 0.3, 0], [-0.18, 0.96, 0], [-0.46, 1.22, 0], [-0.62, 1.52, 0]], [[-0.3, 1.08, 0], [-0.68, 1.06, 0.08], [-0.92, 0.84, 0.1]]], rose: false },
  { lines: [[[0, 0.35, 0.1], [0.38, 0.62, 0.25], [0.62, 0.48, 0.38], [1, 0.6, 0.42], [1.2, 0.86, 0.4]]], rose: true },
];
const growBush = ({ blobs, roses }: (typeof BUSHES)[number], i: number) => {
  const g = new Grower(400 + i), solid = blobs.map(([a, b, c, r]): Blob => { const p = seen([a, b, c]); return [p.x, p.y, p.z, r]; });
  g.bush(solid);
  roses.forEach((count, n) => { if (count) g.roses(solid[n]!, count); });
  return g.build();
};
const growShoot = ({ lines, rose }: (typeof SHOOTS)[number], i: number) => {
  const g = new Grower(500 + i), curves = lines.map((line, n) => g.shoot(line.map(seen), n ? 0.026 : 0.036, n ? 1 : 2 + (i % 3)));
  if (rose) g.rose(curves[0]!.getPointAt(1), 0.27, ROSES[i % 4]!);
  return g.build();
};
/** What grows over the path once it is open. `side` goes from its middle to one end. */
function growArch(side: THREE.Vector3, seed: number) {
  const g = new Grower(seed), over = (x: number, up: number, off = 0) => side.clone().multiplyScalar(x).add(new THREE.Vector3(-side.z, 0, side.x).normalize().multiplyScalar(off)).setY(up);
  for (const [n, high] of [2.3, 2.5, 2.12].entries()) {
    const line = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8, lean = 0.12 * Math.sin(a); return over(-Math.cos(a) + lean, Math.max(-0.05, Math.sin(a) ** 0.72 * high + (i % 8 ? g.between(-0.12, 0.12) : 0)), (n - 1) * 0.12 + g.between(-0.1, 0.1)); });
    const curve = g.shoot(line, 0.055, 0, 0.7);
    if (!n) g.dress(curve, 24, 13);
  }
  // Loose ends that stick out of it.
  for (const [x, up, dx, dy] of [[-0.8, 1.5, -0.32, 0.5], [-0.25, 2.3, 0.06, 0.52], [0.5, 2.1, 0.34, 0.38], [0.92, 1.2, 0.3, 0.16]] as const) g.shoot([over(x, up), over(x + dx * 0.4, up + dy * 0.75, 0.1), over(x + dx, up + dy, 0.05)], 0.03, 2);
  for (const [x, r, tall] of [[-1, 0.4, 0.34], [-1.08, 0.3, 0.78], [1.02, 0.34, 0.24], [0.94, 0.24, 0.52]] as const) { const p = over(x, tall); g.bush([[p.x, p.y, p.z, r]]); }
  g.petals(26, 1.3);
  return g.build();
}

/** Copies of one shape, each at a place and size of its own. */
class Copies {
  readonly leaves: THREE.InstancedMesh;
  private readonly dark: THREE.InstancedMesh;
  constructor(private readonly shape: Shape, group: THREE.Group, room: number) {
    this.leaves = new THREE.InstancedMesh(shape.leaves, UNPAINTED, room); this.leaves.renderOrder = -2; // as the forest's own
    this.dark = new THREE.InstancedMesh(shape.dark, shadow, room); this.dark.instanceMatrix = this.leaves.instanceMatrix;
    shape.dark.computeBoundingSphere();
    group.add(this.leaves, this.dark);
    this.place([]);
  }
  place(places: readonly THREE.Matrix4[]) {
    const { leaves, dark } = this, count = Math.min(places.length, leaves.instanceMatrix.count), box = new THREE.Box3(), { center, radius } = this.shape.dark.boundingSphere!;
    for (let i = 0; i < count; i++) { leaves.setMatrixAt(i, places[i]!); box.expandByPoint(SPOT.copy(center).applyMatrix4(places[i]!)); }
    leaves.instanceMatrix.needsUpdate = true;
    for (const mesh of [leaves, dark]) { mesh.count = count; mesh.visible = count > 0; }
    // With room for its shadow.
    leaves.boundingSphere = dark.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); leaves.boundingSphere.radius += radius * 1.4 + 2.5;
  }
}
const UNPAINTED = new THREE.MeshBasicMaterial({ visible: false }), SPOT = new THREE.Vector3();

// ---- where they stand ----
type Bush = Spot & { id: number; kind: string; state: ThingState };
type Things = { land: { map: { scenery: readonly Scenery[] }; things: ReadonlyMap<number, Bush> } };
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The lines on which bushes stand side by side. Each stretch that opens is a line of its own. A trunk doesn't end one, but what people built does. */
function lines(bushes: readonly Bush[], trunks: readonly (Spot & { r: number })[]): Spot[][] {
  const found: Bush[][] = [];
  for (const bush of bushes) {
    const last = found.at(-1), before = last?.at(-1), gap = before ? far(before, bush) : 99;
    const passes = gap < 1.35 || (gap < 2.8 && trunks.some(t => far(t, { x: (before!.x + bush.x) / 2, z: (before!.z + bush.z) / 2 }) < 1.1));
    if (last && before!.state.gate === bush.state.gate && passes) last.push(bush); else found.push([bush]);
  }
  return found.map(list => {
    if (list.length < 2) return list;
    const curve = new THREE.CatmullRomCurve3(list.map(({ x, z }) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    let line: Spot[] = curve.getSpacedPoints(Math.max(2, Math.round(curve.getLength() / 0.3)));
    // Nothing grows through a trunk, so the line bends around it.
    for (let round = 0; round < 30; round++) {
      line = line.map((p, i) => { const a = line[i - 1], b = line[i + 1]; return a && b ? { x: p.x * 0.7 + (a.x + b.x) * 0.15, z: p.z * 0.7 + (a.z + b.z) * 0.15 } : p; });
      for (const p of line) for (const t of trunks) { const d = far(p, t) || 0.01, need = t.r + 0.45; if (d < need) { p.x += (p.x - t.x) / d * (need - d); p.z += (p.z - t.z) / d * (need - d); } }
    }
    return line;
  });
}
interface Stand { bush: Bush; x: number; z: number; look: number; size: number; shoots: { look: number; x: number; z: number; size: number }[] }
/** Bushes of uneven size and spacing along those lines, the same for everyone. Each belongs to the bramble nearest to it, and opens with it. */
function stands(game: Things): Stand[] {
  const bushes = [...game.land.things.values()].filter(t => t.kind === 'bramble').sort((a, b) => a.id - b.id), found: Stand[] = [];
  const trunks = game.land.map.scenery.filter(s => s.kind === 'oak' && bushes.some(b => far(b, s) < 3)).flatMap(s => trunkCovers(s, stanceOf(s)));
  const solid = [...trunks, ...GARDENS.map(g => ({ x: g.x, z: g.z, r: reachOf(g) + 0.25 }))];
  let before = -1, shot = -1;
  for (const line of lines(bushes, trunks)) {
    const random = seeded(Math.round(line[0]!.x * 97 + line[0]!.z * 389)), start = random() * 9, last = line.length - 1;
    const add = (p: Spot, size: number, shoots: number) => {
      let look = Math.floor(random() * BUSHES.length), { x, z } = p;
      if (look === before) look = (look + 1) % BUSHES.length;
      before = look;
      // Not into a trunk or a garden's fence.
      for (let round = 0; round < 6; round++) for (const { blobs } of [BUSHES[look]!]) for (const [across, , near, r] of blobs) for (const t of solid) {
        const dx = x + (RIGHT.x * across + NEAR.x * near) * size - t.x, dz = z + (RIGHT.z * across + NEAR.z * near) * size - t.z, d = Math.hypot(dx, dz) || 0.01, need = t.r + r * size * 0.8 - d;
        if (need > 0) { x += dx / d * need; z += dz / d * need; }
      }
      found.push({
        bush: bushes.reduce((a, b) => (far(b, p) < far(a, p) ? b : a)), x, z, look, size,
        shoots: Array.from({ length: shoots }, () => { shot = (shot + 1 + Math.floor(random() * (SHOOTS.length - 2))) % SHOOTS.length; return { look: shot, x: x + (random() - 0.5) * 0.5 * size, z: z + (random() - 0.5) * 0.5 * size, size: 0.75 + random() * 0.45 + size * 0.15 }; }),
      });
    };
    for (let at = 0; ;) {
      const i = Math.min(last, Math.floor(at / 0.3)), p = line[i]!, a = line[Math.max(0, i - 1)]!, b = line[Math.min(last, i + 1)]!, long = far(a, b) || 1, across = { x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
      const beside = (by: number) => ({ x: p.x + across.x * by, z: p.z + across.z * by });
      // High and low stretches follow each other, and every bush differs from the next in size and in how far it stands out of line.
      const swell = 0.5 + 0.5 * Math.sin(at * 1.15 + start) * Math.sin(at * 0.47 + start * 2), size = 0.62 + swell * 0.42 + random() ** 1.5 * 0.42, off = (random() < 0.5 ? -1 : 1) * (0.06 + random() * 0.3);
      add(beside(off), size, random() < 0.22 ? 0 : random() < 0.62 ? 1 : 2);
      // A smaller one on the other side fills the bay that this leaves.
      if (Math.abs(off) > 0.2 || random() < 0.25) add(beside(-Math.sign(off) * (0.2 + random() * 0.28)), 0.45 + random() * 0.3, random() < 0.3 ? 1 : 0);
      if (at >= last * 0.3 - 0.3) break;
      at = Math.min(last * 0.3, at + 0.32 + size * 0.38 + random() * 0.18);
    }
  }
  return found;
}

/** From 0 to 1, a little past it and back. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
export function gates(game: Things): Scene {
  const group = new THREE.Group(), bushes = BUSHES.map((b, i) => new Copies(growBush(b, i), group, 90)), shoots = SHOOTS.map((s, i) => new Copies(growShoot(s, i), group, 70));
  const arches = GARDENS.flatMap(({ id }, i) => {
    const [a, b] = trailFrom(id);
    if (!a || !b) return [];
    const long = far(a, b), side = new THREE.Vector3(-(b.z - a.z) / long, 0, (b.x - a.x) / long).multiplyScalar(1.66);
    return [{ id, at: a, copies: new Copies(growArch(side, 600 + i), group, 1) }];
  });
  /** When each open one began to duck away. */
  let openedAt = new Map<number, number>(), closed = new Set<number>(), planted: Stand[] = [], key = '', still = false;
  return {
    group, leafy: [...bushes, ...shoots, ...arches.map(a => a.copies)].map(c => c.leaves),
    welcome() { openedAt = new Map(); closed = new Set(); still = false; },
    frame(now) {
      let order = 0, moving = false, open = '', count = 0;
      const gone = new Map<string, number>();
      for (const { id, kind, state } of game.land.things.values()) {
        if (kind !== 'bramble') continue;
        count++;
        if (!state.gate) continue;
        if (!state.open) { closed.add(id); openedAt.delete(id); continue; }
        if (closed.delete(id)) openedAt.set(id, now + order++ * EACH_MS);
        const since = now - (openedAt.get(id) ?? -1e9), gate = String(state.gate);
        gone.set(gate, Math.max(gone.get(gate) ?? 0, since));
        if (since < ARCH_WAIT + ARCH_MS + DUCK_MS) moving = true;
        open += `${id},`;
      }
      const now_ = `${count} ${open}`;
      if (now_ === key && still && !moving) return; // nothing to move, which is nearly always
      if (count !== Number(key.split(' ')[0])) planted = stands(game);
      key = now_; still = !moving;

      const leafy: THREE.Matrix4[][] = bushes.map(() => []), thorny: THREE.Matrix4[][] = shoots.map(() => []);
      const put = (x: number, y: number, z: number, size: number) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z);
      for (const { bush, x, z, look, size, shoots: own } of planted) {
        const t = bush.state.gate && game.land.things.get(bush.id)?.state.open ? (now - (openedAt.get(bush.id) ?? -1e9)) / DUCK_MS : 0;
        if (t >= 1) continue;
        // A shiver first, and then down into the ground.
        const down = Math.max(0, t - 0.25) / 0.75, left = Math.max(0.001, 1 - down * down), shiver = t > 0 ? Math.sin(now / 24) * 0.05 * left : 0;
        leafy[look]!.push(put(x + RIGHT.x * shiver, -0.5 * (1 - left), z + RIGHT.z * shiver, size * (0.3 + left * 0.7)));
        for (const s of own) thorny[s.look]!.push(put(s.x + RIGHT.x * shiver * 1.6, -0.9 * (1 - left), s.z + RIGHT.z * shiver * 1.6, s.size * (0.3 + left * 0.7)));
      }
      bushes.forEach((b, i) => b.place(leafy[i]!)); shoots.forEach((s, i) => s.place(thorny[i]!));
      for (const { id, at, copies } of arches) { const grown = pop(((gone.get(id) ?? 0) - ARCH_WAIT) / ARCH_MS); copies.place(grown > 0 ? [put(at.x, 0, at.z, grown)] : []); }
    },
  };
}
/** Drawn above instead, because the hedge runs on from one bramble to the next. */
export const brambleShape: ThingShape = { look: () => null, draw: () => ({}) };
