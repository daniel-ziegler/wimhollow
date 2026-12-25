// What wakes up in the forest at night: flowers that shine in their own colors with fireflies over them, and the moon in the pools.
import * as THREE from 'three';
import { chance, CHUNK } from '../../../rules/forest';
import type { WorldMap } from '../../../rules/map';
import type { Look } from '../land';
import { SKY, type Lamp } from '../sky';
import { NUMBERS, PLANTS, type Bed } from './plants';
import { STYLE, type PlantKind } from './style';

/** How many of the chunks with enough flowers have some that shine. */
const OFTEN = 0.42;
/** This many of one kind and color have to stand within REACH tiles. */
const FEWEST = 5, REACH = 1.5;
const SHINING: ReadonlySet<PlantKind> = new Set(['lupin', 'foxglove', 'wild', 'poppy', 'iris', 'daisy', 'spire', 'snowbell']);

/** The light of a flower: its own color, clearer. White ones shine pale violet. */
const PALE = 0.3;
function lightOf(petal: number): Lamp['color'] {
  const { r, g, b } = new THREE.Color(petal), most = Math.max(r, g, b), least = Math.min(r, g, b);
  if (most - least < PALE * most) return [1.5, 1.05, 2.4];
  const clear = (n: number) => 0.5 + 1.8 * (n - least) / (most - least);
  return [clear(r), clear(g), clear(b)];
}

const petalOf = (look: number) => STYLE.plants[PLANTS[look >> 2]!].petals[look & 3]!;
/** How much color a flower has, from 0 to 1. */
function clear(look: number) { const { r, g, b } = new THREE.Color(petalOf(look)), most = Math.max(r, g, b); return 1 - Math.min(r, g, b) / most; }

/** The flowers of a chunk that shine at night, or null. It is the same for everyone, because the flowers are. */
export function flowerLamp({ data, upTo }: Bed, cx: number, cz: number): Lamp | null {
  if (chance(cx, cz, 71) > OFTEN) return null;
  const drifts = new Map<number, { x: number; z: number }[]>();
  for (let i = 0; i < upTo.at(-1)! * NUMBERS; i += NUMBERS) {
    const look = data[i + 2]!;
    if (!SHINING.has(PLANTS[look >> 2]!)) continue;
    const spot = { x: (cx + data[i]! / 65535) * CHUNK, z: (cz + data[i + 1]! / 65535) * CHUNK }, drift = drifts.get(look);
    if (drift) drift.push(spot); else drifts.set(look, [spot]);
  }
  let best: { x: number; z: number }[] = [], color = 0;
  // The most colorful first, so that a patch of daisies only shines where nothing else could.
  for (const [look, drift] of [...drifts].sort(([a], [b]) => clear(b) - clear(a))) for (const s of drift) {
    const near = drift.filter(o => Math.hypot(o.x - s.x, o.z - s.z) < REACH);
    if (near.length > best.length * (best.length < FEWEST ? 1 : 2)) { best = near; color = petalOf(look); }
  }
  if (best.length < FEWEST) return null;
  const middle = (of: 'x' | 'z') => best.reduce((sum, s) => sum + s[of], 0) / best.length;
  return { x: middle('x'), y: 0.5, z: middle('z'), wide: 2.2, color: lightOf(color), flower: true };
}

const LEAST_DEPTH = 1.1, APART = 9; // tiles from the shore, and between two moons
/** Where the moon shows in the water: in the middle of each pool that is big enough. */
export function moonsIn({ size, wild }: WorldMap): { x: number; z: number; size: number }[] {
  const deep: { x: number; z: number; far: number }[] = [], found: { x: number; z: number; size: number }[] = [];
  for (let z = 0.5; z < size; z++) for (let x = 0.5; x < size; x++) { const far = -wild!.shore(x, z); if (far > LEAST_DEPTH) deep.push({ x, z, far }); }
  for (const { x, z, far } of deep.sort((a, b) => b.far - a.far)) if (found.every(m => Math.hypot(m.x - x, m.z - z) > APART)) found.push({ x, z, size: Math.min(0.62, far * 0.32) });
  return found;
}

const EACH = 4, MOST = 40;
/** Fireflies over the shining flowers. Each flies its own small round and blinks slowly. */
export class Fireflies {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private shown = '';

  constructor(right: THREE.Vector3, up: THREE.Vector3) {
    const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aSpot', this.spots);
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uTime: this.time, uRight: { value: right }, uUp: { value: up }, uDark: SKY.uDark },
      vertexShader: /* glsl */`in vec4 aSpot; uniform float uTime, uDark; uniform vec3 uRight, uUp; out vec2 vAt; flat out float vLit;
        void main() { vAt = position.xy; float k = aSpot.w*40.; vec3 p = aSpot.xyz + vec3(sin(uTime*.5 + k)*.5, sin(uTime*.9 + k*2.)*.22, cos(uTime*.43 + k*1.3)*.5) + (uRight*position.x + uUp*position.y)*.3;
          vLit = uDark*uDark*(.35 + .65*smoothstep(-.5, .4, sin(uTime*1.1 + k*4.))); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: /* glsl */`in vec2 vAt; flat in float vLit; out vec4 o;
        void main() { float d = length(vAt); if (d > 1.) discard; float heart = smoothstep(.42, .06, d), a = max(.6*(1. - d)*(1. - d), heart)*vLit; o = vec4(mix(vec3(1., .82, .44), vec3(1., .97, .74), heart)*a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; shape.instanceCount = 0;
  }

  frame({ focus, seconds }: Look, lamps: readonly Lamp[]) {
    this.time.value = seconds % 1000;
    this.mesh.visible = SKY.uDark.value > 0.05;
    if (!this.mesh.visible) return;
    const far = (l: Lamp) => Math.hypot(l.x - focus.x, l.z - focus.z), near = [...lamps].sort((a, b) => far(a) - far(b)).slice(0, MOST / EACH);
    const now = near.map(l => l.x.toFixed(2)).join();
    if (now === this.shown) return;
    this.shown = now;
    near.forEach((l, i) => { for (let j = 0; j < EACH; j++) { const own = (n: number) => chance(Math.round(l.x * 10) + j, Math.round(l.z * 10), 80 + n); this.spots.setXYZW(i * EACH + j, l.x + (own(0) - 0.5) * 2.6, 0.7 + own(1) * 1.1, l.z + (own(2) - 0.5) * 2.6, own(3)); } });
    this.spots.needsUpdate = true;
    this.mesh.geometry.instanceCount = near.length * EACH;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
