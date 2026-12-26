// Small things that fly off when something is hit: petals, leaves, chips of wood, tufts of wool. Each sort flies and falls in its own way, so that you see what was hit.
import * as THREE from 'three';

type Range = readonly [least: number, most: number];
/** falls: how fast it is pulled down. drag: how soon it slows. sways: how far it drifts from side to side. puffs: it swells and shrinks again. shape: how long it is each way. */
interface Sort { falls: number; drag: number; up: Range; life: Range; size: Range; shape: readonly [number, number, number]; sways?: number; puffs?: boolean }
const SORTS = {
  petal: { falls: 9, drag: 2.6, up: [1.2, 3.6], life: [0.45, 0.8], size: [0.055, 0.105], shape: [1, 0.3, 1.7] },
  dust: { falls: 0, drag: 5, up: [0.5, 0.5], life: [0.25, 0.45], size: [0.09, 0.15], shape: [1, 1, 1], puffs: true },
  leaf: { falls: 2.4, drag: 2.4, up: [0.8, 2.6], life: [0.8, 1.6], size: [0.07, 0.12], shape: [1, 0.2, 1.7], sways: 0.55 },
  chip: { falls: 13, drag: 1.2, up: [1.8, 4], life: [0.4, 0.65], size: [0.05, 0.085], shape: [0.6, 0.4, 2.3] },
  drop: { falls: 14, drag: 1, up: [1.4, 3.2], life: [0.35, 0.65], size: [0.045, 0.085], shape: [1, 1.25, 1] },
  wool: { falls: 1.5, drag: 4.2, up: [0.7, 1.9], life: [0.7, 1.25], size: [0.075, 0.14], shape: [1, 0.85, 1.1], sways: 0.3 },
  spore: { falls: -0.3, drag: 4, up: [0.3, 1], life: [0.55, 1], size: [0.05, 0.1], shape: [1, 1, 1], sways: 0.35, puffs: true },
} as const satisfies Record<string, Sort>;
export type BitSort = keyof typeof SORTS;

interface Bit { sort: Sort; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; spin: number; color: THREE.Color }
const MOST = 220;
const within = ([least, most]: Range) => least + Math.random() * (most - least);

export class Bits {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Bit[] = [];
  private readonly spot = new THREE.Object3D();
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MOST);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1;
  }
  /** dir and spread: which way they fly, in radians. y: how high they start. wide: how far around the place they start. */
  throw(sort: BitSort, count: number, x: number, z: number, dir: number, spread: number, speed: number, colors: readonly number[], y = sort === 'dust' ? 0.08 : 0.6, wide = 0) {
    const own: Sort = SORTS[sort];
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.45 + Math.random() * 0.7), off = wide * Math.sqrt(Math.random()), around = Math.random() * 7;
      if (this.list.length >= MOST) this.list.shift();
      this.list.push({
        sort: own, x: x + Math.sin(around) * off, y, z: z + Math.cos(around) * off, vx: Math.sin(a) * v, vy: within(own.up), vz: Math.cos(a) * v,
        age: 0, life: within(own.life), size: within(own.size), spin: 7 + Math.random() * 9, color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]),
      });
    }
  }
  frame(seconds: number) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i]!.age += seconds) > this.list[i]!.life) this.list.splice(i, 1);
    this.list.forEach((b, i) => {
      const { falls, drag, shape, sways = 0, puffs } = b.sort, slows = Math.exp(-seconds * drag);
      b.vy -= falls * seconds; b.vx *= slows; b.vz *= slows;
      // What drifts is held up by the air.
      if (sways) b.vy = Math.max(b.vy, -1.1);
      const drift = sways * Math.sin(b.age * 5 + b.spin * 3) * seconds;
      b.x += b.vx * seconds + drift; b.z += b.vz * seconds - drift; b.y = Math.max(0.04, b.y + b.vy * seconds);
      const left = 1 - b.age / b.life, size = b.size * (puffs ? Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * (1 - left))) : Math.min(1, left * 2.2)), turn = b.age * b.spin * (sways ? 0.5 : 1);
      this.spot.position.set(b.x, b.y, b.z); this.spot.rotation.set(turn, turn * 0.6, 0); this.spot.scale.set(size * shape[0], size * shape[1], size * shape[2]);
      this.spot.updateMatrix(); this.mesh.setMatrixAt(i, this.spot.matrix); this.mesh.setColorAt(i, b.color);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
