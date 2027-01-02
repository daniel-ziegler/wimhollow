// What is loose around a weapon, for an element that `wears` something (POWERS in client/makings/matter.ts): leaves in moving air, ice in cold mist, dark smoke or motes of light, and soft torn wisps that stream off the blade.
// Each of them hangs on the air around the blade as if on a loose spring. So a swing drags them behind it, those that fall too far behind fly off by themselves, and new ones are picked up.
import * as THREE from 'three';
import { isWeapon } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Light, Wears } from '../../makings/matter';
import { silhouetteOf } from '../../pack/silhouette';
import { SIZE, wielded } from '../people';
import { FACING } from '../features/combat';
import { aboveYou, yours } from '../mountain/ground';
import { LEAF, tinted } from './burst';
import type { Tint } from './looks';
import type { Wind } from './wind';
import { shareOf } from '../../others';

/** pull: how strongly the air around the blade holds them, at rest and in a swing. slows: how much it slows them. lets: how far behind they let go, in tiles. fastest: in tiles a second, once they have.
 * around: how far from the blade they circle, and turns: how fast, in radians a second. climbs: how much of the blade they rise along in a second. each: how many for each tile of blade, besides `least`. */
const AIR = { rest: 58, swing: 34, slows: 6.5, lets: 0.85, fastest: 5.5, around: [0.13, 0.27], turns: [2.2, 4], climbs: 0.14, least: 5, each: 5.5, most: 14 } as const;
/** A blade that is faster than this, in tiles a second, tears the wisps off, because a swing has the wind of its weapon. */
const TEARS = 4.5;
/** How fast its wisps are back with the weapon once a slash is over, in seconds. */
const SETTLES = 0.06;

/** The faint light around each of them: how much wider than the thing itself, and at least how wide, in tiles. */
const HALO = { wide: 2.6, least: 0.12 } as const;
const halo = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color() }, uStrong: { value: 0 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
  // It runs out before the edge of its card.
  fragmentShader: 'uniform vec3 uColor; uniform float uStrong; varying vec2 vAt; void main() { float a = max(0., 1. - length(vAt) * 1.05); gl_FragColor = vec4(uColor, a * a * uStrong); }',
});

const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);
const V = () => new THREE.Vector3();
const axis = V(), across = V(), deep = V(), to = V(), pull = V(), low = V(), high = V(), spot = new THREE.Object3D(), size = V(), drift = V(), creep = V(), along = V();

/** q: where along the blade, from 0 to 1. grown: from 0, just picked up, to 1. free: how long it has been flying by itself, in seconds, or -1. */
interface One { p: THREE.Vector3; v: THREE.Vector3; q: number; way: number; turns: number; far: number; grown: number; free: number; lasts: number; spin: number; sort: Light; part: number }
/** from: where the weapon was in the last picture, for wisps that creep along it. */
interface Wisp { from?: THREE.Vector3; q: number; way: number; seed: number; gone: number; points: { p: THREE.Vector3; at: number; gone: number }[] }

export class Carried {
  readonly group = new THREE.Group();
  private readonly mesh = new THREE.InstancedMesh(LEAF, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), AIR.most);
  private readonly halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), halo(), AIR.most);
  private all: One[] = []; private wisps: Wisp[] = [];
  private who = 0; private ms = 0; private clock = 0; private roused = 0; private slashing = false; /** How far its wisps are left behind in the air, from 0 to 1. Only a real slash does that. */ private loose = 0; private fresh = false; private worn: Wears | null = null; private tint: Tint | null = null;
  constructor(private readonly wind: Wind) {
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color());
    this.halos.frustumCulled = false; this.halos.count = 0; this.halos.renderOrder = 1;
    // The weapon has its place only after everyone is posed, as for the coat of the other elements (pack/edge.ts).
    const follower = new THREE.Object3D(); follower.updateMatrixWorld = () => this.follow();
    this.group.add(follower, this.halos, this.mesh);
  }
  end() { this.all = []; this.mesh.count = this.halos.count = 0; this.fresh = false; for (const w of this.wisps) { w.points = []; delete w.from; } }
  dispose() { this.mesh.dispose(); (this.mesh.material as THREE.Material).dispose(); this.halos.dispose(); this.halos.geometry.dispose(); this.halos.material.dispose(); }
  /** ms: since the last picture, and 0 while a blow stands still. roused: from 0, at rest, to 1 in a swing. slashing: whether it is in the real slash of it. */
  frame(worn: Wears, who: number, roused: number, ms: number, tint: Tint, slashing: boolean) {
    if (worn !== this.worn) {
      this.worn = worn; this.all = []; const many = worn.wisps?.many ?? 0;
      this.wisps = Array.from({ length: many }, (_, i) => ({ q: 0.95 - 0.8 * i / Math.max(1, many), way: i * 2.1, seed: Math.random(), gone: 0, points: [] }));
    }
    if (!this.all.length) this.all = Array.from({ length: AIR.most }, (_, i) => this.one(worn.things, i));
    this.who = who; this.roused = roused; this.slashing = slashing; this.ms += ms; this.tint = tint; this.fresh = true;
  }
  private one(sorts: readonly Light[], i: number): One {
    let n = Math.random() * sorts.reduce((sum, s) => sum + s.part, 0); const sort = sorts.find(s => (n -= s.part) <= 0) ?? sorts[0]!;
    this.mesh.setColorAt(i, new THREE.Color(sort.colors[Math.floor(Math.random() * sort.colors.length)])); this.mesh.instanceColor!.needsUpdate = true;
    return { p: V(), v: V(), q: Math.random(), way: Math.random() * 6.3, turns: between(AIR.turns), far: between(AIR.around), grown: 0, free: -1, lasts: 0.6 + 0.4 * Math.random(), spin: 3 + 4 * Math.random(), sort, part: Math.random() };
  }
  /** Where the air at this height of the blade is, a little beside it. */
  private place(parts: readonly (readonly [number, number])[], joint: THREE.Object3D, which: number, q: number, way: number, far: number) {
    const [from, till] = parts[Math.floor(which * parts.length) % parts.length]!; low.set(0, from / SIZE, 0).applyMatrix4(joint.matrixWorld); high.set(0, till / SIZE, 0).applyMatrix4(joint.matrixWorld);
    // As high above the ground as it is, because all of this is lifted once more on the mountain.
    low.y -= yours.lift; high.y -= yours.lift;
    axis.subVectors(high, low).normalize(); across.set(-axis.z, 0, axis.x); if (across.lengthSq() < 1e-4) across.set(1, 0, 0); across.normalize(); deep.crossVectors(axis, across);
    return to.lerpVectors(low, high, q).addScaledVector(across, Math.cos(way) * far).addScaledVector(deep, Math.sin(way) * far);
  }
  private follow() {
    const held = this.fresh ? wielded.get(this.who) : undefined; if (!this.fresh) return;
    this.fresh = false;
    if (!held || !isWeapon(held.item) || held.drawn < 0.35) { this.end(); return; }
    const { joint, shape } = held, { parts } = silhouetteOf(held.item, shape), long = parts.reduce((sum, [a, b]) => sum + b - a, 0), worn = this.worn!, many = Math.min(AIR.most, Math.round((AIR.least + AIR.each * long) * worn.many));
    joint.updateWorldMatrix(true, false); drift.fromArray(worn.drift);
    const seconds = Math.min(0.1, this.ms / 1000), steps = Math.max(1, Math.ceil(seconds / 0.012)), dt = seconds / steps, hold = AIR.rest + (AIR.swing - AIR.rest) * this.roused; this.clock += this.ms; this.ms = 0;
    for (let i = 0; i < many; i++) {
      const o = this.all[i]!; o.q += AIR.climbs * seconds; o.way += o.turns * (1 + 0.8 * this.roused) * seconds;
      if (o.q > 1) { o.q = 0; if (o.free < 0) o.free = 0; }
      if (o.free >= 0 && (o.free += seconds) > o.lasts) { o.free = -1; o.grown = 0; o.q = Math.random(); }
      if (o.free < 0) this.place(parts, joint, o.part, o.q, o.way, o.far * (1 + 0.3 * Math.sin(o.way * 0.7 + o.spin)));
      if (o.free < 0 && (!o.grown || o.p.distanceToSquared(to) > 9)) { o.p.copy(to); o.v.set(0, 0, 0); o.grown = 0; }
      o.grown = Math.min(1, o.grown + seconds * 3.5);
      for (let s = 0; s < steps && seconds; s++) {
        if (o.free < 0) { pull.subVectors(to, o.p).multiplyScalar(hold * dt); o.v.add(pull).multiplyScalar(Math.exp(-AIR.slows * dt)); }
        // By itself it goes along with the air, sways, and sinks or rises.
        else { pull.copy(drift); pull.y = -worn.sinks; pull.x += 0.9 * Math.sin(o.free * 6 + o.spin); pull.z += 0.7 * Math.cos(o.free * 5 + o.spin); o.v.lerp(pull, 1 - Math.exp(-2.6 * dt)); }
        o.p.addScaledVector(o.v, dt);
      }
      if (o.free < 0 && o.p.distanceTo(to) > AIR.lets) { o.free = 0; o.v.clampLength(0, AIR.fastest); }
      o.p.y = Math.max(o.p.y, aboveYou(o.p.x, o.p.z) + 0.04);
      const left = o.free < 0 ? 1 : Math.min(1, (1 - o.free / o.lasts) * 2.5), t = this.clock / 1000 * o.spin * (o.free < 0 ? 0.6 : 1);
      // Fast ones point the way they fly.
      spot.position.copy(o.p); spot.rotation.set(t * 0.8 + o.part * 6, Math.atan2(o.v.x, o.v.z) + 0.5 * Math.sin(t), t * 0.5);
      size.set(o.sort.shape[0], 1, o.sort.shape[1]).multiplyScalar(o.sort.size * (0.8 + 0.4 * o.part) * Math.sqrt(shareOf(this.who)) * Math.max(1e-4, o.grown * clamp(left))); spot.scale.copy(size); spot.updateMatrix(); this.mesh.setMatrixAt(i, spot.matrix);
      if (worn.glows) { spot.quaternion.copy(FACING); spot.scale.setScalar(size.y < 2e-4 ? 1e-4 : Math.max(HALO.least, o.sort.size * HALO.wide) * o.grown * clamp(left)); spot.updateMatrix(); this.halos.setMatrixAt(i, spot.matrix); }
    }
    this.mesh.count = many; this.mesh.instanceMatrix.needsUpdate = true; this.halos.count = worn.glows ? many : 0;
    if (worn.glows) { this.halos.instanceMatrix.needsUpdate = true; const { uColor, uStrong } = this.halos.material.uniforms; (uColor!.value as THREE.Color).set(worn.glows.color).convertLinearToSRGB(); uStrong!.value = worn.glows.bits * shareOf(this.who); }
    this.stream(parts, joint, seconds);
  }
  /** The wisps: in a slash each point of them stays in the air where the blade left it, and goes along with the air. Otherwise they come along with the weapon, or they would be a trail where nothing cuts. */
  private stream(parts: readonly (readonly [number, number])[], joint: THREE.Object3D, seconds: number) {
    const { clock } = this, of = this.worn!.wisps; if (!of) return;
    this.loose = this.slashing ? 1 : this.loose * Math.exp(-seconds / SETTLES);
    const tint: Tint = of.air ? tinted(of.air) : this.tint!;
    this.wisps.forEach((w, i) => {
      w.way += (1.5 + 0.5 * i) * seconds; this.place(parts, joint, (i + 0.5) / of.many, w.q, w.way, 0.05);
      const goes = of.creeps ? creep.copy(axis).multiplyScalar(of.creeps).lerp(drift, this.roused) : drift, sways = of.creeps ? 0.15 + 0.85 * this.roused : 1;
      const last = w.points.at(-1);
      if (w.from) { along.subVectors(to, w.from).multiplyScalar(1 - this.loose); if (along.lengthSq() < 4) for (const o of w.points) o.p.add(along); }
      (w.from ??= V()).copy(to);
      const moved = last ? last.p.distanceTo(to) : 0; if (moved > TEARS * Math.max(seconds, 0.001) + 0.02) w.points = [];
      w.gone += moved + (of.creeps ?? 0) * (1 - this.roused) * seconds; if (seconds) w.points.push({ p: to.clone(), at: clock, gone: w.gone });
      w.points = w.points.filter(({ at }) => clock - at < of.lasts);
      const lively = 0.5 + 0.5 * Math.sin(clock / 900 + i * 2.4);
      for (const o of w.points) { const old = (clock - o.at) / of.lasts; o.p.addScaledVector(goes, seconds * (0.7 + 0.6 * old)); o.p.y += Math.sin(old * 7 + clock / 260 + i * 2) * 0.35 * sways * old * seconds; o.p.z += Math.cos(old * 6 + clock / 330 + i) * 0.4 * sways * old * seconds; }
      // They come and go.
      const strong = shareOf(this.who) * of.strong * (0.25 + 0.75 * lively);
      if (w.points.length > 2) this.wind.ribbon(w.points.map(({ p, at, gone }) => { const old = (clock - at) / of.lasts; return { p, gone, age: 0.1 + 0.75 * old, wide: of.wide * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * old)) ** 0.7 * (0.7 + 0.3 * lively) }; }), strong, w.seed, tint);
    });
  }
}
