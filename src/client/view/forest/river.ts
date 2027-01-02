// The running water of the Boulder Brook. A band of ground along the river knows at every point how far the water has come and what stones it meets, and paint.ts moves the water by that.
// The banks and the depth come from the ground's own map, so they stand still. Only for looks.
import * as THREE from 'three';
import type { River } from '../../../rules/brook';
import type { WorldMap } from '../../../rules/map';
import { along } from '../../../rules/trail';

/** Something in the water that it runs around: its place, and how wide it is. */
interface Stone { readonly x: number; readonly z: number; readonly r: number }
/** How quickly the sea goes by more of the river's course at once, the further it is from its middle. */
const SOFT = 3;
const STEP = 0.3, PIECE = 90, OUT = 24; // tiles between two corners, rows of corners in one piece, and how many tiles around its end the sea knows of a river
type Wild = WorldMap['wild'] & object;
/** Every river of a land. */
const riversOf = (wild: Wild): readonly River[] => (wild.river ? [wild.river, ...wild.also ?? []] : []);
const inRiver = new WeakMap<WorldMap, Stone[]>();
function stonesIn(map: WorldMap): Stone[] {
  let all = inRiver.get(map);
  if (all) return all;
  const { shore, decks = [] } = map.wild!, rivers = riversOf(map.wild!);
  const close = (x: number, z: number) => rivers.some(({ course, aside }) => course.some(p => Math.abs(p[0] - x) < aside + 1 && Math.abs(p[1] - z) < aside + 1));
  const near = map.scenery.filter(s => s.kind === 'rock' && shore(s.x, s.z) < s.size * 0.3 && close(s.x, s.z));
  inRiver.set(map, all = [...near.map(s => ({ x: s.x, z: s.z, r: s.size * 0.56 })), ...decks.filter(d => d.long === 0 && shore(d.x, d.z) < 0.1).map(d => ({ x: d.x, z: d.z, r: 0.48 }))]);
  return all;
}
/** The stones of the river that reach into one chunk. */
export const riverStones = (map: WorldMap, x: number, z: number, wide: number) => (map.wild?.decks ? stonesIn(map).filter(s => s.x > x - 3 && s.z > z - 3 && s.x < x + wide + 3 && s.z < z + wide + 3) : []);
/** The water ends at a stone in it as it does at a bank. */
export const shoreAt = (stones: readonly Stone[], x: number, z: number, shore: number) => { for (const s of stones) shore = Math.max(shore, (s.r - Math.hypot(x - s.x, z - s.z)) * 2.4); return shore; };

interface Row { readonly x: number; readonly z: number; readonly run: number; readonly dx: number; readonly dz: number }
const rowsOfRiver = new WeakMap<River, Row[]>();
/** Places at even distances along the river, how far the water has come there, and which way it runs. */
function rowsOf(river: River): Row[] {
  const known = rowsOfRiver.get(river);
  if (known) return known;
  const fine: { x: number; z: number; run: number }[] = [], line = along(river.course, 6);
  let left = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, long = Math.hypot(bx - ax, bz - az);
    for (; left < long; left += STEP) fine.push({ x: ax + (bx - ax) * left / long, z: az + (bz - az) * left / long, run: run + left });
    left -= long; run += long;
  }
  const rows = fine.map((p, i) => {
    const a = fine[Math.max(0, i - 3)]!, b = fine[Math.min(fine.length - 1, i + 3)]!, long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { ...p, dx: (b.x - a.x) / long, dz: (b.z - a.z) / long };
  });
  rowsOfRiver.set(river, rows);
  return rows;
}
const openFrom = [new WeakMap<River, number>(), new WeakMap<River, number>()] as const;
/** How far the water has come where the sea is open across the whole river: near its end, or near its beginning where it comes in from there. */
function opens(wild: Wild, river: River, comes: boolean): number {
  const known = openFrom[comes ? 1 : 0];
  let from = known.get(river);
  if (from === undefined) {
    const rows = rowsOf(river), land = ({ x, z, dx, dz }: Row) => Math.max(...[-4, -2, 0, 2, 4].map(t => wild.coast?.land(x - dz * t, z + dx * t) ?? 0));
    let i = comes ? 0 : rows.length - 1;
    if (comes) while (i < rows.length - 1 && land(rows[i + 1]!) < 0) i++; else while (i > 0 && land(rows[i - 1]!) < 0) i--;
    known.set(river, from = rows[i]!.run);
  }
  return from;
}
/** A mouth of a river: whether its water comes in from the sea there. A river that does so still runs out at its end. */
interface Opening { readonly river: River; readonly comes: boolean }
const openings = new WeakMap<Wild, Opening[]>();
const openingsOf = (wild: Wild) => { let all = openings.get(wild); if (!all) openings.set(wild, all = riversOf(wild).flatMap(river => [{ river, comes: false }, ...(river.comes ? [{ river, comes: true }] : [])])); return all; };
/** For the sea around a river's mouth, the same as the band knows: how far its water has come, and how far it is from the middle. Then 1, less further away, and 0 where no river is near, and how many tiles out at sea the water is, below 0 where it comes in from there. */
export function flowAt(wild: Wild, x: number, z: number): [run: number, aside: number, near: number, out: number] {
  if (!wild.decks) return [0, 0, 0, 0];
  const mouth = openingsOf(wild).find(({ river, comes }) => { const end = rowsOf(river).at(comes ? 0 : -1)!; return Math.hypot(end.x - x, end.z - z) <= OUT * 2; });
  if (!mouth) return [0, 0, 0, 0];
  const { river, comes } = mouth, every = rowsOf(river), many = Math.round(OUT * 2 / STEP), rows = comes ? every.slice(0, many) : every, from = Math.max(0, rows.length - many);
  let least = Infinity;
  for (let i = from; i < rows.length; i++) { const r = rows[i]!; least = Math.min(least, (r.x - x) ** 2 + (r.z - z) ** 2); }
  // Inside a bend two places along the river can be equally near. Going by the nearest alone folded the streaks along a line there, so further out all of them count, the nearer the more.
  // In the river itself it stays the nearest, as the band has it.
  const far = Math.sqrt(least), soft = 0.5 + SOFT * Math.max(0, far - 2.5) ** 2;
  let all = 0, run = 0, aside = 0;
  for (let i = from; i < rows.length; i++) {
    const r = rows[i]!, ox = x - r.x, oz = z - r.z, much = Math.exp((least - ox * ox - oz * oz) / soft);
    all += much; run += much * (r.run + ox * r.dx + oz * r.dz); aside += much * (oz * r.dx - ox * r.dz);
  }
  // It fades out all around, so that no line shows where the sea along a beach stops knowing of it.
  const near = Math.min(1, Math.max(0, (OUT - far) / 9));
  return [run / all, aside / all, near * near * (3 - 2 * near), comes ? Math.min(0, run / all - opens(wild, river, true)) : Math.max(0, run / all - opens(wild, river, false))];
}

export function riverBand(map: WorldMap, paint: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  for (const river of riversOf(map.wild!)) bandOf(map, river, paint, group);
  return group;
}
function bandOf(map: WorldMap, river: River, paint: THREE.Material, group: THREE.Group) {
  const { aside: ASIDE } = river, rows = rowsOf(river), count = Math.round(ASIDE * 2 / STEP) + 1;
  // How much it bends there: 1 over the radius, above 0 where it turns to the side that t counts up on.
  const bends = rows.map((_, i) => { const a = rows[Math.max(0, i - 5)]!, b = rows[Math.min(rows.length - 1, i + 5)]!; return (a.dx * b.dz - a.dz * b.dx) / Math.max(STEP, b.run - a.run); });
  const flow = new Float32Array(rows.length * count * 4), rock = new Float32Array(rows.length * count * 3), at = new Float32Array(rows.length * count * 3);
  rows.forEach((row, j) => {
    const bend = bends[j]!, end = river.comes ? 1 : Math.min(1, row.run / 6);
    for (let i = 0; i < count; i++) {
      const t = -ASIDE + i * STEP, inside = t * bend > 0 ? Math.min(Math.abs(t), 0.9 / Math.abs(bend)) * Math.sign(t) : t, n = j * count + i;
      at.set([row.x - row.dz * inside, 0.004, row.z + row.dx * inside], n * 3);
      flow.set([row.run, t, Math.max(0, -Math.sign(t) * bend * 7), end], n * 4);
    }
  });
  for (const s of stonesIn(map)) {
    let mid = 0, least = 99;
    rows.forEach((r, j) => { const far = Math.hypot(r.x - s.x, r.z - s.z); if (far < least) { least = far; mid = j; } });
    if (least > ASIDE) continue;
    const m = rows[mid]!, t = (s.x - m.x) * -m.dz + (s.z - m.z) * m.dx, reach = s.r * 6;
    for (let j = Math.max(0, mid - Math.ceil((s.r + 1) / STEP)); j < Math.min(rows.length, mid + reach / STEP); j++) for (let i = 0; i < count; i++) {
      const n = j * count + i, down = rows[j]!.run - m.run, side = -ASIDE + i * STEP - t, off = Math.abs(side), far = Math.hypot(down, side);
      const ring = down < s.r * 0.4 ? Math.max(0, 1 - Math.abs(far - s.r - 0.08) / 0.42) : 0;
      const arms = down > -0.1 ? Math.max(0, 1 - Math.abs(off - s.r * 0.95 - down * 0.2) / 0.42) * Math.max(0, 1 - down / reach) : 0;
      rock[n * 3] = Math.max(rock[n * 3]!, ring, arms);
      rock[n * 3 + 1] = Math.max(rock[n * 3 + 1]!, down > 0 ? Math.max(0, 1 - off / (s.r + 0.15)) * Math.max(0, 1 - down / reach) * 1.6 : 0);
      rock[n * 3 + 2]! += Math.sign(side) * s.r * 0.7 * Math.exp(-down * down / (s.r * s.r * 2.5) - off / (s.r * 1.4));
    }
  }
  for (let from = 0; from < rows.length - 1; from += PIECE) {
    const high = Math.min(PIECE + 1, rows.length - from), form = new THREE.BufferGeometry(), index: number[] = [], a = from * count, b = (from + high) * count;
    for (let j = 1; j < high; j++) for (let i = 1; i < count; i++) { const n = j * count + i; index.push(n, n - 1, n - count, n - 1, n - count - 1, n - count); }
    form.setAttribute('position', new THREE.BufferAttribute(at.slice(a * 3, b * 3), 3)); form.setAttribute('aFlow', new THREE.BufferAttribute(flow.slice(a * 4, b * 4), 4)); form.setAttribute('aRock', new THREE.BufferAttribute(rock.slice(a * 3, b * 3), 3));
    form.setIndex(index); form.computeBoundingSphere();
    const mesh = new THREE.Mesh(form, paint); mesh.matrixAutoUpdate = false; group.add(mesh);
  }
}
