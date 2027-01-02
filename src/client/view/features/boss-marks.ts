// Where a boss is about to hit, drawn on the ground: a red shape that fills up until the hit lands, and blue lightning for the Tollstorm.
// All of them come from the same shapes as the rules, so what looks safe is safe.
import * as THREE from 'three';
import { ahead, reachOf, type Mark } from '../../../rules/features/bosses/marks';
import { ON_GROUND } from '../ink';
import { dropMark, fillMark, landMark, type LandMesh } from './land-marks';
import { stretch, stripMesh, type StripLook, type StripMesh } from './strip';
import { GroundLightning } from './ground-lightning';
import { GroundPower, type Power } from './ground-power';
import { isVolt, isZaps, VoltMarks } from './volt-marks';

export const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, forceSinglePass: true, ...ON_GROUND });

/** A strip or a fan that is on the ground now. */
interface Shown { mark: Extract<Mark, { shape: 'lane' | 'wedge' }>; group: THREE.Group; mesh: StripMesh; look: StripLook; side: 1 | -1; age: number; lands: number; turns: boolean; off: number }
/** What each strip and wedge of theirs looks like. */
const WAYS: Readonly<Record<string, StripLook>> = { stitch: 'shears', seam: 'seam', thread: 'thread', slash: 'slash', horns: 'horns', charge: 'charge', '': 'bolt', trick: 'bolt' };
const FADES = 0.22;

export class Marks {
  readonly group = new THREE.Group();
  readonly all = new Map<number, Shown>();
  /** Those that are drawn as what lands there (land-marks.ts). */
  readonly lands = new Map<number, { mesh: LandMesh; age: number; lands: number; off: number }>();
  private readonly volts = new VoltMarks();
  /** Those of Brightbeard and the Pandragon, which build up in the ground. */
  readonly powers = new GroundPower();
  /** The bolts in the areas of the two big slams. */
  private readonly storms = new Map<number, { bolts: GroundLightning; age: number; lands: number; off: number }>();
  /** sweep: how long the zaps run along a strip of lightning. calm: for people who asked for less movement. */
  constructor(private readonly sweep = 0.5, private readonly calm: () => boolean = () => false) { this.group.add(this.volts.group, this.powers.group); }

  add(id: number, mark: Mark, lands: number, turns: boolean, look: string, side: 1 | -1 = 1, power: Power | null = null) {
    if (power) { this.powers.add(id, mark, lands, power); return; }
    // A ring that is safe in its middle: Brightbeard's shield.
    if (mark.shape === 'ring' && look === 'hole') {
      const mesh = landMark('outer', mark.x, mark.z, mark.radius, { from: mark.safe?.[0]?.radius ?? 0, deep: 2.5 });
      this.group.add(mesh); this.lands.set(id, { mesh, age: 0, lands, off: -1 }); return;
    }
    /** All around, but for a circle in the middle, in the plain red of every warning. */
    const hole = mark.shape === 'ring' && look === 'tide' ? mark.safe?.[0]?.radius ?? 0 : 0;
    if (mark.shape === 'ring' && !hole || mark.shape === 'spot' && look === 'stomp' || mark.shape === 'lane' && isZaps(look)) {
      const bolts = new GroundLightning(mark.x, mark.z, way => (mark.shape === 'ring' ? reachOf(mark, way, mark.radius, mark.rocks) : mark.shape === 'spot' ? mark.radius : 0), this.calm, mark.shape === 'lane' ? mark : null);
      this.group.add(bolts.group); this.storms.set(id, { bolts, age: 0, lands, off: -1 });
    }
    if (isVolt(look)) { this.volts.add(id, mark, lands, look); return; }
    if (mark.shape === 'ring' || mark.shape === 'spot') {
      const mesh = hole ? landMark('plain', mark.x, mark.z, mark.radius, { hole }) : mark.shape === 'ring' ? landMark('bell', mark.x, mark.z, mark.radius, { deep: look === 'thunder' ? 1.8 : 1, reach: way => reachOf(mark, way, mark.radius, mark.rocks) }) : landMark('rip', mark.x, mark.z, mark.radius);
      this.group.add(mesh); this.lands.set(id, { mesh, age: 0, lands, off: -1 }); return;
    }
    const strip = mark.shape === 'wedge' && !look ? 'slash' : WAYS[look] ?? 'bolt';
    const group = new THREE.Group(), mesh = stripMesh(), { x, z } = mark; mesh.renderOrder = -4; mesh.visible = true; group.add(mesh);
    group.position.set(x, 0.03, z); group.rotation.y = mark.way; this.group.add(group);
    this.all.set(id, { mark, group, mesh, look: strip, side, age: 0, lands, turns, off: -1 });
  }
  off(ids: readonly number[]) { this.volts.off(ids); this.powers.off(ids); for (const id of ids) { const s = this.storms.get(id); if (s && s.off < 0) s.off = 0; const l = this.lands.get(id); if (l && l.off < 0) l.off = 0; const m = this.all.get(id); if (m && m.off < 0) m.off = 0; } }
  clear() { this.volts.clear(); this.powers.clear(); for (const id of [...this.storms.keys()]) this.calmDown(id); for (const id of [...this.lands.keys()]) this.lift(id); for (const id of [...this.all.keys()]) this.drop(id); }
  private calmDown(id: number) { const { bolts } = this.storms.get(id)!; this.group.remove(bolts.group); bolts.dispose(); this.storms.delete(id); }
  private lift(id: number) { const { mesh } = this.lands.get(id)!; this.group.remove(mesh); dropMark(mesh); this.lands.delete(id); }
  private drop(id: number) { const { group, mesh } = this.all.get(id)!; this.group.remove(group); mesh.geometry.dispose(); mesh.material.dispose(); this.all.delete(id); }

  /** boss: where it is drawn, for the marks that turn with it. */
  frame(seconds: number, boss: { x: number; z: number; facing: number } | null) {
    this.volts.frame(seconds, this.sweep); this.powers.frame(seconds);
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
      const share = Math.min(1, m.age / m.lands), { mark, mesh, look, side } = m;
      if (m.turns && boss && m.age < m.lands && m.off < 0) { const from = ahead(boss, boss.facing, mark.z); m.group.position.set(from.x, 0.05, from.z); m.group.rotation.y = boss.facing + mark.way; }
      if (m.off < 0 && share >= 1) m.off = 0; else if (m.off >= 0) m.off += seconds;
      if (m.off > FADES) { this.drop(id); continue; }
      const show = Math.min(1, m.age / 0.15) * (m.off < 0 ? 1 : 1 - m.off / FADES);
      if (mark.shape === 'lane') stretch(mesh, mark.long, mark.wide, share, show, { look, age: m.age, box: true }); else stretch(mesh, mark.radius, 0, share, show, { look, age: m.age, arc: mark.arc, side });
    }
  }
}
