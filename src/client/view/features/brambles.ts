// The great briar along the path to the gardens in the forest: thick thorny canes with a few flowers. What stands across the path ducks away when it opens.
import * as THREE from 'three';
import { trailFrom, type Spot } from '../../../rules/features/grove';
import { GARDENS, reachOf } from '../../../rules/features/puzzle-board';
import { seeded, type Scenery } from '../../../rules/map';
import type { ThingState } from '../../../rules/things';
import { stanceOf, trunkCovers } from '../forest/trunks';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { bare, join, leaf, part, put } from '../shapes';
import type { Scene, ThingShape } from './scene';

const { roses, golds } = COLORS, CANES = [0x7a5594, 0x6d4d86, 0x5d4078], THORN = 0xe3b3b4, LEAVES = [0x2f7a66, 0x27695e, 0x3a8a68];
const DUCK_MS = 850, EACH_MS = 90, CURL_MS = 1100, CURL_WAIT = 700;
const FACING_YOU = 0.733; // turned so that a curl or a flower shows its face to the camera
type Three = readonly [x: number, y: number, z: number];
const vec = ([x, y, z]: Three) => new THREE.Vector3(x, y, z), UP = new THREE.Vector3(0, 1, 0);

// ---- its shapes ----
/** A bending cane that narrows from `wide` to `tip`, with thorns of uneven sizes that lean along it. */
function cane(points: readonly THREE.Vector3[], wide: number, tip: number, color: number, thorns: number, random: () => number): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3([...points], false, 'centripetal'), rows = Math.max(8, Math.round(curve.getLength() * 7)), sides = 6, tube = new THREE.TubeGeometry(curve, rows, 1, sides), at = tube.getAttribute('position'), middle = new THREE.Vector3(), way = new THREE.Vector3(), out = new THREE.Vector3();
  // It ends in a point, and so does the other end unless that is in the ground.
  const rooted = points[0]!.y < 0;
  const thick = (t: number) => (wide + (tip - wide) * t) * (1 + 0.12 * Math.sin(t * 17 + wide * 90)) * Math.min(1, 0.04 + (1 - t) * 7, rooted ? 1 : 0.04 + t * 7);
  for (let row = 0; row <= rows; row++) {
    curve.getPointAt(row / rows, middle);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) { out.fromBufferAttribute(at, i).sub(middle).multiplyScalar(thick(row / rows)).add(middle); at.setXYZ(i, out.x, out.y, out.z); }
  }
  const parts = [part(tube, color)];
  for (let i = 0; i < thorns; i++) {
    const t = 0.06 + 0.88 * (i + 0.2 + random() * 0.6) / thorns, long = 0.11 + random() ** 1.5 * 0.2, turn = i * 2.4 + random();
    curve.getPointAt(t, middle); curve.getTangentAt(t, way);
    out.set(Math.cos(turn), 0.3 + Math.abs(Math.sin(turn)), Math.sin(turn * 1.7)); out.addScaledVector(way, -out.dot(way)).normalize();
    middle.addScaledVector(out, thick(t) * 0.7);
    const thorn = new THREE.ConeGeometry(0.024 + long * 0.11, long, 5, 1, true).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out.addScaledVector(way, 0.2 + random() * 0.5).normalize()));
    parts.push(part(thorn, THORN, middle.x, middle.y, middle.z));
  }
  return parts;
}
/** A few broad leaves that grow from one spot. */
const tuft = (x: number, z: number, long: number, random: () => number) => Array.from({ length: 5 }, (_, i) => part(put(leaf(long * (0.7 + random() * 0.4), long * 0.5, 0.35), [x, -0.02, z], [0.25 + random() * 0.6, i * 1.257 + random(), 0]), LEAVES[Math.floor(random() * 3)]!));

/** The canes of each clump, along x, which is the way the hedge runs. No two are bent the same way: some lean, some creep, some stick out. Thickness comes last. */
const CLUMPS: readonly { canes: readonly { by: readonly Three[]; wide: number }[]; tufts: readonly Three[] }[] = [
  { canes: [{ by: [[-0.7, -0.05, 0.1], [-0.55, 0.5, 0.05], [-0.15, 1.05, -0.1], [0.35, 1.2, -0.05], [0.72, 0.98, 0.1]], wide: 0.1 }, { by: [[0.75, -0.05, -0.15], [0.35, 0.3, 0.1], [-0.15, 0.36, 0.22], [-0.6, 0.62, 0]], wide: 0.085 }, { by: [[-0.1, -0.05, -0.2], [0, 0.5, -0.24], [0.25, 0.72, -0.2]], wide: 0.06 }], tufts: [[-0.4, 0.45, 0.3], [0.35, 0.34, 0.28]] },
  { canes: [{ by: [[-0.85, 0.1, 0.15], [-0.4, 0.34, -0.1], [0.05, 0.16, 0.12], [0.45, 0.4, 0.05], [0.9, 0.2, -0.1]], wide: 0.11 }, { by: [[0.4, -0.05, 0.05], [0.2, 0.52, 0], [-0.2, 0.7, 0.08], [-0.62, 0.52, 0.12]], wide: 0.075 }], tufts: [[-0.1, 0.4, 0.3], [0.6, 0.2, 0.22]] },
  { canes: [{ by: [[0.2, -0.05, 0], [0.05, 0.5, 0.1], [0.24, 0.95, 0], [0.02, 1.42, -0.12]], wide: 0.1 }, { by: [[-0.8, 0.05, -0.05], [-0.3, 0.55, 0.12], [0.2, 0.42, 0.2], [0.55, 0.75, 0.05], [0.9, 0.7, -0.05]], wide: 0.09 }, { by: [[-0.35, -0.05, 0.1], [-0.55, 0.42, 0.14], [-0.42, 0.85, 0.05]], wide: 0.055 }], tufts: [[0.45, 0.36, 0.3]] },
  { canes: [{ by: [[0.7, -0.05, 0.12], [0.66, 0.55, 0], [0.3, 0.92, -0.1], [-0.1, 0.66, -0.05], [-0.5, 0.78, 0.1], [-0.82, 0.5, 0.12]], wide: 0.105 }, { by: [[-0.75, 0, -0.12], [-0.25, 0.22, -0.2], [0.3, 0.3, 0], [0.85, 0.12, 0.05]], wide: 0.09 }], tufts: [[-0.5, 0.42, 0.32], [0.05, 0.42, 0.24]] },
  { canes: [{ by: [[-0.6, -0.05, 0], [-0.15, 0.42, 0.14], [0.3, 0.5, 0], [0.62, 0.26, -0.12], [0.85, 0.3, 0]], wide: 0.1 }, { by: [[0.1, -0.05, -0.12], [-0.12, 0.38, -0.1], [-0.45, 0.55, 0]], wide: 0.06 }], tufts: [[0.1, 0.38, 0.34], [-0.55, 0.3, 0.26], [0.6, 0.3, 0.22]] },
  { canes: [{ by: [[-0.45, -0.05, -0.1], [-0.62, 0.62, 0], [-0.3, 1.1, 0.12], [0.16, 0.98, 0.16], [0.24, 0.6, 0.05], [0.55, 0.36, -0.08], [0.9, 0.42, -0.05]], wide: 0.11 }, { by: [[0.5, -0.05, 0.1], [0.62, 0.6, 0.05], [0.95, 0.95, 0]], wide: 0.07 }, { by: [[-0.9, 0.16, 0.1], [-0.4, 0.2, 0.22], [0.1, 0.32, 0.05]], wide: 0.08 }], tufts: [[0.2, 0.42, 0.32]] },
  { canes: [{ by: [[-0.9, 0.2, 0], [-0.45, 0.12, 0.18], [0, 0.42, 0.1], [0.3, 0.8, -0.05], [0.75, 0.9, -0.12]], wide: 0.1 }, { by: [[0.7, -0.05, 0.1], [0.25, 0.26, 0.16], [-0.25, 0.62, 0], [-0.42, 0.98, -0.1]], wide: 0.085 }], tufts: [[-0.35, 0.42, 0.3], [0.5, 0.34, 0.26]] },
];
/** A clump and the tips of its canes, where flowers can sit. */
function clump(which: number) {
  const random = seeded(which * 31 + 5), { canes, tufts } = CLUMPS[which]!;
  return {
    shape: join([...canes.flatMap(({ by, wide }, i) => cane(by.map(vec), wide, wide * 0.42, CANES[(which + i) % 3]!, Math.round(by.length * 1.7), random)), ...tufts.flatMap(([x, z, long]) => tuft(x, z, long, random))]),
    tips: canes.map(({ by }) => vec(by.at(-1)!)).concat(vec(canes[0]!.by[2]!)),
  };
}
/** An open flower of five petals that faces +z, a little upward. */
const bloom = (color: number) => join([...Array.from({ length: 5 }, (_, i) => part(put(new THREE.SphereGeometry(1, 9, 6), [Math.sin(i * 1.2566) * 0.1, Math.cos(i * 1.2566) * 0.1, i * 0.004], [0, 0, 0], [0.088, 0.088, 0.03]), color)), bare(part(put(new THREE.SphereGeometry(0.045, 9, 6), [0, 0, 0.04], [0, 0, 0], [1, 1, 0.6]), golds[1]))].map(p => p.rotateX(-0.6)));
/** What the briar leaves beside the open path: a cane that has rolled itself up. `side` is the way it rolls. */
function curl(side: number) {
  const random = seeded(77 + side), points = [[0.42, -0.05], [0.5, 0.45]].map(([x, y]) => new THREE.Vector3(x! * side, y!, 0));
  for (let i = 0; i <= 18; i++) { const t = i / 18, a = t * 12.4, r = 0.5 * (1 - t * 0.85) * (1 + 0.05 * Math.sin(i * 2.3)); points.push(new THREE.Vector3(Math.cos(a) * r * side, 1 + Math.sin(a) * r, t * 0.12)); }
  return join([...cane(points, 0.115, 0.04, CANES[1]!, 13, random), ...cane([[0.35, -0.05, 0.2], [0.05, 0.3, 0.3], [-0.3, 0.42, 0.25], [-0.42, 0.68, 0.18]].map(([x, y, z]) => new THREE.Vector3(x! * side, y!, z!)), 0.075, 0.03, CANES[0]!, 6, random), ...tuft(0.1 * side, 0.32, 0.42, random), ...tuft(-0.35 * side, 0.1, 0.3, random)]);
}

// ---- where they stand ----
type Bush = Spot & { id: number; kind: string; state: ThingState };
type Things = { land: { map: { scenery: readonly Scenery[] }; things: ReadonlyMap<number, Bush> } };
interface Stand { bush: Bush; x: number; z: number; look: number; turn: number; wide: number; tall: number; flowers: { at: THREE.Vector3; color: number; size: number }[] }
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
/** Clumps of uneven size and spacing along those lines, the same for everyone. Each belongs to the bush nearest to it, and opens with it. */
function stands(game: Things, tips: readonly THREE.Vector3[][]): Stand[] {
  const bushes = [...game.land.things.values()].filter(t => t.kind === 'bramble').sort((a, b) => a.id - b.id), found: Stand[] = [];
  const trunks = game.land.map.scenery.filter(s => s.kind === 'oak' && bushes.some(b => far(b, s) < 3)).flatMap(s => trunkCovers(s, stanceOf(s)));
  const middle = bushes.reduce((sum, b) => ({ x: sum.x + b.x / bushes.length, z: sum.z + b.z / bushes.length }), { x: 0, z: 0 });
  const solid = [...trunks, ...GARDENS.map(g => ({ x: g.x, z: g.z, r: reachOf(g) + 0.25 }))];
  /** Moves a clump until none of its canes touch a trunk or a garden's fence. */
  const clear = (stand: Stand) => {
    const cos = Math.cos(stand.turn) * stand.wide, sin = Math.sin(stand.turn) * stand.wide;
    for (let round = 0; round < 6; round++) for (const { by } of CLUMPS[stand.look]!.canes) for (const [px, , pz] of by) for (const t of solid) {
      const dx = stand.x + px * cos + pz * sin - t.x, dz = stand.z - px * sin + pz * cos - t.z, d = Math.hypot(dx, dz) || 0.01, need = t.r + 0.12 - d;
      if (need > 0) { stand.x += dx / d * need; stand.z += dz / d * need; }
    }
    return stand;
  };
  let before = -1;
  for (const line of lines(bushes, trunks)) {
    const random = seeded(Math.round(line[0]!.x * 97 + line[0]!.z * 389)), start = random() * 9, last = line.length - 1;
    let at = 0;
    for (;;) {
      const i = Math.min(last, Math.floor(at / 0.3)), p = line[i]!, a = line[Math.max(0, i - 1)]!, b = line[Math.min(last, i + 1)]!, long = far(a, b) || 1, way = { x: (b.x - a.x) / long, z: (b.z - a.z) / long };
      // Tall thickets and low stretches follow each other, and every clump differs a little from the next.
      const swell = 0.5 + 0.5 * Math.sin(at * 1.15 + start) * Math.sin(at * 0.47 + start * 2), size = 0.52 + swell * 0.72 + random() ** 2 * 0.36, bush = bushes.reduce((x, y) => (far(y, p) < far(x, p) ? y : x));
      let look = Math.floor(random() * CLUMPS.length);
      if (look === before) look = (look + 1) % CLUMPS.length;
      before = look;
      const close = trunks.some(t => far(t, p) < t.r + 0.9), off = close ? 0 : (random() - 0.5) * 0.44, turn = Math.atan2(-way.z, way.x) + (random() - 0.5) * (close ? 0.25 : 0.9) + (random() < 0.5 ? Math.PI : 0);
      const stand: Stand = { bush, x: p.x - way.z * off, z: p.z + way.x * off, look, turn, wide: 0.72 + size * 0.36, tall: size, flowers: [] };
      if (random() < 0.55) for (const [n, tip] of tips[look]!.entries()) if (n === 0 || random() < 0.3) stand.flowers.push({ at: tip, color: Math.floor(random() * 3), size: 0.75 + random() * 0.6 });
      found.push(clear(stand));
      // Here and there it grows deeper, with another clump on the side away from the path.
      if (!close && !bush.state.gate && swell > 0.5 && random() < 0.6) {
        const side = -way.z * (p.x - middle.x) + way.x * (p.z - middle.z) > 0 ? 1 : -1, back = side * (0.42 + random() * 0.3), less = size * (0.55 + random() * 0.4);
        found.push(clear({ bush, x: p.x - way.z * back, z: p.z + way.x * back, look: (look + 2 + Math.floor(random() * 3)) % CLUMPS.length, turn: turn + (random() - 0.5) * 1.6, wide: 0.6 + less * 0.36, tall: less, flowers: [] }));
      }
      if (at >= last * 0.3 - 0.35) break;
      at = Math.min(last * 0.3, at + 0.5 + size * 0.32 + random() * 0.2);
    }
  }
  return found;
}

/** From 0 to 1, a little past it and back. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
export function gates(game: Things): Scene {
  const clumps = CLUMPS.map((_, i) => clump(i)), group = new THREE.Group(), batches = clumps.map(c => new Batch(c.shape)), blooms = [roses[2], roses[3], roses[4]].map(c => new Batch(bloom(c))), curls = [1, -1].map(side => new Batch(curl(side)));
  /** When each open one began to duck away. */
  let openedAt = new Map<number, number>(), closed = new Set<number>(), planted: Stand[] = [], key = '', still = false;
  group.add(...[...batches, ...blooms, ...curls].map(b => b.group));
  const toFlower = new THREE.Vector3();
  return {
    group,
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
        if (since < CURL_WAIT + CURL_MS + DUCK_MS) moving = true;
        open += `${id},`;
      }
      const now_ = `${count} ${open}`;
      if (now_ === key && still && !moving) return; // nothing to move, which is nearly always
      if (count !== Number(key.split(' ')[0])) planted = stands(game, clumps.map(c => c.tips));
      key = now_; still = !moving;

      const places: THREE.Matrix4[][] = batches.map(() => []), flowers: THREE.Matrix4[][] = blooms.map(() => []);
      for (const { bush, x, z, look, turn, wide, tall, flowers: own } of planted) {
        const t = bush.state.gate && game.land.things.get(bush.id)?.state.open ? (now - (openedAt.get(bush.id) ?? -1e9)) / DUCK_MS : 0;
        if (t >= 1) continue;
        // A shiver first, and then down into the ground.
        const down = Math.max(0, t - 0.25) / 0.75, left = 1 - down * down, shiver = t > 0 ? Math.sin(now / 24) * 0.09 * left : 0, narrow = 0.4 + left * 0.6;
        const place = new THREE.Matrix4().makeRotationY(turn + down * 1.4 + shiver).scale(new THREE.Vector3(wide * narrow, Math.max(0.001, tall * left), wide * narrow)).setPosition(x, 0, z);
        places[look]!.push(place);
        for (const { at, color, size } of own) { toFlower.copy(at).applyMatrix4(place); flowers[color]!.push(new THREE.Matrix4().makeRotationY(FACING_YOU).scale(new THREE.Vector3().setScalar(Math.max(0.001, size * left))).setPosition(toFlower.x + 0.06, toFlower.y + 0.03, toFlower.z + 0.07)); }
      }
      const rolled: THREE.Matrix4[][] = curls.map(() => []);
      for (const [gate, since] of gone) {
        const [a, b] = trailFrom(gate), grown = pop((since - CURL_WAIT) / CURL_MS);
        if (!a || !b || grown <= 0) continue;
        const long = far(a, b), side = { x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
        [1, -1].forEach((s, i) => {
          const x = a.x + side.x * s * 1.78, z = a.z + side.z * s * 1.78, size = grown * (i ? 0.88 : 1.04);
          // It rolls away from the path, as you see it.
          const right = side.x * 0.7431 - side.z * 0.6691 > 0 ? s : -s;
          rolled[right > 0 ? 0 : 1]!.push(new THREE.Matrix4().makeRotationY(FACING_YOU).scale(new THREE.Vector3().setScalar(size)).setPosition(x, 0, z));
          flowers[i]!.push(new THREE.Matrix4().makeRotationY(FACING_YOU).scale(new THREE.Vector3().setScalar(size * 1.7)).setPosition(x + 0.14, size, z + 0.15));
        });
      }
      batches.forEach((b, i) => b.place(places[i]!)); blooms.forEach((b, i) => b.place(flowers[i]!)); curls.forEach((b, i) => b.place(rolled[i]!));
    },
  };
}
/** Drawn above instead, because the canes run on from one bush to the next. */
export const brambleShape: ThingShape = { look: () => null, draw: () => ({}) };
