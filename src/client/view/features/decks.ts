// The boardwalks of a camp, built as one piece (rules/isles-land.ts, `boards`). Lanes that lie side by side become one platform, walks that meet at an angle are cut along the line between them,
// and a walk that reaches a platform ends at its edge, so that no two planks ever lie in the same place. A beam covers each of these seams. Posts and the rail stand only where the water begins.
import * as THREE from 'three';
import { deckMiddle, GROUNDS, type IsleId } from '../../../rules/isles-land';
import { COLORS } from '../palette';
import { block, boulder, part, put } from '../shapes';

type P = readonly [number, number];
type Poly = readonly P[];
const { woods, stones } = COLORS;
/** All in tiles. half: of a walk, from its middle to its edge. gap: between planks. */
const DECK = { half: 1.36, plank: 0.335, gap: 0.035, high: 0.13, thick: 0.09, reach: 1.6, postEvery: 2.1, inset: 0.11 };

/** The part of a shape without dents that lies on the left of the line from a to b, moved by `by` to the left. */
function cutBy(shape: Poly, a: P, b: P, by = 0): Poly {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), side = (p: P) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / long - by, kept: P[] = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]!, s = side(p), t = side(q);
    if (s >= 0) kept.push(p);
    if (s * t < 0) { const k = s / (s - t); kept.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  });
  return kept.length > 2 ? kept : [];
}
/** What is left of a shape outside of another one, in parts that don't lie on each other. */
function without(shape: Poly, other: Poly): Poly[] {
  const parts: Poly[] = [];
  let rest = shape;
  for (let i = 0; i < other.length && rest.length; i++) {
    const a = other[i]!, b = other[(i + 1) % other.length]!, out = cutBy(rest, b, a, DECK.gap);
    if (out.length) parts.push(out);
    rest = cutBy(rest, a, b, -DECK.gap);
  }
  // One that doesn't reach under it stays whole.
  return size(rest) > 0.004 ? parts : [shape];
}
const size = (p: Poly) => Math.abs(p.reduce((sum, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return sum + x * b - a * y; }, 0)) / 2;
const holds = (p: Poly, [x, y]: P) => p.every((a, i) => { const b = p[(i + 1) % p.length]!; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

interface Lane { from: P; to: P; way: P; /** Its edges at both sides of the line from one end to the other. */ low: number; high: number; platform: boolean; shape: Poly; seams: [P, P][]; /** Which of its two ends lie on land, with nothing after them. */ ashore: boolean[]; /** It lies at the foot of stairs. */ landing: boolean; /** For a walk to the foot of stairs: it ends this far up. */ below: number | null }
const spotOn = ({ from, way }: Pick<Lane, 'from' | 'way'>, along: number, side: number): P => [from[0] + way[0] * along - way[1] * side, from[1] + way[1] * along + way[0] * side];
const longOf = ({ from, to }: Lane) => Math.hypot(to[0] - from[0], to[1] - from[1]);

/** The boards right below the last step of stairs, which are square to the screen: a little wider than they are, with planks that run on from them. It lies on the shore, so its right end is open. */
function landingAt([r, u]: P): Lane {
  const half = 1.8, deep = 0.6, top = u - 0.04, from: P = [r - half - 0.45, top - deep], to: P = [r + half, top - deep];
  return { from, to, way: [1, 0], low: -deep, high: deep, platform: true, shape: [], seams: [], ashore: [false, false], landing: true, below: null };
}

/** Which lanes there are, the platforms first. */
function lanesOf(boards: readonly (readonly [number, number, number, number])[], foot?: P): Lane[] {
  const lanes: Lane[] = [];
  for (const [a, b, c, d] of boards) {
    const long = Math.hypot(c - a, d - b), way: P = [(c - a) / long, (d - b) / long];
    // Beside one that is there already, with the same ends: both are one platform.
    const beside = lanes.find(l => Math.abs(l.way[0] * way[1] - l.way[1] * way[0]) < 0.02 && [[a, b], [c, d]].every(([x, y], i) => { const end = i ? longOf(l) : 0; return Math.abs((x! - l.from[0]) * l.way[0] + (y! - l.from[1]) * l.way[1] - end) < 0.3; }) && (() => { const s = (a - l.from[0]) * -l.way[1] + (b - l.from[1]) * l.way[0]; return s < l.high + 1.8 && s > l.low - 1.8; })());
    if (beside) { const s = (a - beside.from[0]) * -beside.way[1] + (b - beside.from[1]) * beside.way[0]; beside.low = Math.min(beside.low, s - DECK.half); beside.high = Math.max(beside.high, s + DECK.half); beside.platform = true; continue; }
    lanes.push({ from: [a, b], to: [c, d], way, low: -DECK.half, high: DECK.half, platform: false, shape: [], seams: [], ashore: [false, false], landing: false, below: null });
  }
  if (foot) for (const l of lanes) if (!l.platform && Math.hypot(l.to[0] - foot[0], l.to[1] - foot[1]) < 4.2) { l.below = foot[1] - 0.04; lanes.push(landingAt(foot)); break; }
  lanes.sort((a, b) => Number(b.platform) - Number(a.platform));
  const plain = (l: Lane, before: number, after: number): Poly => [spotOn(l, -before, l.low), spotOn(l, longOf(l) + after, l.low), spotOn(l, longOf(l) + after, l.high), spotOn(l, -before, l.high)];
  for (const l of lanes) l.shape = plain(l, 0, 0);
  const first = lanes.map(l => l.shape);
  lanes.forEach((l, i) => {
    if (l.platform) return;
    if (l.below !== null) { l.shape = cutBy(plain(l, DECK.reach, 0), [1, l.below], [0, l.below]); return; }
    const cuts: [P, P][] = [], more = [l.from, l.to].map((end, e) => {
      const next = lanes.find((o, k) => k !== i && !o.platform && [o.from, o.to].some(p => Math.hypot(p[0] - end[0], p[1] - end[1]) < 0.3));
      if (next) {
        // Cut along the line that lies in the middle between both.
        const out: P = e ? l.way : [-l.way[0], -l.way[1]], theirs: P = Math.hypot(next.from[0] - end[0], next.from[1] - end[1]) < 0.3 ? next.way : [-next.way[0], -next.way[1]], line: P = [out[0] - theirs[0], out[1] - theirs[1]];
        if (Math.hypot(...line) > 0.02 && Math.hypot(...line) < 1.99) {
          const across: P = [out[0] + theirs[0], out[1] + theirs[1]], n = Math.hypot(...across);
          // `across` is the way of the next one in line with ours. The cut stands square to it.
          cuts.push([end, [end[0] - across[1] / n, end[1] + across[0] / n]]);
          return DECK.reach;
        }
        return 0;
      }
      // On to the platform or the walk that it ends at.
      const on = lanes.some((_, k) => k !== i && [0, 0.5].some(far => holds(first[k]!, [end[0] + (e ? 1 : -1) * l.way[0] * far, end[1] + (e ? 1 : -1) * l.way[1] * far])));
      l.ashore[e] = !on;
      return on ? DECK.reach : 0;
    });
    let shape = plain(l, more[0]!, more[1]!);
    for (const [a, b] of cuts) {
      const cut = cutBy(shape, a, b, DECK.gap / 2);
      shape = cut;
      const ends = cut.filter(p => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0.05);
      if (ends.length > 1) l.seams.push([ends[0]!, ends[1]!]);
    }
    l.shape = shape;
  });
  return lanes;
}

/** All boardwalks of a camp around their middle, where the thing stands. */
export function deck(id: IsleId, /** The foot of the stairs that one of them leads to, right and up. */ foot?: P): THREE.BufferGeometry[] {
  const boards = GROUNDS[id].boards ?? [], lanes = lanesOf(boards, foot), all: THREE.BufferGeometry[] = [], [r0, u0] = deckMiddle(id);
  // Right and up as they lie in the world, see onIsle.
  const world = ([r, u]: P): P => [0.743 * (r - r0) - 0.669 * (u - u0), -0.669 * (r - r0) - 0.743 * (u - u0)];
  const plank = (shape: Poly, color: number) => all.push(part(new THREE.ExtrudeGeometry(new THREE.Shape(shape.map(p => { const [x, z] = world(p); return new THREE.Vector2(x, -z); })), { depth: DECK.thick, bevelEnabled: false }).rotateX(-Math.PI / 2), color, 0, DECK.high - DECK.thick / 2));
  const beam = (a: P, b: P, wide: number, tall: number, y: number, color: number) => { const [x, z] = world(a), [p, q] = world(b); all.push(put(part(block(Math.hypot(p - x, q - z), tall, wide, 0.025), color), [(x + p) / 2, y, (z + q) / 2], [0, -Math.atan2(q - z, p - x), 0])); };
  const posts: P[] = [], post = (p: P) => { if (posts.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 0.75)) return; posts.push(p); const [x, z] = world(p); all.push(part(new THREE.CylinderGeometry(0.1, 0.12, 0.75, 9), woods[1], x, 0.05, z), part(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 9), woods[3], x, 0.43, z)); };
  const seams: [P, P][] = [];
  lanes.forEach((l, i) => {
    const step = DECK.plank + DECK.gap, before = lanes.slice(0, i).map(o => o.shape), rows = Math.ceil((longOf(l) + 2 * DECK.reach) / step), wide = l.high - l.low;
    for (let n = 0; n < rows; n++) {
      const at = -DECK.reach + n * step, from = Math.max(-DECK.reach, at);
      // A platform is too wide for one plank, so there are several one after the other, whose ends don't lie in one line.
      const joints = l.platform && wide > 3 ? [l.low, ...(n % 2 ? [0.36, 0.72] : [0.28, 0.6]).map((k, j) => l.low + wide * (k + 0.03 * Math.sin(n * 1.7 + j))), l.high] : [l.low, l.high];
      for (let j = 0; j + 1 < joints.length; j++) {
        const a = joints[j]! + (j ? DECK.gap / 2 : 0), b = joints[j + 1]! - (j + 2 < joints.length ? DECK.gap / 2 : 0);
        // The last planks on land are of uneven length, as if laid one by one.
        const last = !l.platform && ((l.ashore[0] && at < 1.3) || (l.ashore[1] && at > longOf(l) - 1.6)), a2 = a + (last ? 0.12 * Math.abs(Math.sin(n * 2.3 + i)) : 0), b2 = b - (last ? 0.12 * Math.abs(Math.sin(n * 3.7 + i)) : 0);
        let parts: Poly[] = [[spotOn(l, from, a2), spotOn(l, at + DECK.plank, a2), spotOn(l, at + DECK.plank, b2), spotOn(l, from, b2)]];
        parts = parts.map(p => l.shape.reduce<Poly>((rest, c, k) => (rest.length ? cutBy(rest, c, l.shape[(k + 1) % l.shape.length]!) : rest), p));
        for (const o of before) parts = parts.flatMap(p => (p.length ? without(p, o) : []));
        for (const p of parts) if (p.length && size(p) > 0.012) plank(p, woods[(n * 2 + j) % 5 === 0 || (n + j) % 3 === 1 ? 3 : 2]!);
      }
    }
    // Along each edge: a rail with posts where the water begins, and a beam over the seam where it goes on.
    const others = lanes.filter(o => o !== l).map(o => o.shape), edges = l.shape.map((a, k): [P, P] => [a, l.shape[(k + 1) % l.shape.length]!]);
    for (const [a, b] of edges) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), way: P = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], spot = (t: number, out: number): P => [a[0] + way[0] * t + way[1] * out, a[1] + way[1] * t - way[0] * out], many = Math.max(1, Math.round(long / 0.1));
      const goesOn = (t: number) => others.some(o => holds(o, spot(t, 0.14))), end = !l.platform && l.below === null && Math.abs(way[0] * l.way[0] + way[1] * l.way[1]) < 0.9;
      if (l.seams.some(([p, q]) => [p, q].every(s => Math.abs((s[0] - a[0]) * way[1] - (s[1] - a[1]) * way[0]) < 0.05))) continue;
      for (let n = 0, start = 0; n < many; n++) {
        const here = goesOn((n + 0.5) / many * long);
        if (n + 1 < many && goesOn((n + 1.5) / many * long) === here) continue;
        const from = start / many * long, to = (n + 1) / many * long; start = n + 1;
        if (here) { if (l.platform && to - from > 0.5) seams.push([spot(from, 0), spot(to, 0)]); continue; }
        // A walk ends on land, where nothing stands in the way. Under another one it has no edge.
        if (to - from < 0.25 || before.some(o => holds(o, spot((from + to) / 2, -0.05)))) continue;
        if (l.landing && way[0] < -0.99) continue; // the last step of the stairs is here
        if (l.landing && Math.abs(way[0]) < 0.01) { if (way[1] > 0) { post(spot(from, -DECK.inset)); post(spot(to, -DECK.inset)); } continue; }
        if (end) { post(spot(from, -DECK.inset)); post(spot(to, -DECK.inset)); continue; }
        beam(spot(from, -DECK.inset), spot(to, -DECK.inset), 0.12, 0.09, DECK.high + 0.075, woods[1]);
        const between = Math.max(1, Math.round((to - from) / DECK.postEvery));
        for (let k = 0; k <= between; k++) post(spot(from + (to - from) * k / between, -DECK.inset));
      }
    }
    seams.push(...l.seams.filter(([p, q]) => !seams.some(([a, b]) => [[a, b], [b, a]].some(([c, d]) => Math.hypot(p[0] - c![0], p[1] - c![1]) + Math.hypot(q[0] - d![0], q[1] - d![1]) < 0.4))));
  });
  for (const [a, b] of seams) beam(a, b, 0.24, 0.06, DECK.high + 0.055, woods[1]);
  // On land a walk goes over into the path: two loose planks lie in the grass after its end, and stones hold its corners.
  lanes.forEach((l, i) => l.ashore.forEach((ashore, e) => {
    if (!ashore) return;
    const at = (along: number, side: number) => spotOn(l, e ? longOf(l) + along : -along, side), way = Math.atan2(world(at(1, 0))[1] - world(at(0, 0))[1], world(at(1, 0))[0] - world(at(0, 0))[0]);
    [[0.32, 0.08, 2.3, 0.09], [0.86, -0.16, 1.9, -0.13]].forEach(([along, side, long, turn], n) => { const [x, z] = world(at(along!, side! * (i % 2 ? 1 : -1))); all.push(put(part(block(0.32, 0.07, long!, 0.03), woods[n ? 2 : 3]!), [x, 0.035, z], [0, -way + turn! * (i % 2 ? 1 : -1), 0])); });
    [[-0.35, 1.62, 0.26], [0.12, 1.5, 0.17], [-0.2, -1.6, 0.22], [0.5, -1.42, 0.14]].forEach(([along, side, r], n) => { const [x, z] = world(at(along!, side! * (i % 2 ? 1 : -1))); all.push(put(part(boulder(r!, n + i * 3), stones[2 + n % 2]!), [x, r! * 0.35, z], [0, n + i, 0])); });
  }));
  return all;
}
