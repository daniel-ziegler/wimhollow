// What shows where the thrown ghost of the Nightglass Shield is, also between trees: the way that it flew, a burst of splinters where it hits and where it comes to rest, a thread of light to whoever can dash to it, and its way back if nobody does.
// All of it is drawn over whatever stands in front of it, because a dark shield that is gone in a quarter of a second can't be followed behind branches. The ghost itself is in nightglass-ghosts.ts.
import * as THREE from 'three';
import { clamp, smooth } from '../../../rules/numbers';
import { NIGHT_LIGHT, NIGHTGLASS } from '../../makings/nightglass';
import { share } from '../../others';
import { tuned } from '../../tune';

const LOOKS = tuned('nightglass_shield', 'The way of the throw', { stays: 430, wide: 0.62, strong: 0.95, thread: 0.75, star: 1.5 },
  { stays: ['How long its way stays there, ms', 100, 1200], wide: ['How wide that is, tiles', 0.1, 1.5], strong: ['How strong that is', 0, 1], thread: ['How strong the thread to it is', 0, 1], star: ['How far the splinters fly, tiles', 0.3, 3] });
interface Spot { x: number; z: number }
/** How many pieces a way has, and across it: nothing, the dark, its light, the dark, nothing. */
const PARTS = 28, ACROSS = [[-1, 0, 0], [-0.62, 0.8, 0], [-0.26, 1, 1], [0.26, 1, 1], [0.62, 0.8, 0], [1, 0, 0]] as const;
const DARK = new THREE.Color(NIGHTGLASS.DEEP), LIGHT = new THREE.Color(NIGHT_LIGHT[1]), CORE = new THREE.Color(NIGHT_LIGHT[2]);
const over = (more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...more });

/** One splinter, a tile long, from its thick end to its point. */
const splinter = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.07, 0, 0.3, 0, 0, 1, 0.07, 0, 0.3], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
/** ms: how long it is there. wide: how far its splinters fly. dir: where most of them go, or null for all around. */
interface Star { at: number; ms: number; x: number; z: number; high: number; wide: number; dir: number | null; turn: number; strong: number }
const MOST = 160, RAYS = 11;

export class ThrowTrails {
  readonly group = new THREE.Group();
  private readonly strips: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private used = 0;
  private readonly rays = new THREE.InstancedMesh(splinter(), over(), MOST);
  private stars: Star[] = [];
  constructor() {
    this.rays.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.rays.frustumCulled = false; this.rays.renderOrder = 13; this.rays.count = 0; this.group.add(this.rays);
  }
  clear() { this.stars = []; }
  /** Call before everything else in a picture. */
  begin() { this.used = 0; }
  /** A streak along a straight line. wide and strong: at each part of it, from 0 at its beginning to 1 at its end. */
  streak(from: Spot, to: Spot, high: number, wide: (s: number) => number, strong: (s: number) => number) {
    const i = this.used++; let mesh = this.strips[i];
    if (!mesh) {
      const g = new THREE.BufferGeometry(), many = (PARTS + 1) * ACROSS.length, index: number[] = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(many * 4), 4));
      for (let p = 0; p < PARTS; p++) for (let a = 0; a < ACROSS.length - 1; a++) { const n = p * ACROSS.length + a, m = n + ACROSS.length; index.push(n, m, n + 1, n + 1, m, m + 1); }
      g.setIndex(index); mesh = this.strips[i] = new THREE.Mesh(g, over({ vertexColors: true })); mesh.frustumCulled = false; mesh.renderOrder = 11; this.group.add(mesh);
    }
    const far = Math.hypot(to.x - from.x, to.z - from.z) || 1, ox = (to.z - from.z) / far, oz = -(to.x - from.x) / far, place = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, color = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let p = 0, n = 0; p <= PARTS; p++) {
      const s = p / PARTS, x = from.x + (to.x - from.x) * s, z = from.z + (to.z - from.z) * s, w = wide(s) / 2, much = strong(s);
      for (const [off, alpha, light] of ACROSS) { const c = light ? LIGHT : DARK; place.setXYZ(n, x + ox * off * w, high, z + oz * off * w); color.setXYZW(n++, c.r, c.g, c.b, alpha * much); }
    }
    place.needsUpdate = color.needsUpdate = true; mesh.material.opacity = share(); mesh.visible = true;
  }
  /** The way that it flew. Each part of it fades by itself, so its beginning goes first. ago: how long ago it passed a place so many tiles from `from`. */
  way(from: Spot, to: Spot, high: number, ago: (on: number) => number, big = 1) {
    const far = Math.hypot(to.x - from.x, to.z - from.z), left = (s: number) => 1 - clamp(ago(s * far) / LOOKS.stays);
    if (far > 0.1) this.streak(from, to, high, s => LOOKS.wide * big * (0.25 + 0.75 * left(s)) * Math.min(1, 0.3 + s * 3), s => LOOKS.strong * smooth(left(s)));
  }
  /** A thin thread of light from its owner to where it waits, with beads of light that run along it. */
  thread(from: Spot, to: Spot, high: number, now: number, strong: number) {
    const far = Math.hypot(to.x - from.x, to.z - from.z); if (far < 1.2 || strong <= 0) return;
    const bead = (s: number) => Math.max(0, Math.cos((s * far / 1.6 - now / 420) * Math.PI * 2)) ** 4, ends = (s: number) => clamp((s * far - 0.4) / 0.5) * clamp(((1 - s) * far - 0.3) / 0.5);
    this.streak(from, to, high, s => 0.16 + 0.24 * bead(s), s => LOOKS.thread * strong * ends(s) * (0.45 + 0.55 * bead(s)));
  }
  /** Splinters of light that fly apart. */
  star(at: Spot, now: number, size: number, dir: number | null = null, high = 0.55) { this.stars.push({ at: now, ms: dir === null ? 300 : 230, x: at.x, z: at.z, high, wide: LOOKS.star * size, dir, turn: Math.random() * 6, strong: share() }); }
  /** Call after everything else in a picture. */
  end(now: number) {
    for (let i = this.used; i < this.strips.length; i++) this.strips[i]!.visible = false;
    this.stars = this.stars.filter(s => now - s.at < s.ms);
    let n = 0;
    for (const s of this.stars) {
      const q = clamp((now - s.at) / s.ms), goes = 1 - (1 - q) ** 3, left = 1 - q ** 2;
      for (let i = 0; i < RAYS && n < MOST; i++, n++) {
        const even = i / RAYS, r = Math.sin(i * 12.9 + s.turn * 7) * 0.5 + 0.5, a = s.dir === null ? s.turn + even * Math.PI * 2 + (r - 0.5) * 0.3 : s.dir + (even - 0.5) * 1.7 * (0.6 + 0.4 * r), much = s.wide * (0.55 + 0.45 * r);
        const long = much * 0.75 * left * Math.min(1, q * 8 + 0.25), on = much * goes * 0.6 + 0.1;
        PLACE.compose(AT.set(s.x + Math.sin(a) * on, s.high + 0.25 * r * goes, s.z + Math.cos(a) * on), TURN.setFromEuler(EULER.set(-0.25 * r, a, 0, 'YXZ')), SIZE.set((1 + 0.9 * r) * left * Math.sqrt(s.wide) * Math.sqrt(s.strong), 1, Math.max(0.001, long * s.strong)));
        this.rays.setMatrixAt(n, PLACE); this.rays.setColorAt(n, i % 3 ? LIGHT : CORE);
      }
    }
    this.rays.count = n; this.rays.visible = n > 0; this.rays.instanceMatrix.needsUpdate = true; if (this.rays.instanceColor) this.rays.instanceColor.needsUpdate = true;
  }
}
const PLACE = new THREE.Matrix4(), AT = new THREE.Vector3(), TURN = new THREE.Quaternion(), EULER = new THREE.Euler(), SIZE = new THREE.Vector3();
