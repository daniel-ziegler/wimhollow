// Blades of grass that a weapon or a dash cuts off. They are the grass itself: narrow, pointed, in the color of the spot they grew on, and in the light there. Whatever else flies off is in features/bits.ts.
import * as THREE from 'three';
import { fewer, small } from '../../others';

/** One blade of a plant: where it grew, and the plant's own color, or null for grass, which has the color of its spot. */
export interface Grown { x: number; z: number; leaf: number | null }
interface Clipping { x: number; y: number; z: number; vx: number; vy: number; vz: number; fromX: number; fromZ: number; age: number; life: number; long: number; wide: number; turn: number; spin: number; bend: number; leaf: THREE.Color | null }

const MOST = 60, STEPS = 5, NUMBERS = 14;
/** How long and wide a blade is, in tiles, how fast it falls, and how much the air holds it back. */
const LONG = [0.32, 0.5] as const, WIDE = [0.075, 0.1] as const, FALLS = 4.2, DRAG = 2.6, SINKS = 1.2, LIFE = [0.7, 1.15] as const;
const within = ([least, most]: readonly [number, number]) => least + Math.random() * (most - least);

/** Needs the paint's TURF and VIEW. A blade lies in the plane of the screen, as the grass on the ground does, and tips toward it and away as it tumbles. */
export const CLIPPING_VERTEX = /* glsl */`in vec4 aAt, aLook; in vec3 aLeaf, aSize; out vec3 vColor; out float vMist, vUp, vAcross; flat out vec3 vLight;
void main() {
  float up = position.y, side = position.x*(1. - up*up)*aSize.y, along = (up - .5)*aSize.x, c = cos(aLook.x), s = sin(aLook.x);
  vec2 flat2 = vec2(side + aLook.z*(up - .5)*(up - .5)*aSize.x, along*mix(.6, 1., abs(cos(aLook.y)))); flat2 = mat2(c, s, -s, c)*flat2;
  vec3 at = aAt.xyz, w = at + uRight*flat2.x + uUp*flat2.y; vec2 from = vec2(aAt.w, aLook.w);
  vec3 own = aLeaf.r < 0. ? turf(from, 0.) : aLeaf;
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

  /** Cuts one blade off. dir and spread: which way it flies, in radians. y: how high it starts. */
  cut({ x, z, leaf }: Grown, dir: number, spread: number, speed: number, y: number) {
    if (!fewer(1)) return;
    const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.45 + Math.random() * 0.7), much = small();
    if (this.list.length >= MOST) this.list.shift();
    this.list.push({ x, y, z, vx: Math.sin(a) * v, vy: 1 + Math.random() * 1.6, vz: Math.cos(a) * v, fromX: x, fromZ: z, age: 0, life: within(LIFE), long: within(LONG) * much, wide: within(WIDE) * much, turn: Math.random() * 7, spin: (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 4), bend: (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.4), leaf: leaf === null ? null : new THREE.Color(leaf) });
  }
  frame(seconds: number) {
    if (!this.list.length) return;
    const { list } = this, to = this.data.array as Float32Array, slows = Math.exp(-seconds * DRAG);
    for (let i = list.length - 1; i >= 0; i--) if ((list[i]!.age += seconds) > list[i]!.life) list.splice(i, 1);
    list.forEach((b, i) => {
      b.vx *= slows; b.vz *= slows; b.vy = Math.max(-SINKS, b.vy - FALLS * seconds);
      const drift = 0.5 * Math.sin(b.age * 5 + b.bend * 9) * seconds, lies = b.y <= 0.05;
      b.x += b.vx * seconds + drift; b.z += b.vz * seconds - drift; b.y = Math.max(0.05, b.y + b.vy * seconds); if (!lies) b.turn += b.spin * seconds;
      const size = Math.min(1, (1 - b.age / b.life) * 3.5);
      to.set([b.x, b.y, b.z, b.fromX, b.turn, b.turn * 1.7, b.bend, b.fromZ, b.leaf?.r ?? -1, b.leaf?.g ?? 0, b.leaf?.b ?? 0, b.long * size, b.wide * size, 0], i * NUMBERS);
    });
    this.data.needsUpdate = true; this.mesh.geometry.instanceCount = list.length; this.mesh.visible = list.length > 0;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
