// Life, in the colors settled in the effects playground: green fireflies. They stream from a healer to a friend, and circle whoever was made to glow.
import * as THREE from 'three';
import { Ribbon } from './grudge-effects';

/** From the edge in. */
const LIFE = ['#3aae1e', '#83ea3e', '#cbff94', '#f9ffee'] as const;
const STREAM = 30, AROUND = 9, MOST = 360;
const spread = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
export interface Spot { x: number; y: number; z: number }

/** All the fireflies of one picture. Call `begin`, then `stream` and `circle` for whoever has them, then `end`. */
export class Fireflies {
  readonly group = new THREE.Group();
  private readonly rims: THREE.InstancedMesh;
  private readonly hearts: THREE.InstancedMesh;
  private readonly beams: Ribbon[] = [];
  private readonly put = new THREE.Matrix4();
  private count = 0;
  private used = 0;
  constructor(private readonly eye: THREE.Vector3) {
    const ball = new THREE.SphereGeometry(1, 10, 8), of = (color: string, order: number) => {
      const mesh = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }), MOST);
      mesh.frustumCulled = false; mesh.renderOrder = order; this.group.add(mesh);
      return mesh;
    };
    this.rims = of(LIFE[1], 20); this.hearts = of(LIFE[3], 21);
    this.end();
  }
  begin() { this.count = this.used = 0; }
  end() {
    for (const mesh of [this.rims, this.hearts]) { mesh.count = this.count; mesh.instanceMatrix.needsUpdate = true; }
    this.beams.forEach((beam, i) => { if (i >= this.used) beam.mesh.visible = false; });
  }
  private fly(x: number, y: number, z: number, size: number) {
    if (this.count >= MOST || size < 0.004) return;
    this.put.makeScale(size, size, size).setPosition(x, y, z); this.rims.setMatrixAt(this.count, this.put);
    // The bright heart is a little closer to the camera.
    this.put.makeScale(size * 0.55, size * 0.55, size * 0.55).setPosition(x - this.eye.x * size, y - this.eye.y * size, z - this.eye.z * size); this.hearts.setMatrixAt(this.count++, this.put);
  }
  /** From one place to another. shown: 0 to 1. pulse: 0 to 1 while a wave of health runs along it, or less than 0. now: milliseconds. */
  stream(from: Spot, to: Spot, now: number, shown: number, pulse: number, seed: number) {
    const long = Math.hypot(to.x - from.x, to.z - from.z), lift = 0.18 + long * 0.07, sideX = (to.z - from.z) / (long || 1), sideZ = -(to.x - from.x) / (long || 1);
    const path = (t: number) => { const sway = Math.sin(t * 5 - now / 420 + seed) * 0.09 * Math.sin(t * Math.PI); return new THREE.Vector3(from.x + (to.x - from.x) * t + sideX * sway, from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * lift, from.z + (to.z - from.z) * t + sideZ * sway); };
    const near = (t: number) => (pulse < 0 ? 0 : Math.exp(-(((t - pulse) * 6) ** 2)));
    let beam = this.beams[this.used];
    if (!beam) { this.beams.push(beam = new Ribbon(LIFE, 19)); this.group.add(beam.mesh); }
    this.used++;
    beam.show(path, 0, shown, t => 0.028 + 0.05 * near(t), this.eye);
    for (let i = 0; i < STREAM; i++) {
      const t = (spread(i + seed) + now / 1000 * (0.45 + 0.3 * spread(i * 3 + 1))) % 1;
      if (t > shown) continue;
      const p = path(t), turn = i * 2.4 + now / 260, off = (0.05 + 0.13 * spread(i * 7 + 2)) * Math.sin(t * Math.PI);
      this.fly(p.x + sideX * Math.cos(turn) * off, p.y + Math.sin(turn) * off, p.z + sideZ * Math.cos(turn) * off, (0.026 + 0.026 * spread(i * 5 + 3)) * (1 + near(t)) * Math.min(1, t * 8, (1 - t) * 8));
    }
  }
  /** Around someone who stands at x, z. shown: 0 to 1. */
  circle(x: number, z: number, now: number, shown: number, seed: number) {
    for (let i = 0; i < AROUND; i++) {
      const turn = i / AROUND * Math.PI * 2 + now / 900 + seed, rise = (spread(i * 3 + seed) + now / 2600) % 1, out = 0.42 + 0.08 * Math.sin(now / 500 + i * 2);
      this.fly(x + Math.sin(turn) * out, 0.15 + rise * 1.15, z + Math.cos(turn) * out, 0.036 * shown * Math.sin(rise * Math.PI) * (0.75 + 0.25 * Math.sin(now / 170 + i * 5)));
    }
  }
}
