// What wakes up in the forest at night: flowers that shine in their own colors with fireflies over them, and the moon in the pools.
import * as THREE from 'three';
import { hasGround, heightAt, isUpThere } from '../mountain/ground';
import { chance, CHUNK } from '../../../rules/forest';
import type { WorldMap } from '../../../rules/map';
import type { Look } from '../land';
import { MORE } from './answers';
import { SKY, type Lamp } from '../sky';
import { inRing, NUMBERS, PLANTS, type Bed } from './plants';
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
  if (chance(cx, cz, 71) > OFTEN && inRing((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK) === null) return null;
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
export function moonsIn({ size, wild }: WorldMap, shore = wild!.shore): { x: number; z: number; size: number }[] {
  const deep: { x: number; z: number; far: number }[] = [], found: { x: number; z: number; size: number }[] = [];
  for (let z = 0.5; z < size; z++) for (let x = 0.5; x < size; x++) { const far = -shore(x, z); if (far > LEAST_DEPTH) deep.push({ x, z, far }); }
  // By squares as wide as the moons are apart, so that each place only asks those around it. Land in a wide sea has hundreds of moons, and asking all of them took ten seconds.
  const across = Math.ceil(size / APART) + 2, squares: { x: number; z: number }[][] = [];
  for (const { x, z, far } of deep.sort((a, b) => b.far - a.far)) {
    const at = (Math.floor(z / APART) + 1) * across + Math.floor(x / APART) + 1;
    let free = true;
    for (let dz = -across; dz <= across && free; dz += across) for (let dx = -1; dx <= 1 && free; dx++) free = squares[at + dz + dx]?.every(m => Math.hypot(m.x - x, m.z - z) > APART) ?? true;
    if (!free) continue;
    const moon = { x, z, size: Math.min(0.62, far * 0.32) };
    found.push(moon); (squares[at] ??= []).push(moon);
  }
  return found;
}

type Tint = readonly [red: number, green: number, blue: number];
/** The colors of fireflies. Gold is in twice, so that it stays the most common. */
const TINTS: readonly Tint[] = [[1, 0.82, 0.44], [1, 0.82, 0.44], [0.4, 0.8, 1], [1, 0.46, 0.74], [0.72, 0.52, 1]];
/** On the mountain, for Becca: mint, which stands out on snow and grass and is nowhere else, with some icy white, pale gold and purple. That purple is stronger than the forest's, or it would be lost on blue snow. */
const HIGH_TINTS: readonly Tint[] = [[0.36, 1, 0.72], [0.36, 1, 0.72], [0.8, 0.96, 1], [1, 0.9, 0.5], [0.64, 0.34, 1]];
/** The color of one, from a number between 0 and 1. */
export const tintOf = (n: number, tints = TINTS): Tint => tints[Math.floor(n * tints.length)]!;
/** Ground of the mountain that is lower than this lies in the clouds, so none fly there. */
const IN_CLOUDS = -1;
/** Over shining flowers: how many for each patch, and for how many patches. */
const EACH = 4, PATCHES = 10;
/** Everywhere else: the land is laid out in squares this many tiles wide. This share of them has fireflies, one to three each, fewer in the Hollow, which has its own. HIGH of them fly over the treetops. */
const APIECE = 4, SOME = 0.75, HOLLOW = 0.45, HIGH = 0.4, TREETOPS = 6, MOST = 320;
/** How many blows fireflies fly from at once. */
const SCARES = 4;
const EDGE = 2; // tiles past the edge of the screen, so that none appear in sight

/** Fireflies over the shining flowers and here and there in the forest and the Hollow. Each flies its own small round and blinks slowly. */
export class Fireflies {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly tints = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private shown = '';
  /** Where blows landed: x, z, seconds since, and how far they reach. */
  private readonly scares = { value: Array.from({ length: SCARES }, () => new THREE.Vector4(0, 0, 99, 0)) }; private next = 0; private readonly again = new Set<THREE.Vector4>();

  constructor(right: THREE.Vector3, up: THREE.Vector3, private readonly land: WorldMap) {
    const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.setAttribute('aTint', this.tints);
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uScares: this.scares, uTime: this.time, uRight: { value: right }, uUp: { value: up }, uDark: SKY.uDark },
      vertexShader: /* glsl */`in vec4 aSpot; in vec3 aTint; uniform vec4 uScares[${SCARES}]; uniform float uTime, uDark; uniform vec3 uRight, uUp; out vec2 vAt; flat out vec3 vTint; flat out float vLit;
        void main() { vAt = position.xy; vTint = aTint; float k = aSpot.w*40.; vec3 fled = vec3(0.);
          for (int i = 0; i < ${SCARES}; i++) { vec4 s = uScares[i]; if (s.z > 5.) continue; vec2 d = aSpot.xz - s.xy; float l = length(d), out_ = smoothstep(s.w + 1.5, s.w*.4, l)*(1. - exp(-s.z*7.))*exp(-s.z*s.z*.16); fled += vec3(d.x/max(l, .2), .55 + .4*aSpot.w, d.y/max(l, .2))*out_*(1.6 + 1.4*aSpot.w); }
          vec3 p = aSpot.xyz + fled + vec3(sin(uTime*.5 + k)*.5, sin(uTime*.9 + k*2.)*.22, cos(uTime*.43 + k*1.3)*.5) + (uRight*position.x + uUp*position.y)*.52;
          vLit = uDark*uDark*(.35 + .65*smoothstep(-.5, .4, sin(uTime*1.1 + k*4.))); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: /* glsl */`in vec2 vAt; flat in vec3 vTint; flat in float vLit; out vec4 o;
        void main() { float d = length(vAt); if (d > 1.) discard; float heart = smoothstep(.27, .04, d), a = max(.7*(1. - d)*(1. - d), heart)*vLit; o = vec4(mix(vTint, vec3(1., .98, .92), heart*.5)*a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; shape.instanceCount = 0;
  }

  /** A blow lands: those near it fly up and away, and come back by and by. */
  scatter(x: number, z: number, reach: number) {
    if (!this.mesh.visible || !MORE.scatter) return;
    // The blows of one fight stay one scare, or they would jump each time that it begins again.
    const same = this.scares.value.find(s => s.z < 3 && Math.hypot(s.x - x, s.y - z) < 2);
    if (same) { this.again.add(same); same.w = Math.max(same.w, reach * MORE.scatter); return; }
    this.scares.value[this.next++ % SCARES]!.set(x, z, 0, reach * MORE.scatter);
  }

  frame({ focus, seconds, wide, tall, elapsed }: Look, lamps: readonly Lamp[]) {
    for (const s of this.scares.value) if (s.z < 5) { if (!this.again.has(s)) s.z += elapsed; else if (s.z <= 0.6) this.again.delete(s); else s.z = Math.max(0.6, s.z - elapsed * 4); }
    this.time.value = seconds % 1000;
    this.mesh.visible = SKY.uDark.value > 0.05 && SKY.uRain.value < 0.5;
    if (!this.mesh.visible) return;
    const far = (l: Lamp) => Math.hypot(l.x - focus.x, l.z - focus.z), near = [...lamps].sort((a, b) => far(a) - far(b)).slice(0, PATCHES);
    const reach = Math.ceil((Math.hypot(wide / 2, tall) + EDGE) / APIECE), mx = Math.floor(focus.x / APIECE), mz = Math.floor(focus.z / APIECE);
    const now = `${mx},${mz},${reach},${near.map(l => l.x.toFixed(2)).join()},${hasGround()}`;
    if (now === this.shown) return;
    this.shown = now;
    let count = 0;
    /** One somewhere in a square around a spot. a and b are whole numbers that only it has. */
    const fly = (x: number, z: number, across: number, a: number, b: number, high = 0) => {
      if (count === MOST) return;
      const own = (n: number) => chance(a, b, 80 + n);
      const px = x + (own(0) - 0.5) * across, pz = z + (own(2) - 0.5) * across, up = this.land.mountain !== undefined && isUpThere(px, pz), ground = up ? heightAt(px, pz) : 0;
      // Past the corner of the map there is only the mountain.
      if (up ? !hasGround() || ground < IN_CLOUDS : px < 0 || pz < 0) return;
      this.spots.setXYZW(count, px, ground + high + 0.7 + own(1) * 1.1, pz, own(3));
      this.tints.setXYZ(count++, ...tintOf(own(4), up ? HIGH_TINTS : TINTS));
    };
    for (const l of near) for (let j = 0; j < EACH; j++) fly(l.x, l.z, 2.6, Math.round(l.x * 10) + j, Math.round(l.z * 10));
    // The nearest squares first, in case there are too many for a very large screen.
    for (let ring = 0; ring <= reach; ring++) for (let b = mz - ring; b <= mz + ring; b++) for (let a = mx - ring; a <= mx + ring; a++) {
      if (Math.max(Math.abs(a - mx), Math.abs(b - mz)) !== ring || (!this.land.mountain && (a < 0 || b < 0)) || a * APIECE >= this.land.size || b * APIECE >= this.land.size) continue;
      const x = (a + 0.5) * APIECE, z = (b + 0.5) * APIECE;
      if (chance(a, b, 90) > ((this.land.wild?.hollow?.(x, z) ?? 0) > 0.5 ? HOLLOW : SOME)) continue;
      for (let j = Math.floor(chance(a, b, 91) * 3); j >= 0; j--) fly(x, z, APIECE, a * 3 + j, b + 5000, chance(a * 3 + j, b, 92) < HIGH ? TREETOPS : 0);
    }
    this.spots.needsUpdate = this.tints.needsUpdate = true;
    this.mesh.geometry.instanceCount = count;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
