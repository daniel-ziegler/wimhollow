// Where a boss is about to hit, drawn on the ground: a pale red shape with a gold edge that fills up until the hit lands.
// All of them come from the same shapes as the rules, so what looks safe is safe.
import * as THREE from 'three';
import { ahead, reachOf, type Mark } from '../../../rules/features/bosses/marks';
import { ON_GROUND } from '../ink';
import { COLORS } from '../palette';
import { fillMark, LAND, landMark } from './land-marks';
import { isStorm, stretch, stripMesh, type StripLook, type StripMesh } from './strip';
import { GroundLightning } from './ground-lightning';
import { isVolt, isZaps, VoltMarks } from './volt-marks';

const { corals, golds } = COLORS, STITCH = 0xfff3dc, THREAD = 0xe23a42;
type Point = readonly [x: number, z: number];
const around = (n: number, at: (a: number) => Point, from = -Math.PI, to = Math.PI): Point[] => Array.from({ length: n + 1 }, (_, i) => at(from + (to - from) * i / n));
const out = (a: number, r: number): Point => [Math.sin(a) * r, Math.cos(a) * r];

/** The edge of a mark that begins at 0,0 and looks along +z. */
function outline(m: Mark): Point[] {
  switch (m.shape) {
    case 'spot': return around(48, a => out(a, m.radius));
    case 'lane': return [[-m.wide, 0], [-m.wide, m.long], [m.wide, m.long], [m.wide, 0], [-m.wide, 0]];
    case 'wedge': return [[0, 0], ...around(36, a => out(a, m.radius), -m.arc, m.arc), [0, 0]];
    // It ends in front of a rock, so the ground behind that stays clear: there it is safe.
    case 'ring': return around(240, a => out(a, reachOf(m, a, m.radius, m.rocks)));
  }
}
function filled(points: readonly Point[]) {
  const at: number[] = [];
  for (let i = 1; i < points.length; i++) at.push(0, 0, 0, points[i - 1]![0], 0, points[i - 1]![1], points[i]![0], 0, points[i]![1]);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** A band along a line on the ground. dash: how long each piece is, and as much is left out after it. */
export function band(points: readonly Point[], wide: number, dash = 0) {
  const at: number[] = []; let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!, [bx, bz] = points[i]!, long = Math.hypot(bx - ax, bz - az);
    if (long < 1e-5) continue;
    const dx = (bx - ax) / long, dz = (bz - az) / long, nx = -dz * wide / 2, nz = dx * wide / 2, parts = dash ? Math.max(1, Math.ceil(long / dash)) : 1;
    for (let k = 0; k < parts; k++) {
      if (dash && (Math.floor(gone / dash) + k) % 2) continue;
      const s = long * k / parts, e = long * (k + 1) / parts, x0 = ax + dx * s, z0 = az + dz * s, x1 = ax + dx * e, z1 = az + dz * e;
      at.push(x0 - nx, 0, z0 - nz, x0 + nx, 0, z0 + nz, x1 + nx, 0, z1 + nz, x0 - nx, 0, z0 - nz, x1 + nx, 0, z1 + nz, x1 - nx, 0, z1 - nz);
    }
    gone += long;
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
export const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, forceSinglePass: true, ...ON_GROUND });

/** One that is on the ground now. */
interface Shown { mark: Mark; group: THREE.Group; fill: THREE.Mesh; meshes: { mesh: THREE.Mesh; opacity: number }[]; age: number; lands: number; turns: boolean; off: number; look: string; /** Drawn as what comes (strip.ts), instead of the plain meshes. */ way?: { mesh: StripMesh; look: StripLook; side: 1 | -1 } }
/** What each strip and wedge of theirs looks like. */
const WAYS: Readonly<Record<string, StripLook>> = { stitch: 'shears', seam: 'seam', thread: 'thread', slash: 'slash', horns: 'horns', '': 'bolt', trick: 'bolt' };
const FADES = 0.22;

export class Marks {
  readonly group = new THREE.Group();
  readonly all = new Map<number, Shown>();
  /** Those that are drawn as what lands there (land-marks.ts). */
  private readonly lands = new Map<number, { mesh: ReturnType<typeof landMark>; age: number; lands: number; off: number }>();
  private readonly volts = new VoltMarks();
  /** The bolts in the areas of the two big slams. */
  private readonly storms = new Map<number, { bolts: GroundLightning; age: number; lands: number; off: number }>();
  /** sweep: how long the zaps run along a strip of lightning. calm: for people who asked for less movement. */
  constructor(private readonly sweep = 0.5, private readonly calm: () => boolean = () => false) { this.group.add(this.volts.group); }

  add(id: number, mark: Mark, lands: number, turns: boolean, look: string, side: 1 | -1 = 1) {
    if (mark.shape === 'ring' || mark.shape === 'spot' && look === 'stomp' || mark.shape === 'lane' && isZaps(look)) {
      const bolts = new GroundLightning(mark.x, mark.z, way => (mark.shape === 'ring' ? reachOf(mark, way, mark.radius, mark.rocks) : mark.shape === 'spot' ? mark.radius : 0), this.calm, mark.shape === 'lane' ? mark : null);
      this.group.add(bolts.group); this.storms.set(id, { bolts, age: 0, lands, off: -1 });
    }
    if (isVolt(look)) { this.volts.add(id, mark, lands, look); return; }
    if (mark.shape === 'ring' || LAND.on && look === 'rip') {
      const mesh = mark.shape === 'ring' ? landMark('bell', mark.x, mark.z, mark.radius, { reach: way => reachOf(mark, way, mark.radius, mark.rocks) }) : landMark('rip', mark.x, mark.z, mark.shape === 'spot' ? mark.radius : 1);
      this.group.add(mesh); this.lands.set(id, { mesh, age: 0, lands, off: -1 }); return;
    }
    const strip = mark.shape === 'wedge' && !look ? 'slash' : WAYS[look] ?? 'bolt';
    if ((LAND.on || isStorm(strip)) && (mark.shape === 'lane' || mark.shape === 'wedge')) {
      const group = new THREE.Group(), mesh = stripMesh(), { x, z } = mark; mesh.renderOrder = -4; mesh.visible = true; group.add(mesh); group.position.set(x, 0.03, z); group.rotation.y = mark.way; this.group.add(group);
      this.all.set(id, { mark, group, fill: mesh, meshes: [], age: 0, lands, turns, off: -1, look, way: { mesh, look: strip, side } }); return;
    }
    const group = new THREE.Group(), points = outline(mark), meshes: Shown['meshes'] = [];
    const lay = (shape: THREE.BufferGeometry, color: number, opacity: number, order: number) => { const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); meshes.push({ mesh, opacity }); return mesh; };
    const area = filled(points);
    lay(area, corals[2], 0.28, -5);
    const fill = lay(area, corals[2], 0.4, -4);
    lay(band(points, 0.07), golds[3], 0.95, -3);
    if (mark.shape === 'lane' && look === 'stitch') lay(band([[0, 0.2], [0, mark.long - 0.2]], 0.13, 0.34), STITCH, 0.95, -2);
    if (mark.shape === 'lane' && look === 'seam') lay(band([[0, 1], [0, mark.long - 0.1]], 0.16, 0.16), STITCH, 0.8, -2);
    // The red thread that she is about to throw.
    if (mark.shape === 'lane' && look === 'thread') { lay(band([[0, 0.8], [0, mark.long - 0.6]], 0.17, 0.4), THREAD, 1, -2); lay(band([[-0.3, mark.long - 0.75], [0, mark.long - 0.25], [0.3, mark.long - 0.75]], 0.13), THREAD, 1, -2); }
    // Which way a charge goes.
    if (mark.shape === 'lane' && (look === '' || look === 'trick')) for (let z = 1.6; z < mark.long - 0.5; z += 1.7) lay(band([[-0.42, z], [0, z + 0.42], [0.42, z]], 0.13), look ? golds[2] : golds[3], 0.75, -2);
    const { x, z } = mark; group.position.set(x, 0.05, z);
    if ('way' in mark) group.rotation.y = mark.way;
    this.group.add(group);
    this.all.set(id, { mark, group, fill, meshes, age: 0, lands, turns, off: -1, look });
  }
  off(ids: readonly number[]) { this.volts.off(ids); for (const id of ids) { const s = this.storms.get(id); if (s && s.off < 0) s.off = 0; const l = this.lands.get(id); if (l && l.off < 0) l.off = 0; const m = this.all.get(id); if (m && m.off < 0) m.off = 0; } }
  clear() { this.volts.clear(); for (const id of [...this.storms.keys()]) this.calmDown(id); for (const id of [...this.lands.keys()]) this.lift(id); for (const id of [...this.all.keys()]) this.drop(id); }
  private calmDown(id: number) { const { bolts } = this.storms.get(id)!; this.group.remove(bolts.group); bolts.dispose(); this.storms.delete(id); }
  private lift(id: number) { const { mesh } = this.lands.get(id)!; this.group.remove(mesh); mesh.material.dispose(); this.lands.delete(id); }
  private drop(id: number) { const m = this.all.get(id)!; this.group.remove(m.group); if (m.way) { m.way.mesh.geometry.dispose(); m.way.mesh.material.dispose(); } for (const { mesh } of m.meshes) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); } this.all.delete(id); }

  /** boss: where it is drawn, for the marks that turn with it. */
  frame(seconds: number, boss: { x: number; z: number; facing: number } | null) {
    this.volts.frame(seconds, this.sweep);
    for (const [id, s] of this.storms) {
      s.age += seconds; if (s.off >= 0) s.off += seconds; else if (s.age >= s.lands) s.off = 0;
      if (s.off > FADES) this.calmDown(id); else s.bolts.frame(seconds, Math.min(1, s.age / s.lands), s.off < 0);
    }
    for (const [id, l] of this.lands) {
      l.age += seconds; if (l.off >= 0) l.off += seconds; else if (l.age >= l.lands) l.off = 0;
      if (l.off > FADES) { this.lift(id); continue; }
      fillMark(l.mesh, l.age / l.lands, Math.min(1, l.age / 0.15) * (l.off < 0 ? 1 : 1 - l.off / FADES), l.age);
    }
    for (const [id, m] of this.all) {
      m.age += seconds;
      const share = Math.min(1, m.age / m.lands), grown = Math.min(1, m.age / 0.15), { mark } = m;
      if (m.turns && boss && m.age < m.lands && m.off < 0) { const from = ahead(boss, boss.facing, mark.z); m.group.position.set(from.x, 0.05, from.z); m.group.rotation.y = boss.facing + ('way' in mark ? mark.way : 0); }
      if (m.way) {
        if (m.off < 0 && share >= 1) m.off = 0; else if (m.off >= 0) m.off += seconds;
        if (m.off > FADES) { this.drop(id); continue; }
        const { mesh, look, side } = m.way, show = grown * (m.off < 0 ? 1 : 1 - m.off / FADES);
        if (mark.shape === 'lane') stretch(mesh, mark.long, mark.wide, share, show, { look, age: m.age, box: true }); else if (mark.shape === 'wedge') stretch(mesh, mark.radius, 0, share, show, { look, age: m.age, arc: mark.arc, side });
        continue;
      }
      m.group.scale.setScalar(grown);
      if (mark.shape === 'lane') m.fill.scale.set(1, 1, share); else m.fill.scale.setScalar(Math.max(0.01, share));
      if (m.off < 0 && share >= 1) m.off = 0;
      if (m.off < 0) continue;
      m.off += seconds;
      const left = 1 - m.off / FADES;
      if (left <= 0) { this.drop(id); continue; }
      for (const { mesh, opacity } of m.meshes) (mesh.material as THREE.MeshBasicMaterial).opacity = opacity * left;
    }
  }
}
