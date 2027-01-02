// The gardens of the fence puzzles: beds of grass (their ground is in forest/plot.ts), mice, seeds, and a woven fence that grows behind a red flag.
import * as THREE from 'three';
import { FLAG, flagWay, lengthOf as tilesOf, spotAlong } from '../../../rules/features/grove';
import { hogWay, nearEnough, toLand, TUNNEL, type Garden, type Stride } from '../../../rules/features/puzzle-board';
import { along, FENCINGS, furrow, HOG_MS, MICE_MS, type Fencing, type Spot } from '../../fencing';
import type { Game } from '../../game';
import { Batch, inkFill, inkLine, line } from '../ink';
import { airOf } from '../wind/wind';
import { COLORS } from '../palette';
import { AROUND, GARDEN_HEIGHT, type Plot } from '../forest/plot';
import type { ThingState } from '../../../rules/things';
import { disc, isAncient, lightFence, SAYS, spark, windings } from './ancient';
import { gently } from '../ahead';
import { wantGarden } from '../crop-maker';
import { goalFor, keepOld, oldShapes, oldSlowly } from './old-garden';
import { Hand } from './hand';
import { rises } from './rising';
import type { ForestView } from '../forest/forest';
import { bare, join, leaf, part, put } from '../shapes';
import { brambleShape, gates } from './brambles';
import { Hearts, HogFigure } from './hogs';
import { PORTAL_HIGH, portals } from './portals';
import type { FeatureView, Near, Scene } from './scene';

const { woods, golds, corals, pinks, leaves } = COLORS, CREAM = 0xfbf3e2;
const WILLOW = 0xdba468, BARK = 0xb0714a;
const TALL = 0.44, BED = 0.02; // how high the fence stands, and whoever sits in a bed
const FACING_YOU = 0.733; // the way from the garden to the camera
/** Once it is finished, a ripple runs along the whole fence to the goal: how long that takes, how long each stretch rises, in milliseconds, and how high. */
const RIPPLE = { runs: 520, each: 340, high: 0.55 };
const SUNNY = [0xffd75e, 0xffe796, 0xf2b13c];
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
/** What the land needs to know to lay out its ground, see forest/plot.ts. */
function plotOf(garden: Garden): Plot {
  const { board } = garden, inLand = (p: Spot) => { const { x, z } = toLand(garden, p); return [x, z] as const; }, corners = edge(board);
  const sits = (beds: readonly number[] | undefined, r: number) => (beds ?? []).map(bed => { const [x, z] = inLand([...board.beds[bed]!.middle]); return { x: x + 0.05, z: z + 0.06, r }; });
  return {
    x: garden.x, z: garden.z, lanes: board.lines.map(l => furrow(board, l.a, l.b).map(inLand)), rim: corners.flatMap((c, i) => furrow(board, c, corners[(i + 1) % corners.length]!).slice(0, -1)).map(inLand),
    sitting: [...sits(board.seeds, 0.27), ...sits(board.mice, 0.3), ...sits(board.tunnel, 0.36), ...sits(board.hogs, 0.42)],
  };
}
/** What stands on the ground and never moves. */
function fixtures(garden: Garden) {
  const { board } = garden, here = hereIn(garden);
  const around = (corners: readonly number[]) => corners.flatMap((c, i) => furrow(board, c, corners[(i + 1) % corners.length]!).slice(0, -1)).map(here);
  const parts = palisade(inset(around(edge(board)), -AROUND), garden);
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
const shared = () => ({ mouse: mouse(), seed: seed(), sunflower: sunflower(), flag: flag() });

/** The thistlehog and its little one, who want to be together. `frame` says whether they are done with what the last fence led to. `met` is how long ago the garden was solved. */
function family(garden: Garden, fencing: Fencing, middle: (bed: number) => THREE.Vector2) {
  const { board } = garden, here = hereIn(garden), group = new THREE.Group(), hearts = new Hearts(), [parent, child] = [new HogFigure(3), new HogFigure(8)], homes = board.hogs!.map(middle) as [THREE.Vector2, THREE.Vector2];
  parent.group.scale.setScalar(0.8); child.group.scale.setScalar(0.52);
  parent.ground = child.ground = BED;
  group.add(parent.group, child.group, hearts.group);
  /** Mostly toward you, so that you see their faces, and a little toward the other. */
  const toward = (a: THREE.Vector2, b: THREE.Vector2) => { const off = Math.atan2(Math.sin(Math.atan2(b.x - a.x, b.y - a.y) - FACING_YOU), Math.cos(Math.atan2(b.x - a.x, b.y - a.y) - FACING_YOU)); return FACING_YOU + Math.max(-0.5, Math.min(0.5, off)); };
  const facing = [toward(homes[0], homes[1]), toward(homes[1], homes[0])] as const;
  const stopsOf = (way: readonly Stride[]) => [homes[0], ...way.flatMap(({ bed, line }) => { const l = board.lines[line]!; return [here(along(furrow(board, l.a, l.b), 0.5)), middle(bed)]; })];
  let lovedAt = 0;
  const show = (figure: HogFigure, now: number, elapsed: number, at: THREE.Vector2, turn: number, state: 'walk' | 'sniff' | 'greet', happy: boolean) => {
    figure.samples.splice(0, Infinity, { at: now, x: garden.x + at.x, z: garden.z + at.y, facing: turn, state, since: 0, by: [] });
    figure.frame(now, Math.min(100, elapsed) / 1000, happy, 0.5 + Math.sin(now / 260) * 0.5);
  };
  return {
    group,
    frame(now: number, elapsed: number, met: number | null): boolean {
      const { raid } = fencing;
      let at = homes[0], turn: number = facing[0], state: 'walk' | 'greet' = (now + 900) % 7000 < 1300 ? 'greet' : 'walk', little: 'walk' | 'greet' = now % 7000 < 1300 ? 'greet' : 'walk', together = false, done = true;
      const stops = met !== null ? stopsOf(hogWay(board, fencing.fence)!.way) : raid?.hog ? stopsOf(raid.hog.way).slice(0, raid.hog.free * 2 + 2) : null;
      if (stops) {
        // Beside the little one, or in front of the fence.
        const before = stops.at(-2)!, last = stops.at(-1)!, gap = met !== null ? 0.4 : 0.27, long = before.distanceTo(last);
        stops[stops.length - 1] = before.clone().lerp(last, Math.max(0.1, 1 - gap / long));
        const trip = (stops.length - 1) * HOG_MS.hop, t = met !== null ? met - 500 : now - raid!.began - HOG_MS.wait, back = met !== null ? 0 : t - trip - HOG_MS.stands;
        const s = Math.max(0, back > 0 ? trip - back : Math.min(trip, t)), k = Math.min(stops.length - 2, Math.floor(s / HOG_MS.hop)), f = s / HOG_MS.hop - k, a = stops[k]!, b = stops[k + 1]!;
        done = met !== null || back > trip;
        if (!done || met !== null) {
          at = a.clone().lerp(b, f);
          if (s > 0) turn = Math.atan2(b.x - a.x, b.y - a.y) + (back > 0 ? Math.PI : 0);
          const there = t >= trip && back <= 0;
          state = there && met === null ? 'greet' : 'walk'; little = !there ? 'walk' : met === null ? 'greet' : 'walk';
          together = there && met !== null;
          if (together) turn = toward(at, homes[1]);
        }
      }
      const loving = together && (met! < 6000 || now % 9000 < 1800);
      show(parent, now, elapsed, at, turn, state, loving);
      show(child, now, elapsed, homes[1], facing[1], little, loving);
      if (loving && now - lovedAt > 420) { lovedAt = now; hearts.add((Math.random() < 0.5 ? parent : child).crown, now); }
      hearts.frame(now);
      return done;
    },
  };
}

/** Where the flag of the first trail's garden comes into view: on the dirt path, from the ruin. */
const FROM_WIM = { x: 67.6, z: 72 };
/** One garden. `before` is the one that the flag comes from. */
function plot(map: Things['land']['map'], fencing: Fencing, before: Fencing | undefined, shapes: ReturnType<typeof shared>, /** The round stone of an old one, if it is there already. */ stone?: ReturnType<typeof disc>, /** A flower opens there, and throws petals. */ opens?: (x: number, z: number) => void) {
  const { garden } = fencing, { board } = garden, here = hereIn(garden), place = placeIn(garden), middle = (bed: number) => here([...board.beds[bed]!.middle]);
  let fixed: THREE.BufferGeometry | null = null;
  const group = new THREE.Group(), still = new THREE.Group(), old = isAncient(garden), made = old ? { ...oldShapes(), goal: goalFor(garden) } : null, rise = old ? rises(garden, stone ?? disc(garden), SAYS.fence) : null;
  // Not marked as solid, so the shadows of the fence and the mice fall on it.
  if (!rise) for (const paint of [inkFill(), inkLine()]) { const mesh = new THREE.Mesh(fixed ??= fixtures(garden), paint); mesh.position.set(garden.x, 0, garden.z); still.add(mesh); }
  const mice = new Batch(made?.mouse.solid ?? shapes.mouse, false, line, old), seeds = new Batch(shapes.seed, false, line, old), flowers = new Batch(shapes.sunflower, false, line, old), ends = new Batch(made?.staff.solid ?? shapes.flag, !old, line, old), hogs = board.hogs ? family(garden, fencing, middle) : null, pair = board.tunnel ? portals(board.tunnel.map(bed => middle(bed).add(new THREE.Vector2(garden.x, garden.z))), old) : null;
  const ring = new THREE.Mesh(windings().scale(0.53, 1, 0.53), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: old ? 0x9af2ff : golds[3], transparent: true, depthWrite: false }));
  group.add(still, mice.group, seeds.group, flowers.group, ends.group, ring, ...(hogs ? [hogs.group] : []), ...(pair ? [pair.group] : []));
  group.position.y = GARDEN_HEIGHT;
  /** Light that runs together at an old one's goal, over and over. */
  const halo = new THREE.Mesh(windings(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xeaffff, transparent: true, depthWrite: false }));
  // What only an old one has: its light.
  const lights = made && { mice: new Batch(made.mouse.glow, true, line, true), staff: new Batch(made.staff.glow, true, line, true), sparks: new Batch(spark(), true, line, true), goal: new Batch(made.goal.glow, true, line, true) };
  const pennant = made && new Batch(made.goal.solid, false, line, true);
  const hand = new Hand();
  group.add(hand.sprite);
  if (lights) {
    group.add(lights.mice.group, lights.staff.group, lights.sparks.group, lights.goal.group, halo);
    group.add(pennant!.group);
  }
  // An old one stands on its round stone, which moves it.
  if (rise) { rise.body.add(group); group.position.y = 0; }
  const all = rise?.all ?? group;
  /** Where sparks of magic were left, and when. */
  let trail: { x: number; y: number; z: number; at: number }[] = [], trailed = 0;
  /** How many flowers have opened. */
  let opened = Infinity, ripples = false;
  const woven = new Map<string, { group: THREE.Group }>(), homes = board.mice.map(middle), beds = board.seeds.map(middle);
  const facing = homes.map((_, i) => FACING_YOU + [-0.45, 0.35, 0.6][i % 3]!);
  // The flag comes from the last post of the garden before, along the path, and that of the first trail from where Wim is.
  const way = before ? flagWay(map, before.garden, garden) : garden.lesson ? [FROM_WIM, toLand(garden, board.at[board.start]!)] : [], hops = Math.ceil(tilesOf(way) / FLAG.far);
  let floor: ReturnType<ForestView['plot']> | null = null;
  let solvedAt = 0, wasSolved: boolean | null = null, comesAt = -1e9, wasOpen: boolean | null = null, tip = here([...board.at[board.start]!]), rested = false;

  /** Shows a stretch of fence, made once and kept. */
  const fenceTo = (from: number, to: number, share: number, used: Set<string>) => {
    const all = Math.max(2, Math.round(lengthOf(furrow(board, from, to).map(here)) / STAKE)), stakes = Math.floor(share * all + 0.001);
    if (stakes < 1) return;
    const key = `${from} ${to} ${stakes}`;
    used.add(key);
    if (woven.has(key)) return;
    const batches = old ? (({ solid, glow }) => [new Batch(solid, false, line, true), new Batch(glow, true, line, true)])(lightFence(garden, from, to, stakes, all)) : [new Batch(weave(garden, from, to, stakes, all))], one = { group: new THREE.Group() };
    for (const batch of batches) { batch.place([place(0, 0, 0)]); one.group.add(batch.group); }
    woven.set(key, one); group.add(one.group);
  };

  const dispose = () => { if (floor) { group.remove(floor.group); floor.dispose(); floor = null; } };
  return {
    group: all, dispose,
    /** Keeps track of when things happened, also while nobody is near, so that nothing is played late. Says whether it may rest: it is far away and no flag is on its way to it. state: of its thing, or null while there is none. */
    watch(now: number, state: ThingState | null, near: Near | undefined, close: boolean, me?: { x: number; z: number }): boolean {
      const { solved, open } = fencing;
      // The gardens in the forest stay a surprise until the way there opens.
      group.visible = rise ? state !== null : open && state !== null;
      rise?.frame(now, state, close, me);
      fencing.stands = rise?.stands(now) ?? true;
      if (group.visible) {
        if (solved && wasSolved === false) solvedAt = now;
        else if (solved && wasSolved === null) solvedAt = -1e9;
        wasSolved = solved;
        // The flag comes hopping from the garden before, once that one is solved.
        if (wasOpen === false) comesAt = now + FLAG.wait;
      }
      wasOpen = open;
      const rests = near !== undefined && (now - comesAt) / FLAG.hop >= hops && !near(garden.x, garden.z, Math.hypot(garden.wide, garden.deep) / 2 + 3);
      rested ||= rests;
      return rests;
    },
    onLand(land: ForestView) { if (old) return; dispose(); floor = land.plot(plotOf(garden)); group.add(floor.group); },
    /** Its ground, without taking it away from here. */
    floor: () => floor?.group.clone(),
    welcome() { wasSolved = wasOpen = null; rise?.welcome(); },
    gone() { rise?.gone(); },
    frame(now: number, elapsed: number) {
      const { fence, solved, raid, shown } = fencing, piece = fencing.part ?? (shown?.share ? { ...shown, back: false, stuck: false } : null);
      if (!group.visible || rise?.body.visible === false) return;
      // The mice are all in the ground before that. The loose earth there lies over their shadows (broken-ground.ts).
      const since = now - solvedAt, under = rise !== null && rise.high < -1;
      mice.group.visible = !under; if (lights) lights.mice.group.visible = lights.sparks.group.visible = !under;

      const used = new Set<string>();
      fence.forEach((c, i) => {
        if (!i) return;
        const last = i === fence.length - 1;
        fenceTo(fence[i - 1]!, c, last && piece?.back ? 1 - piece.share : 1, used);
      });
      if (piece && !piece.back) fenceTo(fence.at(-1)!, piece.to, piece.share, used);
      for (const [key, batch] of woven) batch.group.visible = used.has(key) && !under;
      if (solved && since < RIPPLE.runs + RIPPLE.each) ripples = true;
      if (ripples) fence.forEach((c, i) => {
        const a = fence[i - 1], one = i && woven.get([...used].find(k => k.startsWith(`${a} ${c} `)) ?? ''); if (!one) return;
        const t = solved ? (since - ((i - 1) / fence.length) * RIPPLE.runs) / RIPPLE.each : 0;
        one.group.scale.y = 1 + (t > 0 && t < 1 ? Math.sin(t * Math.PI) * RIPPLE.high : 0);
      });
      if (!solved || since > RIPPLE.runs + RIPPLE.each) ripples = false;

      // The flag follows the hand, and hops when it waits for one.
      const goal = here(piece ? along(furrow(board, fence.at(-1)!, piece.to), piece.share) : [...board.at[fence.at(-1)!]!]);
      const trip = Math.max(0, (now - comesAt) / FLAG.hop), coming = trip < hops;
      if (coming) { const { x, z } = spotAlong(way, trip * FLAG.far); tip.set(x - garden.x, z - garden.z); }
      else tip = rested ? goal : tip.lerp(goal, 1 - Math.exp(-elapsed / 35));
      rested = false;
      const waiting = !coming && fencing.waits(now) && !shown?.holds && !shown?.share, beat = (now % 1500) / 1500, hop = waiting ? Math.max(0, Math.sin(beat * Math.PI * 3)) * (beat < 0.34 ? 0.16 : 0) : 0;
      const lift = coming ? 0.3 * (trip === 0 ? 1.3 : 1) + Math.sin((trip % 1) * Math.PI) * 0.5 : fencing.flag?.lift ?? 0, stuck = piece?.stuck ? Math.sin(now / 28) * 0.12 : 0;
      const held = !fencing.flag ? [] : [place(tip.x, lift + hop, tip.y, FACING_YOU + stuck + Math.sin(now / 700) * 0.12)];
      ends.place(held); lights?.staff.place(held);
      // The hand comes from down the screen, and leaves the same way.
      if (shown && !coming) { const away = (1 - shown.hand) * 0.8; hand.place(garden.x + tip.x + away * 0.67, 0.5 + lift, garden.z + tip.y + away * 0.74, shown.hand, shown.holds); } else hand.hide();
      ring.visible = waiting;
      ring.position.set(garden.x + tip.x, 0.09, garden.z + tip.y);
      ring.scale.setScalar(0.7 + beat * 1.3); ring.rotation.y = -beat * 1.4;
      ring.material.opacity = 1 - beat;

      // Mice sit and sniff. Those with a way to a seed run there, eat, and come home.
      const eaten = new Map<number, number>(), at = homes.map((h, i) => {
        const breath = Math.sin(now / 420 + i * 2), look = Math.sin(now / 1300 + i * 2.4);
        return { x: h.x, y: BED, z: h.y, turn: facing[i]! + (look > 0.6 ? (look - 0.6) * 1.6 : 0), wide: 1 - breath * 0.012, tall: 1 + breath * 0.022, /** How far it is in a portal, from 0 to 1. */ within: 0 };
      });
      let over = raid !== null;
      for (const { mouse: who, seed: which, way } of raid?.raids ?? []) {
        const stops = [homes[who]!], me = at[who]!;
        /** The stretches in which it goes into a portal. It comes out of the other in the next. */
        const dives = new Set<number>();
        for (const { bed, line } of way) {
          if (line === TUNNEL) { dives.add(stops.length - 1); stops.push(stops.at(-1)!, middle(bed)); continue; }
          const l = board.lines[line]!; stops.push(here(along(furrow(board, l.a, l.b), 0.5)), middle(bed));
        }
        // It stops beside the seed, not on it.
        const before = stops.at(-2)!, last = stops.at(-1)!;
        stops[stops.length - 1] = last.clone().add(before.clone().sub(last).setLength(0.34));
        const trip = (stops.length - 1) * HOP_MS, t = now - raid!.began - WAIT_MS, back = t - trip - EAT_MS;
        if (back < trip + 500) over = false;
        if (t <= 0) { me.y += Math.abs(Math.sin(t / 60)) * 0.05; continue; }
        const s = back > 0 ? Math.max(0, trip - back) : Math.min(trip, t), k = Math.min(stops.length - 2, Math.floor(s / HOP_MS)), f = s / HOP_MS - k, a = stops[k]!, b = stops[k + 1]!;
        const home = back >= trip, eating = t >= trip && back <= 0;
        me.x = a.x + (b.x - a.x) * f; me.z = a.y + (b.y - a.y) * f;
        if (dives.has(k - 1)) { me.x = b.x; me.z = b.y; }
        if (!home && a.distanceTo(b) > 0.01) me.turn = Math.atan2(b.x - a.x, b.y - a.y) + (back > 0 ? Math.PI : 0);
        if (!home && (dives.has(k) || dives.has(k - 1))) { me.within = dives.has(k) ? f : 1 - f; me.turn = FACING_YOU + (dives.has(k) === back > 0 ? 0 : Math.PI); }
        if (eating) { me.tall = 1 + Math.abs(Math.sin(t / 70)) * 0.07; me.wide = 1 + 0.12 * Math.min(1, (t - trip) / 500); }
        else if (!home) me.y += me.within ? me.within * PORTAL_HIGH : Math.sin(f * Math.PI) * 0.16;
        if (t > trip) eaten.set(which, Math.max(eaten.get(which) ?? 0, back > trip ? pop((back - trip) / 450) : Math.max(0, 1 - (t - trip) / 550)));
      }
      if (hogs && !hogs.frame(now, elapsed, solved ? since : null)) over = false;
      pair?.frame(now, elapsed, Math.max(0, ...at.map(m => m.within)), solved);
      // Pictures can be far apart, such as after looking at another page, so the fence may not have gone back yet.
      if (raid?.pulled && over) fencing.raid = null;
      // Those of stone stand still until the magic carries them, and then they float and leave a trail.
      if (lights) {
        const flies = at.map((m, i) => { const h = homes[i]!, away = Math.hypot(m.x - h.x, m.z - h.y) > 0.02; if (!away) return place(h.x, 0, h.y, facing[i]!); m.y = 0.13 + Math.sin(now / 130 + i) * 0.03 + m.within * (PORTAL_HIGH - 0.13); if (now - trailed > 55) trail.push({ x: m.x + (Math.random() - 0.5) * 0.16, y: 0.05 + Math.random() * 0.22, z: m.z + (Math.random() - 0.5) * 0.16, at: now }); return place(m.x, m.y, m.z, m.turn, Math.max(0.001, 1 - m.within)); });
        if (now - trailed > 55) trailed = now;
        trail = trail.filter(p => now - p.at < 700);
        const end = here([...board.at[board.end]!]), blows = [place(end.x, 0, end.y, FACING_YOU + Math.sin(now / 900) * 0.09 + Math.sin(now / 370) * 0.03)], beats = (now % 1700) / 1700;
        lights.sparks.place(trail.map(p => { const t = (now - p.at) / 700; return place(p.x, p.y + t * 0.25, p.z, t * 4, 1.25 * (1 - t)); }));
        pennant!.place(blows); lights.goal.place(blows);
        halo.visible = !solved; halo.position.set(garden.x + end.x, 0.05, garden.z + end.y); halo.scale.setScalar(1.15 - beats * 0.5); halo.rotation.y = beats * 2.1; halo.material.opacity = Math.sin(beats * Math.PI) * 0.9;
        mice.place(flies); lights.mice.place(flies);
      } else mice.place(at.map(m => place(m.x, m.y, m.z, m.turn, [m.wide, m.tall, m.wide].map(size => Math.max(0.001, size * (1 - m.within))) as [number, number, number])));
      seeds.place(solved && since > 900 ? [] : beds.map((b, i) => place(b.x, BED - 0.02, b.y, FACING_YOU + 0.2 * (i - 1), Math.max(0.001, (eaten.get(i) ?? 1) * (solved ? 1 - pop((since - 500) / 400) : 1)))));
      const open = !solved || since < 0 ? 0 : beds.filter((_, i) => since > 880 + i * 220).length;
      if (open > opened && since < 3000) for (let i = opened; i < open; i++) opens?.(garden.x + beds[i]!.x, garden.z + beds[i]!.y);
      opened = open;
      flowers.place(solved ? beds.map((b, i) => place(b.x, BED, b.y, FACING_YOU + Math.sin(now / 900 + i) * 0.06, Math.max(0.001, 1.15 * pop((since - 700 - i * 220) / 700)))) : []);
    },
  };
}

/** How far around it an old one is made ahead of when it shows, in tiles. */
const COMES = 9;
/** Behind the loading screen, only those up to this far from you are made. */
const LATER = 80;
/** How many tiles earlier than all of it its stone is begun. */
const EARLIER = 16;
/** Whoever wakes up or travels right beside one wasn't walking there. Then it comes this much later at most, in milliseconds, instead of stopping the picture for a quarter of a second. */
const PATIENCE = 3000;
function live(game: Game): Scene {
  const petals = (x: number, z: number) => airOf(game).bits?.throw('petal', 9, x, z, 0, Math.PI, 2.6, SUNNY, 0.62, 0.12);
  const shapes = shared(), group = new THREE.Group(), /** The round stones of old ones that you come near, or null while they are made. */ stones = new Map<number, ReturnType<typeof disc> | null>(), make = (i: number) => ({ i, board: FENCINGS[i]!.garden.board, scene: plot(game.land.map, FENCINGS[i]!, FENCINGS[i]!.garden.alone ? undefined : FENCINGS[i - 1], shapes, stones.get(i) ?? undefined, petals) }), plots = FENCINGS.flatMap((f, i) => (f.garden.alone ? [] : [make(i)])), hedge = gates(game);
  /** Whether you are so close that the view is at this garden. */
  const isBy = (garden: Garden) => { const me = game.me?.shown; return !!me && Math.hypot(me.x - garden.x, me.z - garden.z) < nearEnough(garden, true); };
  /** Behind the loading screen everything counts as near. There the old ones far away can wait, because each takes a while to make. */
  const isLater = (garden: Garden) => { const me = game.me?.shown; return !!me && Math.hypot(me.x - garden.x, me.z - garden.z) > LATER && document.getElementById('loading') !== null; };
  const wanted = new Map<number, number>();
  /** Whether its stone is still being made beside the game. */
  const isComing = (i: number, now: number) => { if (stones.get(i) || document.getElementById('loading')) return false; if (!wanted.has(i)) wanted.set(i, now); return now - wanted.get(i)! < PATIENCE; };
  let land: ForestView | null = null;
  group.add(...plots.map(p => p.scene.group), hedge.group);
  return {
    group, grounded: true, leafy: hedge.leafy!, first: () => { const floor = plots[0]?.scene.floor(); return floor ? [floor] : []; }, welcome() { for (const p of plots) p.scene.welcome(); hedge.welcome?.(); },
    onLand(now) { land = now; for (const p of plots) p.scene.onLand(now); },
    frame(now, elapsed, near) {
      // Only a page for trying other boards changes one.
      plots.forEach((p, n) => { if (p.board !== FENCINGS[p.i]!.garden.board) { group.remove(p.scene.group); p.scene.gone(); p.scene.dispose(); stones.delete(p.i); plots[n] = make(p.i); if (land) plots[n]!.scene.onLand(land); group.add(plots[n]!.scene.group); } });
      const states = new Map<unknown, ThingState>();
      for (const { state } of game.land.ofKind('garden')) states.set(state.board, state);
      // Those that stand alone are only made in a world that has them, and old ones only once you come near: there are twenty of them, each with a round stone of its own.
      FENCINGS.forEach((f, i) => { const { garden } = f; if (garden.alone && (f.open || garden.lesson || isAncient(garden)) && states.has(garden.id) && (!isAncient(garden) || near === undefined || (near(garden.x, garden.z, COMES) && !isLater(garden))) && !plots.some(p => p.i === i) && !(near && isAncient(garden) && isComing(i, now))) { const plot = make(i); if (land) plot.scene.onLand(land); plots.push(plot); group.add(plot.scene.group); } });
      // Its shapes take long, so they are made beside the game a little earlier, as you walk there.
      if (near) FENCINGS.forEach(({ garden }, i) => { if (isAncient(garden) && states.has(garden.id) && !stones.has(i) && near(garden.x, garden.z, COMES + EARLIER) && !isLater(garden)) { stones.set(i, null); const has = () => plots.some(p => p.i === i); if (!has()) wantGarden(garden, made => { if (has() || !stones.has(i)) return; if (made) stones.set(i, keepOld(garden, made)); else gently(oldSlowly(garden), stone => stones.set(i, stone), has); }); } });
      for (const { scene, i } of plots) {
        const { garden } = FENCINGS[i]!;
        // One that rests isn't even in the picture's list, because Three.js walks through everything there for every picture.
        if (scene.watch(now, states.get(garden.id) ?? null, near, isBy(garden), game.me?.shown)) { if (scene.group.parent) group.remove(scene.group); continue; }
        if (!scene.group.parent) group.add(scene.group);
        scene.frame(now, elapsed);
      }
      hedge.frame?.(now, elapsed);
    },
  };
}

export const puzzle = {
  // Drawn below instead, because the fence changes while you draw it.
  shapes: { garden: { look: () => null, draw: () => ({}) }, bramble: brambleShape },
  live,
} satisfies FeatureView;
