// The power that goes into the Pandragon's tail before it swings: green light that runs along the fur from where the tail grows to its tip, a soft glow around it, and
// leaves that are drawn in. How far it has come says how soon the blow comes, so nothing has to show on the ground. There is no trail in it: that comes with the swing alone.
import * as THREE from 'three';
import { Batch, custom, MAN, PERSON } from '../ink';
import { LEAF, LEAF_PALE, sheet, TAIL, thickAt } from './pandragon-shapes';

/** One spot of its curve: where it is, along, up and to its side. */
interface Bone { p: THREE.Vector3; t: THREE.Vector3; u: THREE.Vector3; s: THREE.Vector3 }
const TAU = Math.PI * 2, SIDES = 18, /** How far the glow goes out from its fur, in tiles. */ REACH = 1.25, /** From where on it glows, a little before the tail begins. */ FROM = TAIL - 0.07;
const NOISE = /* glsl */`float cutAt(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float puffs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cutAt(i), cutAt(i + vec2(1,0)), f.x), mix(cutAt(i + vec2(0,1)), cutAt(i + vec2(1,1)), f.x), f.y); }`;
const VERTEX = 'in float aLong; in vec2 aRound; out float vLong; out vec2 vRound; out vec3 vN, vAt; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vN = normalize(mat3(place)*normal); vLong = aLong; vRound = aRound; gl_Position = projectionMatrix*viewMatrix*w; }';
/** uFull: how far the power has come along the tail, a little over 1 when it is full. uStrong: how bright it is. */
const IN = 'in float vLong; in vec2 vRound; in vec3 vN, vAt; uniform float uT, uFull, uStrong; uniform vec3 uLook;';

export class TailPower {
  private readonly uT = { value: 0 }; private readonly uFull = { value: 0 }; private readonly uStrong = { value: 0 }; private readonly uLook = { value: new THREE.Vector3(0, 0, 1) };
  private readonly hull: THREE.BufferGeometry; private readonly meshes: THREE.Mesh[]; private readonly leaves: Batch[];
  private readonly flying: { age: number; lasts: number; at: number; round: number; far: number; kind: number }[] = []; private due = 0;
  /** body: its whole body, which is bent anew for each picture. along: how far along it each of its corners is. */
  constructor(on: THREE.Object3D, body: THREE.BufferGeometry, along: Float32Array) {
    const { uT, uFull, uStrong, uLook } = this, uniforms = { uT, uFull, uStrong, uLook };
    // The fur of its tail, which shares its corners with the body.
    const skin = new THREE.BufferGeometry(); for (const name of ['position', 'normal']) skin.setAttribute(name, body.getAttribute(name));
    skin.setAttribute('aLong', new THREE.BufferAttribute(along, 1)); skin.setAttribute('aRound', new THREE.BufferAttribute(new Float32Array(along.length * 2), 2));
    const all = body.index ? [...body.index.array] : Array.from(along, (_, i) => i), own: number[] = [];
    for (let i = 0; i < all.length; i += 3) if (Math.max(along[all[i]!]!, along[all[i + 1]!]!, along[all[i + 2]!]!) > FROM) own.push(all[i]!, all[i + 1]!, all[i + 2]!);
    skin.setIndex(own);
    const rows = 30, n = (rows + 1) * (SIDES + 1), hull = this.hull = new THREE.BufferGeometry(), long = new Float32Array(n), round = new Float32Array(n * 2), index: number[] = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= SIDES; j++) { const k = i * (SIDES + 1) + j; long[k] = FROM + (1 - FROM) * Math.min(1, i / (rows - 4)); round[k * 2] = j / SIDES; round[k * 2 + 1] = Math.max(0, i - (rows - 4)) / 4; if (i < rows && j < SIDES) index.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1); }
    for (const name of ['position', 'normal']) hull.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    hull.setAttribute('aLong', new THREE.BufferAttribute(long, 1)); hull.setAttribute('aRound', new THREE.BufferAttribute(round, 2)); hull.setIndex(index);
    const marks = custom(VERTEX, 'void main() { o = vec4(0.); }', {}, { colorWrite: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, stencilWrite: true, stencilWriteMask: MAN, stencilRef: MAN, stencilZPass: THREE.ReplaceStencilOp });
    const gleam = custom(VERTEX, /* glsl */`${IN} ${NOISE}
void main() {
  float k = (vLong - ${FROM.toFixed(3)})/${(1 - FROM).toFixed(3)}, there = smoothstep(0., .16, k)*(1. - smoothstep(uFull - .2, uFull, k)), front = smoothstep(uFull - .22, uFull - .06, k)*there*(1. - smoothstep(.9, 1.15, uFull));
  float rim = pow(1. - abs(dot(normalize(vN), uLook)), 1.5), flow = puffs(vec2(k*9. - uT*3.4, dot(vAt, vec3(1.1, 1.6, -1.1)))), veins = smoothstep(.5, .78, flow);
  float a = there*uStrong*(.1 + .5*rim + .4*veins) + front*uStrong*.35; if (a < .01) discard;
  o = vec4(screen(mix(vec3(.16, .70, .10), vec3(.56, .98, .22), clamp(veins*.6 + front*.6, 0., 1.))), min(.86, a)); }`, uniforms, { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON, stencilFunc: THREE.EqualStencilFunc });
    // All of it comes after the body, which is drawn late itself while it is see-through for somebody near it (`fading` in fused.ts).
    // Brightest at the fur and nothing at its edge, with soft tongues that run on towards the tip. It stays off the tail itself and off people.
    const glow = custom(VERTEX, /* glsl */`${IN} ${NOISE}
void main() {
  float k = (vLong - ${FROM.toFixed(3)})/${(1 - FROM).toFixed(3)}, there = smoothstep(.02, .3, k)*(1. - smoothstep(uFull - .2, uFull + .04, k)), ahead = abs(dot(normalize(vN), uLook));
  float n = puffs(vec2(k*7. - uT*2.6, vRound.x*9.))*.6 + puffs(vec2(k*15. - uT*4.2, vRound.x*18. + 4.))*.4, soft = smoothstep(.2 + .25*n, .95, ahead);
  float a = there*uStrong*(soft*.9 + .25*smoothstep(.15, .6, ahead)*smoothstep(.45, .8, n)); if (a < .008) discard;
  o = vec4(screen(mix(vec3(.34, .92, .14), vec3(.80, 1., .46), soft)), a); }`, uniforms, { transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON | MAN, stencilFunc: THREE.EqualStencilFunc });
    this.meshes = ([[skin, marks, 3.55], [hull, glow, 3.62], [skin, gleam, 3.65]] as const).map(([shape, paint, order]) => { const m = new THREE.Mesh(shape, paint); m.frustumCulled = false; m.renderOrder = order; m.visible = false; on.add(m); return m; });
    this.meshes[2]!.onBeforeRender = this.meshes[1]!.onBeforeRender = (_r, _s, camera) => { camera.getWorldDirection(uLook.value); };
    this.leaves = [LEAF, LEAF_PALE].map(color => { const b = new Batch(sheet([0, 0, -0.2], [0, 0, 1], [0, 1, 0], 0.46, 0.13, color, { bend: 0.15 }), true); on.add(b.group); return b; });
  }
  /** full: how much power is in the tail, from 0 to 1. strong: how bright it is. draws: whether it still takes some in. */
  frame(full: number, strong: number, draws: boolean, bones: readonly Bone[], seconds: number) {
    const on = strong > 0.01; for (const m of this.meshes) m.visible = on;
    this.uT.value = (this.uT.value + seconds) % 600; this.uFull.value = full * 1.25; this.uStrong.value = strong;
    if (on) {
      const at = this.hull.getAttribute('position') as THREE.BufferAttribute, normal = this.hull.getAttribute('normal') as THREE.BufferAttribute, long = this.hull.getAttribute('aLong').array, round = this.hull.getAttribute('aRound').array, out = new THREE.Vector3(), w = new THREE.Vector3();
      for (let i = 0; i < long.length; i++) {
        const t = long[i]!, { p, t: along, u, s } = bones[Math.round(t * (bones.length - 1))]!, a = round[i * 2]! * TAU, cap = round[i * 2 + 1]! * Math.PI / 2, far = (t < 0.9 ? thickAt(t) : thickAt(0.9)) + REACH * (0.55 + 0.45 * full) * (1 - 0.45 * round[i * 2 + 1]!);
        out.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)).multiplyScalar(Math.cos(cap)).addScaledVector(along, Math.sin(cap));
        w.copy(p).addScaledVector(out, far); at.setXYZ(i, w.x, w.y, w.z); normal.setXYZ(i, out.x, out.y, out.z);
      }
      at.needsUpdate = normal.needsUpdate = true;
    }
    // Leaves that spiral into it from all around.
    this.due = draws && on ? this.due + seconds * 26 : 0;
    for (; this.due > 1; this.due--) this.flying.push({ age: 0, lasts: 0.45 + Math.random() * 0.25, at: TAIL + (1 - TAIL) * (0.15 + 0.85 * Math.random()), round: Math.random() * TAU, far: 2.4 + Math.random() * 1.5, kind: Math.random() < 0.5 ? 0 : 1 });
    const places: THREE.Matrix4[][] = [[], []], turn = new THREE.Quaternion(), dummy = new THREE.Object3D();
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i]!; f.age += seconds; const q = f.age / f.lasts; if (q >= 1) { this.flying.splice(i, 1); continue; }
      const { p, t, u, s } = bones[Math.round(f.at * (bones.length - 1))]!, a = f.round + q * 2.6, far = 0.5 + f.far * (1 - q * q), out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), way = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, -Math.sin(a)).multiplyScalar(0.8).addScaledVector(out, -q).addScaledVector(t, 0.4).normalize();
      dummy.position.copy(p).addScaledVector(out, far); dummy.quaternion.copy(turn.setFromUnitVectors(new THREE.Vector3(0, 0, 1), way)); dummy.rotateZ(f.round + f.age * 7); dummy.scale.setScalar(Math.min(1, q * 5) * Math.min(1, (1 - q) * 4)); dummy.updateMatrix(); places[f.kind]!.push(dummy.matrix.clone());
    }
    this.leaves.forEach((b, i) => b.place(places[i]!));
  }
}
