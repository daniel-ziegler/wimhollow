// What a weapon or a dash takes off the ground where something grows: blades of grass, scraps of leaves, petals, and crumbs of earth. Grass has the color of the spot it grew on, and is in the light there. Whatever else flies off is in features/bits.ts.
import * as THREE from 'three';
import { fewer, small } from '../../others';

/** One blade of a plant: where it grew, and the plant's own color, or null for grass, which has the color of its spot. */
export interface Grown { x: number; z: number; leaf: number | null }
/** Each sort: how long and wide it is, in tiles, how long it stays, in seconds, how much of a leaf it is, with a point at both ends, how fast it falls and at most sinks, and how hard it is thrown up. */
const SORTS = {
  blade: { long: [0.32, 0.5], wide: [0.075, 0.1], life: [0.7, 1.15], leafy: 0, falls: 4.2, sinks: 1.2, up: [1, 2.6] },
  leaf: { long: [0.16, 0.26], wide: [0.09, 0.135], life: [0.75, 1.3], leafy: 1, falls: 3.6, sinks: 0.85, up: [1.2, 3] },
  petal: { long: [0.13, 0.19], wide: [0.1, 0.14], life: [0.8, 1.3], leafy: 1, falls: 3.2, sinks: 0.7, up: [1, 2.6] },
  crumb: { long: [0.09, 0.15], wide: [0.08, 0.12], life: [0.45, 0.7], leafy: 0.5, falls: 9, sinks: 9, up: [1.8, 3.4] },
} as const;
export type ClippingSort = keyof typeof SORTS;
interface Clipping { sort: ClippingSort; tone: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; fromX: number; fromZ: number; age: number; life: number; long: number; wide: number; turn: number; spin: number; bend: number; leaf: THREE.Color | null }

const MOST = 220, STEPS = 5, NUMBERS = 14;
/** How much the air holds them back. */
const DRAG = 2.6;
/** The paint makes everything lighter, so that grass shows over grass. What has a color of its own is darker before that. */
const OWN = { blade: 1, leaf: 1, petal: 0.72, crumb: 0.62 } as const;
const within = ([least, most]: readonly [number, number]) => least + Math.random() * (most - least);

/** Needs the paint's TURF and VIEW. A blade lies in the plane of the screen, as the grass on the ground does, and tips toward it and away as it tumbles. */
export const CLIPPING_VERTEX = /* glsl */`in vec4 aAt, aLook; in vec3 aLeaf, aSize; out vec3 vColor; out float vMist, vUp, vAcross; flat out vec3 vLight;
void main() {
  float up = position.y, side = position.x*mix(1. - up*up, 3.6*up*(1. - up) + .1, aSize.z)*aSize.y, along = (up - .5)*aSize.x, c = cos(aLook.x), s = sin(aLook.x);
  vec2 flat2 = vec2(side + aLook.z*(up - .5)*(up - .5)*aSize.x, along*mix(.6, 1., abs(cos(aLook.y)))); flat2 = mat2(c, s, -s, c)*flat2;
  vec3 at = aAt.xyz, w = at + uRight*flat2.x + uUp*flat2.y; vec2 from = vec2(aAt.w, aLook.w);
  vec3 own = aLeaf.r < 0. ? turf(from, 0.)*-aLeaf.r : aLeaf;
  vColor = lit(own, sunny(from, ground(from).r)); vUp = up; vAcross = position.x; vLight = lightOn(at); vMist = mistOn(at);
  gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.); }`;
/** Lighter than the grass it flies over, or nobody would see it there: darker where it was cut, lighter at its tip, and one side in the shade. */
export const CLIPPING_FRAGMENT = /* glsl */`in vec3 vColor; in float vMist, vUp, vAcross; flat in vec3 vLight;
void main() { vec3 c = vColor*(vAcross > .1 ? 1.16 : 1.65)*mix(.88, 1.12, smoothstep(.1, .8, vUp)); o = shown(inMist(inLight(c, vLight), vMist)); }`;

export class Clippings {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly list: Clipping[] = [];
  private readonly data = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * NUMBERS), NUMBERS).setUsage(THREE.DynamicDrawUsage);

  constructor(paint: THREE.ShaderMaterial) {
    const shape = new THREE.InstancedBufferGeometry(), points: number[] = [], index: number[] = [];
    for (let i = 0; i <= STEPS; i++) { for (const x of [-0.5, 0, 0.5]) points.push(x, i / STEPS, 0); if (i) for (const k of [0, 1]) { const a = (i - 1) * 3 + k; index.push(a, a + 1, a + 4, a, a + 4, a + 3); } }
    shape.setIndex(index); shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    ([['aAt', 4, 0], ['aLook', 4, 4], ['aLeaf', 3, 8], ['aSize', 3, 11]] as const).forEach(([name, size, from]) => shape.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, size, from)));
    shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, paint); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.visible = false;
  }
  /** One to show before the first is cut, so that its paint is ready. */
  sample() { const one = new THREE.Mesh(this.mesh.geometry, this.mesh.material); one.frustumCulled = false; return one; }

  /** Cuts one off. dir and spread: which way it flies, in radians. y: how high it starts. big: 1 for as large as a scrap. */
  cut({ x, z, leaf }: Grown, dir: number, spread: number, speed: number, y: number, sort: ClippingSort = 'blade', big = 1) {
    const own = SORTS[sort];
    if (!fewer(1)) return;
    const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.45 + Math.random() * 0.7), much = small() * big;
    if (this.list.length >= MOST) this.list.shift();
    this.list.push({ sort, tone: sort === 'leaf' ? 0.92 + Math.random() * 0.4 : 1, x, y, z, vx: Math.sin(a) * v, vy: within(own.up) * Math.max(1, Math.sqrt(speed / 3)), vz: Math.cos(a) * v, fromX: x, fromZ: z, age: 0, life: within(own.life), long: within(own.long) * much, wide: within(own.wide) * much, turn: Math.random() * 7, spin: (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 4), bend: (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.4), leaf: leaf === null ? null : new THREE.Color(leaf).multiplyScalar(OWN[sort]) });
  }
  frame(seconds: number) {
    if (!this.list.length) return;
    const { list } = this, to = this.data.array as Float32Array, slows = Math.exp(-seconds * DRAG);
    for (let i = list.length - 1; i >= 0; i--) if ((list[i]!.age += seconds) > list[i]!.life) list.splice(i, 1);
    list.forEach((b, i) => {
      b.vx *= slows; b.vz *= slows; const { falls, sinks, leafy } = SORTS[b.sort]; b.vy = Math.max(-sinks, b.vy - falls * seconds);
      const drift = 0.5 * Math.sin(b.age * 5 + b.bend * 9) * seconds, lies = b.y <= 0.05;
      b.x += b.vx * seconds + drift; b.z += b.vz * seconds - drift; b.y = Math.max(0.05, b.y + b.vy * seconds); if (!lies) b.turn += b.spin * seconds;
      const size = Math.min(1, (1 - b.age / b.life) * 3.5);
      to.set([b.x, b.y, b.z, b.fromX, b.turn, b.turn * 1.7, b.bend, b.fromZ, b.leaf?.r ?? -b.tone, b.leaf?.g ?? 0, b.leaf?.b ?? 0, b.long * size, b.wide * size, leafy], i * NUMBERS);
    });
    this.data.needsUpdate = true; this.mesh.geometry.instanceCount = list.length; this.mesh.visible = list.length > 0;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
