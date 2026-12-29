// The Bellwether's lightning. All of it is drawn by the shared effects (client/pack/), so what changes in LOOK there changes here too.
import * as THREE from 'three';
import { Bolt, type End } from '../../pack/bolt';
import { Effects } from '../../pack/fx';
import { LOOK } from '../../pack/look';

const E = 'lightning', BEAT = 110;
/** The Tollstorm's own is blue, from the edge in. */
export const BLUE = ['#2352d8', '#62b6ff', '#f1fbff'] as const;
/** From the world to the camera, which never turns. */
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'));
export const TOWARD = new THREE.Vector3(0, 0, 1).applyQuaternion(FACING);
const EYE = TOWARD.clone().negate(), RIGHT = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING);

/** A bolt that stays for as long as it is shown, and jumps to another shape every so often. */
class Held {
  private readonly bolts: Bolt[];
  constructor(private readonly group: THREE.Group, size: number, tints: readonly string[] | null) {
    const l = LOOK[E];
    this.bolts = [0, 1, 2].map(() => new Bolt(tints ?? [l.deep, l.bright, l.core], Array.from({ length: 146 }, Math.random), 0.068 * l.thick * l.size * size, 0.24 * l.rough * (0.7 + 0.3 * size), 2.6 * l.grain, false));
    for (const b of this.bolts) group.add(b.mesh);
  }
  show(a: End, b: End, beat: number) { this.bolts.forEach((o, i) => { o.mesh.visible = false; if (i === beat % 3) o.show(a, b, 0, 0, 1, EYE); }); }
  drop() { for (const b of this.bolts) { this.group.remove(b.mesh); b.dispose(); } }
}

export class BossLightning {
  readonly group = new THREE.Group();
  private readonly fx = new Effects(); private arms: Held[] = [];
  /** `calm`: for people who asked for less movement. */
  constructor(private readonly calm: () => boolean, blue = false) { this.fx.element = E; if (blue) this.fx.tints = BLUE; this.fx.facing.copy(FACING); this.group.add(this.fx.group); }

  /** From the sky into the ground. */
  strike(x: number, z: number, size = 1) { this.fx.strike(E, x, z, 300, size); this.fx.earth(E, x, z, size); }
  /** From the sky onto something that stands or moves there. */
  onto(at: () => End, size = 1) { const { x, z } = at(); this.fx.flash(x, 0.4, z, 2, 0.4); this.fx.arcTo(E, () => { const p = at(); return { x: p.x - RIGHT.x * 0.8, y: p.y + 7, z: p.z - RIGHT.z * 0.8 }; }, at, 300, 1.7 * size, 0, { punch: 2.4, wild: 2.2 }); }
  /** Along the ground. */
  run(a: End, b: End) { this.fx.arcTo(E, () => a, () => b, 480, 1.8, 0, { punch: 1.6 }); this.fx.shatter(b.x, b.z, Math.atan2(b.x - a.x, b.z - a.z), 1); }
  /** One more piece of a bolt that travels outward along the ground, in `run` ms. Each stays for a moment, so that the whole line lights up behind its tip. */
  travel(a: End, b: End, run: number, size = 1) { this.fx.arcTo(E, () => a, () => b, run + 330, 3.2 * size, 0, { punch: 1.7, run }); this.fx.arcTo(E, () => a, () => b, run + 200, 1.2 * size, 0.12, { wild: 1.8, run }); this.fx.flash(b.x, 0.3, b.z, 1.5, 0.22); }
  /** A small spark between two places that may move. */
  spark(a: () => End, b: () => End, size = 0.8, life = 190, bow = 0.1, more: { wild?: number; front?: number } = {}) { this.fx.arcTo(E, a, b, life, size, bow, more); }
  /** One even bolt or ray through several bodies. */
  chain(e: Parameters<Effects['chain']>[0], from: () => End, to: Parameters<Effects['chain']>[2], look: Parameters<Effects['chain']>[3]) { this.fx.chain(e, from, to, look); }
  /** On whoever it hits. */
  zap(at: () => End, size: number, front: number) { this.fx.zap(E, at, size, front); }
  /** Lines that stay, one for each pair of ends. An empty list takes them away. */
  hold(ends: readonly (readonly [End, End])[], now: number) {
    while (this.arms.length > ends.length) this.arms.pop()!.drop();
    while (this.arms.length < ends.length) this.arms.push(new Held(this.group, 1.8, this.fx.tints));
    ends.forEach(([a, b], i) => { this.arms[i]!.show(a, b, this.calm() ? 0 : Math.floor(now / BEAT) + i); this.fx.gleam({ x: (a.x + b.x) / 2, y: 0.1, z: (a.z + b.z) / 2 }, 0.45); });
  }
  /** Light on whatever is around a place, for this picture. */
  gleam(at: End, power: number) { this.fx.gleam({ x: at.x, y: at.y, z: at.z }, power); }
  frame(ms: number) { this.fx.frame(ms); }
  clear() { this.hold([], 0); this.fx.clear(); }
}
