// The gardens of the fence puzzles: raised beds of turf, mice, seeds, and a woven fence that grows behind a red flag.
import * as THREE from 'three';
import { FLAG, flagWay, lengthOf as tilesOf, spotAlong } from '../../../rules/features/grove';
import { toLand, type Garden } from '../../../rules/features/puzzle-board';
import { along, FENCINGS, furrow, MICE_MS, type Fencing, type Spot } from '../../fencing';
import { Batch, inkFill, inkLine } from '../ink';
import { COLORS } from '../palette';
import { bare, join, leaf, part, put } from '../shapes';
import { brambleShape, gates } from './brambles';
import { recipePaper } from './chest';
import type { FeatureView, Scene } from './scene';

const { woods, golds, corals, pinks, leaves } = COLORS, CREAM = 0xfbf3e2;
const TURF = [0x62aa56, 0x74b557, 0x59a254, 0x82bc5c], SOIL = 0xdebc8a, SOIL_EDGE = 0xc49c70, WILLOW = 0xdba468, BARK = 0xb0714a;
const TALL = 0.44, BED = 0.07; // how high the fence and the beds stand
const FACING_YOU = 0.733; // the way from the garden to the camera
const round = (r: number, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
/** From the board to tiles, measured from the garden's middle. */
const hereIn = (garden: Garden) => (p: Spot) => { const { x, z } = toLand(garden, p); return new THREE.Vector2(x - garden.x, z - garden.z); };

// ---- ground ----
/** Moves a closed line inward, or outward if `by` is below 0. */
function inset(loop: THREE.Vector2[], by: number) {
  const n = loop.length, area = loop.reduce((s, p, i) => { const q = loop[(i + 1) % n]!; return s + p.x * q.y - q.x * p.y; }, 0), side = Math.sign(area) * by;
  const moved = loop.map((p, i) => {
    const a = p.clone().sub(loop[(i + n - 1) % n]!).normalize(), b = loop[(i + 1) % n]!.clone().sub(p).normalize();
    const out = new THREE.Vector2(-a.y - b.y, a.x + b.x), bend = Math.max(0.55, out.length() / 2);
    return p.clone().add(out.normalize().multiplyScalar(side / bend));
  });
  // Near a corner the moved line crosses itself. What came too close to the old line goes, which also rounds the corner.
  const toLine = (p: THREE.Vector2) => Math.min(...loop.map((a, i) => { const b = loop[(i + 1) % n]!, d = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(d) / d.lengthSq())); return p.distanceTo(d.multiplyScalar(t).add(a)); }));
  return moved.filter(p => toLine(p) > Math.abs(by) * 0.97);
}
/** A flat plate with this outline. */
const plate = (loop: THREE.Vector2[], tall: number) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(loop.map(p => new THREE.Vector2(p.x, -p.y))), { depth: tall, bevelEnabled: false }).rotateX(-Math.PI / 2);
/** The corners around the whole garden. */
function edge(board: Garden['board']): number[] {
  const rim = board.lines.filter(l => l.sides.includes(-1)), walk = [rim[0]!.a, rim[0]!.b];
  for (;;) {
    const at = walk.at(-1)!, next = rim.map(l => (l.a === at ? l.b : l.b === at ? l.a : -1)).find(c => c >= 0 && c !== walk.at(-2))!;
    if (next === walk[0]) return walk;
    walk.push(next);
  }
}
const mixed = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };

/** Stakes all around, so nobody thinks that mice could walk around the outside. The chest fills the gap in it. */
function palisade(line: THREE.Vector2[], garden: Garden) {
  const parts: THREE.BufferGeometry[] = [], [endX, endY] = garden.board.at[garden.board.end]!, chest = hereIn(garden)([endX + 62, endY]);
  let left = 0, count = 0;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!, long = a.distanceTo(b);
    for (; left < long; left += 0.19) {
      const p = a.clone().lerp(b, left / long), tall = 0.27 + mixed(count) * 0.07, color = woods[count % 3 ? 0 : 1];
      count++;
      if (garden.chest && p.distanceTo(chest) < 0.55) continue;
      parts.push(part(new THREE.CylinderGeometry(0.052, 0.058, tall, 6), color, p.x, tall / 2, p.y), part(new THREE.ConeGeometry(0.056, 0.09, 6), woods[2], p.x, tall + 0.04, p.y));
    }
    left -= long;
  });
  return parts;
}
/** What is left of a huge old tree, with its rings and some moss. */
function oldStump(loop: THREE.Vector2[]) {
  const TALL = 0.3, parts = [part(plate(inset(loop, 0.15), 0.1), woods[0]), part(plate(inset(loop, 0.2), TALL), woods[1])];
  [woods[3], woods[2], woods[3], woods[2], woods[3]].forEach((color, i) => { const ring = inset(loop, 0.25 + i * 0.13); if (ring.length > 8) parts.push(bare(part(plate(ring, 0.012), color, 0, TALL + i * 0.006))); });
  const edge = inset(loop, 0.22);
  for (let k = 0; k < edge.length; k += 4) if (mixed(k + 3) > 0.45) parts.push(part(put(round(0.12, 9, 6), [edge[k]!.x, TALL, edge[k]!.y], [0, 0, 0], [1, 0.35, 1]), leaves[1 + (k % 3)]!));
  return parts;
}
function ground(garden: Garden) {
  const { board } = garden, here = hereIn(garden);
  const around = (corners: readonly number[]) => corners.flatMap((c, i) => furrow(board, c, corners[(i + 1) % corners.length]!).slice(0, -1)).map(here);
  const rim = around(edge(board)), parts = [part(plate(inset(rim, -0.5), 0.03), SOIL_EDGE), part(plate(inset(rim, -0.44), 0.036), SOIL), ...palisade(inset(rim, -0.36), garden)];
  board.beds.forEach(({ loop }, i) => {
    if (i === board.stump) { parts.push(...oldStump(around(loop))); return; }
    const turf = inset(around(loop), 0.155), heart = here([...board.beds[i]!.middle]), taken = board.seeds.includes(i) || board.mice.includes(i);
    parts.push(part(plate(turf, BED), TURF[(i * 7) % 4]!));
    // Tufts and small flowers near the edge of the bed, clear of whoever sits in it.
    for (let k = 0; k < turf.length; k += 5) {
      const roll = mixed(i * 50 + k), p = turf[k]!.clone().lerp(heart, 0.16 + roll * 0.22), flower = roll > 0.62 && !taken;
      if (flower) {
        const color = [golds[3], pinks[3], 0xfbf8f0][i % 3]!;
        parts.push(...[0, 1, 2, 3, 4].map(n => bare(part(put(round(0.028, 7, 5), [p.x + Math.sin(n * 1.257) * 0.036, BED + 0.05, p.y + Math.cos(n * 1.257) * 0.036], [0, 0, 0], [1, 0.6, 1]), color))), bare(part(round(0.02, 7, 5), golds[1], p.x, BED + 0.06, p.y)));
      } else parts.push(...[-0.5, 0.1, 0.6].map((lean, n) => bare(part(put(new THREE.ConeGeometry(0.02, 0.13 + n * 0.03, 4), [p.x + (n - 1) * 0.035, BED + 0.05, p.y], [0, FACING_YOU, -lean * 0.5]), n % 2 ? 0xcfe07c : leaves[3]))));
    }
  });
  // A short stump at every corner, so you see where a fence can turn.
  board.at.forEach((c, i) => {
    const p = here([...c]);
    if (i === board.end) {
      // The post to reach is striped like the flag, with a ring on top to aim for.
      if (!garden.chest) parts.push(...[corals[2]!, CREAM, corals[2]!].map((color, n) => part(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 16), color, p.x, 0.09 + n * 0.13, p.y)),
        ...[[0.19, CREAM], [0.125, corals[2]!], [0.06, golds[2]!]].map(([r, color], n) => bare(part(new THREE.CylinderGeometry(r!, r!, 0.03, 18), color!, p.x, 0.43 + n * 0.012, p.y))));
      return;
    }
    const first = i === board.start;
    parts.push(part(new THREE.CylinderGeometry(first ? 0.13 : 0.085, first ? 0.15 : 0.1, first ? 0.3 : 0.15, 12), woods[1], p.x, first ? 0.17 : 0.1, p.y), part(new THREE.CylinderGeometry(first ? 0.105 : 0.065, first ? 0.105 : 0.065, 0.02, 12), woods[3], p.x, first ? 0.325 : 0.18, p.y));
  });
  return join(parts);
}

// ---- the woven fence ----
const STAKE = 0.21; // tiles between stakes
const lengthOf = (line: THREE.Vector2[]) => line.reduce((s, p, i) => s + (i ? p.distanceTo(line[i - 1]!) : 0), 0);
/** The first `stakes` spaces of the fence along a furrow. Willow goes in front of one stake and behind the next. */
function weave(garden: Garden, from: number, to: number, stakes: number, all: number) {
  const here = hereIn(garden), curve = furrow(garden.board, from, to), at = (s: number) => here(along(curve, Math.min(1, s / all))), parts: THREE.BufferGeometry[] = [];
  const off = (s: number, by: number) => { const a = at(Math.max(0, s - 0.2)), b = at(Math.min(all, s + 0.2)), d = b.sub(a).normalize(), p = at(s); return new THREE.Vector2(p.x - d.y * by, p.y + d.x * by); };
  for (let s = 0; s <= stakes; s++) { const p = at(s), end = s === 0 || s === all; parts.push(part(new THREE.CylinderGeometry(end ? 0.05 : 0.032, end ? 0.055 : 0.036, TALL + (end ? 0.1 : 0.04 + mixed(s + from) * 0.05), 7), end ? woods[1] : BARK, p.x, (TALL + 0.04) / 2 + 0.02, p.y)); }
  for (let row = 0; row < 5; row++) {
    const points: THREE.Vector3[] = [];
    for (let s = 0; s <= stakes * 2; s++) { const p = off(s / 2, Math.cos(Math.PI * (s / 2 + row)) * 0.045); points.push(new THREE.Vector3(p.x, 0.09 + row * 0.08, p.y)); }
    parts.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), stakes * 4, 0.036, 6), row % 2 ? WILLOW : 0xc98d57));
  }
  return join(parts);
}

// ---- who lives here ----
function mouse() {
  const fur = 0xb9aab4, dark = 0x978c98, belly = 0xf3e6d6, tail = new THREE.CatmullRomCurve3([[0, 0.07, -0.18], [0.1, 0.05, -0.32], [0.26, 0.05, -0.34], [0.32, 0.12, -0.24], [0.27, 0.17, -0.2]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return join([
    part(put(round(0.2, 18, 12), [0, 0.18, -0.05], [-0.25, 0, 0], [0.92, 0.95, 1.12]), fur), bare(part(put(round(0.15, 14, 10), [0, 0.155, 0.055], [0, 0, 0], [0.88, 0.9, 0.85]), belly)),
    part(put(round(0.155, 18, 12), [0, 0.34, 0.12], [0.1, 0, 0], [1, 0.92, 1.05]), fur), part(put(new THREE.ConeGeometry(0.085, 0.13, 12).rotateX(Math.PI / 2), [0, 0.315, 0.275]), fur), part(round(0.032, 10, 8), pinks[1], 0, 0.325, 0.345),
    ...[-1, 1].flatMap(s => [
      part(put(new THREE.CylinderGeometry(0.115, 0.115, 0.035, 16).rotateX(Math.PI / 2), [s * 0.135, 0.485, 0.05], [-0.1, s * 0.35, 0]), dark), bare(part(put(new THREE.CylinderGeometry(0.078, 0.078, 0.02, 14).rotateX(Math.PI / 2), [s * 0.142, 0.485, 0.071], [-0.1, s * 0.35, 0]), pinks[3])),
      bare(part(put(round(0.04, 12, 10), [s * 0.083, 0.375, 0.238], [0, 0, 0], [0.8, 1.1, 0.6]), 0x1d1830)), bare(part(round(0.0135, 8, 6), 0xffffff, s * 0.083 - 0.01, 0.393, 0.262)),
      part(put(round(0.045, 10, 8), [s * 0.065, 0.2, 0.17], [0, 0, 0], [0.8, 0.8, 1.2]), pinks[3]), part(put(round(0.065, 10, 8), [s * 0.11, 0.04, 0.07], [0, 0, 0], [0.8, 0.5, 1.4]), pinks[3]),
    ]),
    part(new THREE.TubeGeometry(tail, 18, 0.02, 7), pinks[2]),
  ]);
}
/** One big golden seed with pale stripes. */
function seed() {
  const drop = (r: number, tall: number) => new THREE.LatheGeometry([[0, 0], [0.55, 0.05], [0.92, 0.2], [1, 0.36], [0.82, 0.58], [0.45, 0.82], [0, 1]].map(([x, y]) => new THREE.Vector2(x! * r, y! * tall)), 16);
  return join([part(drop(0.17, 0.46).scale(1, 1, 0.8), golds[1]), ...[-0.62, 0, 0.62].map(a => bare(part(drop(0.17, 0.46).scale(0.2, 0.86, 0.8).translate(0, 0.03, 0.012).rotateY(a), golds[3])))]);
}
function sunflower() {
  const parts = [part(new THREE.CylinderGeometry(0.028, 0.035, 0.6, 8), leaves[1], 0, 0.3), ...[0.6, 3.9].map((a, i) => part(put(leaf(0.3, 0.17, 0.5).rotateX(0.9), [0, 0.14 + i * 0.1, 0], [0, a, 0]), leaves[2 + i]!))];
  const head = [...Array.from({ length: 12 }, (_, i) => part(put(leaf(0.2, 0.12, 0.1).translate(0, 0.1, 0), [0, 0, i % 2 ? -0.012 : 0.01], [0, 0, i * 0.5236]), i % 2 ? golds[1] : golds[2])), part(put(round(0.125, 16, 10), [0, 0, 0.02], [0, 0, 0], [1, 1, 0.45]), woods[0]), bare(part(put(round(0.075, 12, 8), [0, 0, 0.055], [0, 0, 0], [1, 1, 0.4]), woods[1]))];
  return join([...parts, ...head.map(h => h.rotateX(-0.55).translate(0, 0.66, 0.05))]);
}
/** The end of the fence that you hold: a stake with a coral pennant. */
const flag = () => join([
  part(new THREE.CylinderGeometry(0.045, 0.055, 0.86, 9), woods[1], 0, 0.45), part(round(0.075), golds[1], 0, 0.92),
  part(put(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.46, -0.15], [0, -0.32]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.035, bevelEnabled: false }), [0.03, 0.86, -0.018]), corals[2]),
  part(put(new THREE.TorusGeometry(0.075, 0.024, 7, 14).rotateX(Math.PI / 2), [0, 0.5, 0]), WILLOW), part(put(new THREE.TorusGeometry(0.08, 0.024, 7, 14).rotateX(Math.PI / 2), [0, 0.45, 0]), 0xc98d57),
]);

// ---- all of it, for every picture ----
const { hop: HOP_MS, wait: WAIT_MS, eat: EAT_MS } = MICE_MS;
const placeIn = (garden: Garden) => (x: number, y: number, z: number, turn = 0, size: number | readonly [number, number, number] = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(garden.x + x, y, garden.z + z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size));
/** From 0 to 1, a little past it and back. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);

type Things = Parameters<typeof gates>[0];
/** Shapes that every garden shares. */
const shared = () => ({ mouse: mouse(), seed: seed(), sunflower: sunflower(), flag: flag(), prize: recipePaper('builders_wand') });

/** One garden. `before` is the one that the flag comes from. */
function plot(game: Things, fencing: Fencing, before: Fencing | undefined, shapes: ReturnType<typeof shared>): Scene {
  const { garden } = fencing, { board } = garden, here = hereIn(garden), place = placeIn(garden), middle = (bed: number) => here([...board.beds[bed]!.middle]);
  const group = new THREE.Group(), base = ground(garden), still = new THREE.Group();
  // Not marked as solid, so the shadows of the fence and the mice fall on it.
  for (const paint of [inkFill(), inkLine()]) { const mesh = new THREE.Mesh(base, paint); mesh.position.set(garden.x, 0, garden.z); still.add(mesh); }
  const mice = new Batch(shapes.mouse), seeds = new Batch(shapes.seed), flowers = new Batch(shapes.sunflower), ends = new Batch(shapes.flag, true), { prize } = shapes;
  const prizes = !garden.chest ? [] : [new Batch(prize, true)];
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.37, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: golds[3], transparent: true, depthWrite: false }));
  group.add(still, mice.group, seeds.group, flowers.group, ends.group, ring, ...prizes.map(b => b.group));
  const woven = new Map<string, Batch>(), homes = board.mice.map(middle), beds = board.seeds.map(middle), end = here([...board.at[board.end]!]);
  const facing = homes.map((_, i) => FACING_YOU + [-0.45, 0.35, 0.6][i % 3]!);
  // The flag comes from the last post of the garden before, along the path.
  const way = before ? flagWay(before.garden, garden) : [], hops = Math.ceil(tilesOf(way) / FLAG.far);
  let solvedAt = 0, wasSolved: boolean | null = null, comesAt = -1e9, wasOpen: boolean | null = null, tip = here([...board.at[board.start]!]);

  /** Shows a stretch of fence, made once and kept. */
  const fenceTo = (from: number, to: number, share: number, used: Set<string>) => {
    const all = Math.max(2, Math.round(lengthOf(furrow(board, from, to).map(here)) / STAKE)), stakes = Math.floor(share * all + 0.001);
    if (stakes < 1) return;
    const key = `${from} ${to} ${stakes}`;
    used.add(key);
    if (woven.has(key)) return;
    const batch = new Batch(weave(garden, from, to, stakes, all));
    batch.place([place(0, 0, 0)]);
    woven.set(key, batch); group.add(batch.group);
  };

  return {
    group,
    welcome() { wasSolved = wasOpen = null; },
    frame(now, elapsed) {
      const { fence, part: piece, solved, raid, open } = fencing;
      // The gardens in the forest stay a surprise until the way there opens.
      group.visible = open && [...game.land.things.values()].some(t => t.kind === 'garden' && t.state.board === garden.id);
      if (!group.visible) { wasOpen = open; return; }
      if (solved && wasSolved === false) solvedAt = now;
      else if (solved && wasSolved === null) solvedAt = -1e9;
      wasSolved = solved;
      const since = now - solvedAt;

      const used = new Set<string>();
      fence.forEach((c, i) => {
        if (!i) return;
        const last = i === fence.length - 1;
        fenceTo(fence[i - 1]!, c, last && piece?.back ? 1 - piece.share : 1, used);
      });
      if (piece && !piece.back) fenceTo(fence.at(-1)!, piece.to, piece.share, used);
      for (const [key, batch] of woven) batch.group.visible = used.has(key);

      // The flag follows the hand, and hops when it waits for one.
      const goal = here(piece ? along(furrow(board, fence.at(-1)!, piece.to), piece.share) : [...board.at[fence.at(-1)!]!]);
      // It comes hopping from the garden before, once that one is solved.
      if (open && wasOpen === false) comesAt = now + FLAG.wait;
      wasOpen = open;
      const trip = Math.max(0, (now - comesAt) / FLAG.hop), coming = trip < hops;
      if (coming) { const { x, z } = spotAlong(way, trip * FLAG.far); tip.set(x - garden.x, z - garden.z); }
      else tip = tip.lerp(goal, 1 - Math.exp(-elapsed / 35));
      const waiting = !coming && fencing.waits(now), beat = (now % 1500) / 1500, hop = waiting ? Math.max(0, Math.sin(beat * Math.PI * 3)) * (beat < 0.34 ? 0.16 : 0) : 0;
      const lift = coming ? 0.3 * (trip === 0 ? 1.3 : 1) + Math.sin((trip % 1) * Math.PI) * 0.5 : fence.length === 1 && !piece ? 0.3 : 0, stuck = piece?.stuck ? Math.sin(now / 28) * 0.12 : 0;
      ends.place(!open || solved || (fence.at(-1) === board.end && !piece) ? [] : [place(tip.x, lift + hop, tip.y, FACING_YOU + stuck + Math.sin(now / 700) * 0.12)]);
      ring.visible = waiting;
      ring.position.set(garden.x + tip.x, 0.09, garden.z + tip.y);
      ring.scale.setScalar(0.7 + beat * 1.3);
      ring.material.opacity = 1 - beat;

      // Mice sit and sniff. Those with a way to a seed run there, eat, and come home.
      const eaten = new Map<number, number>(), at = homes.map((h, i) => {
        const breath = Math.sin(now / 420 + i * 2), look = Math.sin(now / 1300 + i * 2.4);
        return { x: h.x, y: BED, z: h.y, turn: facing[i]! + (look > 0.6 ? (look - 0.6) * 1.6 : 0), wide: 1 - breath * 0.012, tall: 1 + breath * 0.022 };
      });
      let over = raid !== null;
      for (const { mouse: who, seed: which, way } of raid?.raids ?? []) {
        const stops = [homes[who]!], me = at[who]!;
        for (const { bed, line } of way) { const l = board.lines[line]!; stops.push(here(along(furrow(board, l.a, l.b), 0.5)), middle(bed)); }
        // It stops beside the seed, not on it.
        const before = stops.at(-2)!, last = stops.at(-1)!;
        stops[stops.length - 1] = last.clone().add(before.clone().sub(last).setLength(0.34));
        const trip = (stops.length - 1) * HOP_MS, t = now - raid!.began - WAIT_MS, back = t - trip - EAT_MS;
        if (back < trip + 500) over = false;
        if (t <= 0) { me.y += Math.abs(Math.sin(t / 60)) * 0.05; continue; }
        const s = back > 0 ? Math.max(0, trip - back) : Math.min(trip, t), k = Math.min(stops.length - 2, Math.floor(s / HOP_MS)), f = s / HOP_MS - k, a = stops[k]!, b = stops[k + 1]!;
        const home = back >= trip, eating = t >= trip && back <= 0;
        me.x = a.x + (b.x - a.x) * f; me.z = a.y + (b.y - a.y) * f;
        if (!home) me.turn = Math.atan2(b.x - a.x, b.y - a.y) + (back > 0 ? Math.PI : 0);
        if (eating) { me.tall = 1 + Math.abs(Math.sin(t / 70)) * 0.07; me.wide = 1 + 0.12 * Math.min(1, (t - trip) / 500); }
        else if (!home) me.y += Math.sin(f * Math.PI) * 0.16;
        if (t > trip) eaten.set(which, Math.max(eaten.get(which) ?? 0, back > trip ? pop((back - trip) / 450) : Math.max(0, 1 - (t - trip) / 550)));
      }
      // Pictures can be far apart, such as after looking at another page, so the fence may not have gone back yet.
      if (raid?.pulled && over) fencing.raid = null;
      mice.place(at.map(m => place(m.x, m.y, m.z, m.turn, [m.wide, m.tall, m.wide])));
      seeds.place(solved && since > 900 ? [] : beds.map((b, i) => place(b.x, BED - 0.02, b.y, FACING_YOU + 0.2 * (i - 1), Math.max(0.001, (eaten.get(i) ?? 1) * (solved ? 1 - pop((since - 500) / 400) : 1)))));
      flowers.place(solved ? beds.map((b, i) => place(b.x, BED, b.y, FACING_YOU + Math.sin(now / 900 + i) * 0.06, Math.max(0.001, 1.15 * pop((since - 700 - i * 220) / 700)))) : []);
      // The recipe that the chest taught floats up out of it, for a moment.
      const rise = (since - 700) / 900, gone = (since - 4200) / 400;
      for (const b of prizes) b.place(solved && rise > 0 && gone < 1 ? [place(end.x + 0.32, 0.95 + Math.min(1, rise) * 0.55 + Math.sin(now / 500) * 0.03, end.y - 0.29, FACING_YOU + Math.sin(now / 700) * 0.12, 1.2 * pop(rise) * (1 - Math.max(0, gone)))] : []);
    },
  };
}

function live(game: Things): Scene {
  const shapes = shared(), group = new THREE.Group(), plots = FENCINGS.map((fencing, i) => plot(game, fencing, FENCINGS[i - 1], shapes)).concat(gates(game));
  group.add(...plots.map(p => p.group));
  return { group, welcome() { for (const p of plots) p.welcome?.(); }, frame(now, elapsed) { for (const p of plots) p.frame?.(now, elapsed); } };
}

export const puzzle = {
  // Drawn below instead, because the fence changes while you draw it.
  shapes: { garden: { look: () => null, draw: () => ({}) }, bramble: brambleShape },
  live,
} satisfies FeatureView;
