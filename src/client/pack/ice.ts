// Ice on somebody: frost that climbs up the body with each hit, and a solid block around whoever is frozen. The block melts into a puddle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { linear, NOISE } from './field';
import { LOOK } from './look';
import { fades } from '../others';

const STEPS = /* glsl */`float lit = dot(normalize(vNormal2), normalize(vec3(-.45, .8, .4)));`;
const FROST_V = /* glsl */`out vec3 vAt; out vec3 vNormal2; void main() { vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; vNormal2 = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FROST_F = /* glsl */`precision highp float; in vec3 vAt; in vec3 vNormal2; out vec4 o; ${NOISE} uniform float uLevel; uniform vec3 uColors[4]; uniform vec2 uFrom;
void main() { ${STEPS} vec2 q = vec2(atan(vAt.x - uFrom.x, vAt.z - uFrom.y)*2.4, vAt.y*2.); float n = cell(q*2.2).z*.2 + ns(q*4.)*.1, over = uLevel - vAt.y - n; if (over < 0.) discard;
  vec3 c = over < .035 ? uColors[3] : lit > .55 ? uColors[3] : lit > -.05 ? uColors[2] : uColors[1]; o = vec4(screen(c), .93); }`;
const BLOCK_V = /* glsl */`uniform float uMelt, uOpen; out vec3 vNormal2; out vec3 vP; void main() { vec3 p = position; vP = p; p.y *= 1. - .93*uMelt*uMelt; p.xz *= (1. + .5*uMelt*uMelt)*(1. + .08*sin(p.y*7. + p.x*5.)*uMelt); p *= uOpen; vNormal2 = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`;
const BLOCK_F = /* glsl */`precision highp float; in vec3 vNormal2; in vec3 vP; out vec4 o; ${NOISE} uniform float uMelt, uEdge; uniform vec3 uColors[4];
void main() { ${STEPS} vec3 c = lit > .74 ? uColors[2] : lit > .2 ? mix(uColors[1], uColors[2], .45) : lit > -.35 ? uColors[1] : uColors[0]; float g = abs(fract(vP.y*.62 + (vP.x - vP.z)*.55 + .2) - .5); bool shine = uEdge > .5 || (g < .035 || (g > .07 && g < .085)) && lit < .74; if (shine) c = uColors[3]; o = vec4(screen(c), (shine ? .85 : lit > .74 ? .8 : .56)*(1. - smoothstep(.6, 1., uMelt))); }`;
const colors = () => { const l = LOOK.frost; return [l.deep, l.middle, l.bright, l.core].map(linear); };

/** Frost over one figure. 0 is none, and from about 1.3 on it covers everything. */
export class Frost {
  private readonly paint = fades(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FROST_V, fragmentShader: FROST_F, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3, uniforms: { uLevel: { value: 0 }, uFrom: { value: new THREE.Vector2() }, uColors: { value: colors() } } }));
  private readonly coats: THREE.Mesh[] = [];
  level = 0;
  constructor(figure: THREE.Group) {
    const solid: THREE.Mesh[] = []; figure.traverse(o => { if (o instanceof THREE.Mesh && o.renderOrder === 2) solid.push(o); });
    for (const m of solid) { const coat = new THREE.Mesh(m.geometry, this.paint); coat.renderOrder = 2; coat.visible = false; m.parent!.add(coat); this.coats.push(coat); }
  }
  /** Goes toward `goal`: quickly up, and slowly down as it melts. */
  frame(goal: number, at: { x: number; z: number }, seconds: number) {
    this.level += (goal - this.level) * (1 - Math.exp(-seconds * (goal > this.level ? 13 : 2.6))); if (goal === 0 && this.level < 0.04) this.level = 0;
    for (const c of this.coats) c.visible = this.level > 0;
    const u = this.paint.uniforms; u.uLevel!.value = this.level; u.uFrom!.value.set(at.x, at.z); u.uColors!.value = colors();
  }
}

let shape: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;
/** An uneven block with flat sides, and its edges as thin bars. */
function block() {
  const N = 6, ring = (y: number, r: number, k: number) => Array.from({ length: N }, (_, i) => { const a = (i + 0.35 * Math.sin(i * 2.7 + k)) / N * Math.PI * 2, w = r * (1 + 0.1 * Math.sin(i * 4.1 + k * 2)); return new THREE.Vector3(Math.sin(a) * w, y + (y > 0.2 ? 0.1 * Math.sin(i * 3.3 + k) : 0), Math.cos(a) * w); });
  const rings = [ring(0, 0.68, 0), ring(0.5, 0.76, 0.3), ring(1.34, 0.56, 0.6)], top = new THREE.Vector3(0.05, 1.4, 0), at: number[] = [], bars: THREE.BufferGeometry[] = [];
  const tri = (...p: THREE.Vector3[]) => p.forEach(v => at.push(v.x, v.y, v.z)), bar = (a: THREE.Vector3, b: THREE.Vector3) => { const g = new THREE.CylinderGeometry(0.013, 0.013, a.distanceTo(b), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); bars.push(g); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (let k = 0; k < 2; k++) { const a = rings[k]!, b = rings[k + 1]!; tri(a[i]!, a[j]!, b[j]!, a[i]!, b[j]!, b[i]!); bar(a[i]!, b[i]!); } tri(rings[2]![i]!, rings[2]![j]!, top); bar(rings[2]![i]!, rings[2]![j]!); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals();
  return [g, mergeGeometries(bars)!] as [THREE.BufferGeometry, THREE.BufferGeometry];
}
export class Block {
  readonly group = new THREE.Group(); private readonly paints: THREE.ShaderMaterial[];
  constructor(turn: number) {
    shape ??= block();
    this.paints = shape.map((g, i) => { const paint = fades(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BLOCK_V, fragmentShader: BLOCK_F, transparent: true, depthWrite: false, uniforms: { uMelt: { value: 0 }, uOpen: { value: 1 }, uEdge: { value: i }, uColors: { value: colors() } } })), m = new THREE.Mesh(g, paint); m.renderOrder = 7 + i; this.group.add(m); return paint; });
    this.group.rotation.y = turn;
  }
  set(x: number, z: number, open: number, melt: number) { this.group.position.set(x, 0, z); for (const p of this.paints) { p.uniforms.uOpen!.value = Math.max(0.01, open); p.uniforms.uMelt!.value = melt; } }
  dispose() { for (const p of this.paints) p.dispose(); }
}

/** Flat sides in the clean steps of the game, white edges, and snow at the foot. */
const CRYSTAL_V = /* glsl */`uniform float uMelt; out vec3 vN; out vec3 vP; void main() { vec3 p = position; vP = p; p.y *= 1. - .95*uMelt*uMelt; p.xz *= 1. + 1.1*uMelt*uMelt; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`;
const CRYSTAL_F = /* glsl */`precision highp float; in vec3 vN; in vec3 vP; out vec4 o; ${NOISE} uniform float uMelt, uEdge, uSnow, uSolid; uniform vec3 uColors[4];
void main() { float lit = dot(normalize(vN), normalize(vec3(-.45, .8, .4))); vec3 c = lit > .45 ? uColors[2] : lit > -.05 ? mix(uColors[1], uColors[2], .35) : lit > -.5 ? uColors[1] : mix(uColors[0], uColors[1], .35);
  if (uEdge > .5 || vP.y < uSnow + .07*sin(atan(vP.x, vP.z)*5.)) c = uColors[3]; o = vec4(screen(c), uSolid*(1. - smoothstep(.65, 1., uMelt))); }`;
/** One long crystal with five sides that points up, moved and tilted. */
function crystal(faces: number[], bars: THREE.BufferGeometry[], wide: number, tall: number, tilt: number, turn: number, foot: number) {
  const N = 5, place = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(foot, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(-tilt)), ring = (y: number, r: number) => Array.from({ length: N }, (_, i) => { const a = (i + 0.3 * Math.sin(i * 2.3 + turn)) / N * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * r * wide, y * tall, Math.cos(a) * r * wide).applyMatrix4(place); });
  const rows = [ring(-0.04, 0.78), ring(0.62, 1)], top = new THREE.Vector3(0.12 * wide, tall, 0).applyMatrix4(place), tri = (...p: THREE.Vector3[]) => p.forEach(v => faces.push(v.x, v.y, v.z));
  const bar = (a: THREE.Vector3, b: THREE.Vector3) => { const g = new THREE.CylinderGeometry(0.011, 0.011, a.distanceTo(b), 4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); bars.push(g); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, [a, b] = rows as [THREE.Vector3[], THREE.Vector3[]]; tri(a[i]!, a[j]!, b[j]!, a[i]!, b[j]!, b[i]!); tri(b[i]!, b[j]!, top); bar(a[i]!, b[i]!); bar(b[i]!, top); bar(b[i]!, b[j]!); }
}
let kinds: [THREE.BufferGeometry, THREE.BufferGeometry][] | null = null;
/** Three small groups that grow out of the ground, and one alone that can fly. */
const crystals = () => kinds ??= [[[0.17, 1, 0.05, 0, 0], [0.12, 0.62, 0.5, 0.5, 0.13], [0.1, 0.42, 0.62, 3.4, 0.14]], [[0.16, 0.92, 0.1, 1, 0], [0.13, 0.7, 0.42, 3.9, 0.12]], [[0.18, 0.84, 0.08, 2, 0], [0.11, 0.5, 0.6, 1.2, 0.14], [0.12, 0.6, 0.46, 4.2, 0.12]], [[0.24, 1.1, 0, 0, 0]]].map(all => {
  const faces: number[] = [], bars: THREE.BufferGeometry[] = []; for (const [w, h, t, a, f] of all as [number, number, number, number, number][]) crystal(faces, bars, w, h, t, a, f);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3)); g.computeVertexNormals(); return [g, mergeGeometries(bars)!];
});
/** Ice that grows or flies. All of frost is made of it, and it looks like the block around whoever is frozen. */
export class Crystal {
  readonly mesh = new THREE.Group(); private readonly paints: THREE.ShaderMaterial[];
  /** `kind`: 0 to 2 for a group on the ground, 3 for one that flies. */
  constructor(kind: number) {
    this.paints = crystals()[kind]!.map((g, i) => { const paint = fades(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CRYSTAL_V, fragmentShader: CRYSTAL_F, transparent: true, side: THREE.DoubleSide, uniforms: { uMelt: { value: 0 }, uEdge: { value: i }, uSnow: { value: kind === 3 ? -1 : 0.13 }, uSolid: { value: 0.94 * LOOK.frost.opacity }, uColors: { value: colors() } } })), m = new THREE.Mesh(g, paint); m.renderOrder = 5; m.frustumCulled = false; this.mesh.add(m); return paint; });
  }
  /** `up`: which way it points. */
  set(at: THREE.Vector3Like, up: THREE.Vector3, turn: number, wide: number, tall: number, melt = 0) {
    this.mesh.position.copy(at as THREE.Vector3); this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn)); this.mesh.scale.set(Math.max(0.01, wide), Math.max(0.01, tall), Math.max(0.01, wide));
    for (const p of this.paints) p.uniforms.uMelt!.value = melt;
  }
  dispose() { for (const p of this.paints) p.dispose(); }
}
